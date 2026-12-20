/**
 * Prepares the sample database of demo mode (src/lib/demo.ts). Runs before every
 * build and does nothing unless the build is a demo. Applies the real migrations
 * to an in-memory PostgreSQL, adds the sample content and saves the result.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { unaccent } from "@electric-sql/pglite/contrib/unaccent";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { seedSampleContent } from "../prisma/sample-content";
import { DEMO_DATA_FILE, isDemoBuild } from "../src/lib/demo";

async function main() {
  if (!isDemoBuild(process.env)) return;
  // The file becomes part of the deployment: it must never hold an account that can sign in.
  delete process.env.SEED_ADMIN_EMAIL;
  delete process.env.SEED_ADMIN_PASSWORD;

  const pg = await PGlite.create({ extensions: { unaccent, pg_trgm } });
  const migrations = (await readdir("prisma/migrations", { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const name of migrations) await pg.exec(await readFile(path.join("prisma/migrations", name, "migration.sql"), "utf8"));

  const db = new PrismaClient({ adapter: new PrismaPGlite(pg) as unknown as Prisma.PrismaClientOptions["adapter"] });
  await seedSampleContent(db);
  const accounts = await db.user.count({ where: { passwordHash: { not: null } } });
  if (accounts > 0) throw new Error("The demo database must not contain passwords.");

  await pg.exec("VACUUM ANALYZE");
  const dump = Buffer.from(await (await pg.dumpDataDir("gzip")).arrayBuffer());
  await mkdir(path.dirname(DEMO_DATA_FILE), { recursive: true });
  await writeFile(DEMO_DATA_FILE, dump);
  console.log(`Building the demo with sample data (${(dump.length / 1048576).toFixed(1)} MB).`);
  await db.$disconnect();
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
