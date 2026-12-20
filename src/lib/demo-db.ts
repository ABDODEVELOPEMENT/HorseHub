import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Prisma } from "@prisma/client";
import { DEMO_DATA_FILE } from "./demo";

/**
 * Prisma adapter for demo mode: PostgreSQL compiled to WebAssembly (PGlite), in the
 * memory of this process, filled with the sample data. Every process has its own
 * copy, which is gone when the process ends. Loaded only when the first query runs.
 */
export const demoAdapter: NonNullable<Prisma.PrismaClientOptions["adapter"]> = {
  provider: "postgres",
  adapterName: "pglite-demo",
  async connect() {
    const [{ PGlite }, { unaccent }, { pg_trgm }, { PrismaPGlite }, data] = await Promise.all([
      import("@electric-sql/pglite"),
      import("@electric-sql/pglite/contrib/unaccent"),
      import("@electric-sql/pglite/contrib/pg_trgm"),
      import("pglite-prisma-adapter"),
      readFile(path.join(/* turbopackIgnore: true */ process.cwd(), DEMO_DATA_FILE)),
    ]);
    const client = await PGlite.create({ loadDataDir: new Blob([new Uint8Array(data)]), extensions: { unaccent, pg_trgm } });
    // The adapter's types describe query arguments the way an older Prisma did. It passes them on without reading that part.
    return new PrismaPGlite(client).connect() as unknown as ReturnType<typeof demoAdapter.connect>;
  },
};
