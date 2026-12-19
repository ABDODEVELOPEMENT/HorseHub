/** Fails when prisma/schema.prisma and the migrations describe different databases. Used in CI. */
import { spawnSync } from "node:child_process";
import { startLocalPostgres } from "./lib/local-postgres";

async function main() {
  const server = await startLocalPostgres("test");
  try {
    const run = spawnSync(
      process.execPath,
      ["node_modules/prisma/build/index.js", "migrate", "diff", "--from-url", server.url, "--to-schema-datamodel", "prisma/schema.prisma", "--script", "--exit-code"],
      { encoding: "utf8" },
    );
    if (run.status === 0) return console.log("Schema and migrations match.");
    console.error(run.status === 2 ? `The migrations are missing these changes:\n${run.stdout}` : run.stderr);
    process.exitCode = 1;
  } finally {
    await server.stop();
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
