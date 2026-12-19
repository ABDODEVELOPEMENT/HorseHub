import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import EmbeddedPostgres from "embedded-postgres";

/**
 * A real PostgreSQL server for tests and benchmarks, downloaded as an npm
 * package, so neither Docker nor a system install is needed. It lives in the
 * temp folder and never touches the database in `.env`.
 *
 * Set TEST_DATABASE_URL to use an existing server instead (CI uses a service
 * container). That server must be disposable: databases are created and dropped.
 */

const USER = "postgres";
const PASSWORD = "local-test-only"; // a throwaway server bound to localhost

export type LocalDatabase = { url: string; stop: () => Promise<void> };

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as net.AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

/** Applies the project's migrations to `url`. Uses `migrate deploy`, which never resets a database. */
export function migrate(url: string) {
  const cli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");
  execFileSync(process.execPath, [cli, "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

/** Databases of earlier runs that were interrupted. Nothing else ever uses this server's data folder. */
async function dropLeftovers(server: EmbeddedPostgres) {
  const client = server.getPgClient();
  await client.connect();
  try {
    const { rows } = await client.query<{ datname: string }>("SELECT datname FROM pg_database WHERE datname LIKE 'horsehub\\_%'");
    for (const { datname } of rows) await client.query(`DROP DATABASE IF EXISTS ${datname} WITH (FORCE)`);
  } finally {
    await client.end();
  }
}

/** Stopping waits for open connections; a script must not hang on one that was forgotten. */
const atMost = (ms: number, work: Promise<unknown>) => Promise.race([work, new Promise((resolve) => setTimeout(resolve, ms).unref())]);

/**
 * Starts the server and creates one empty, migrated database in it.
 * `name` keeps the data folder between runs, so only the first start pays for initdb.
 */
export async function startLocalPostgres(name: string, opts: { migrate?: boolean } = {}): Promise<LocalDatabase> {
  const database = `horsehub_${randomBytes(5).toString("hex")}`;

  if (process.env.TEST_DATABASE_URL) {
    const { default: pg } = await import("pg");
    const admin = async (sql: string) => {
      const client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
      await client.connect();
      try {
        await client.query(sql);
      } finally {
        await client.end();
      }
    };
    await admin(`CREATE DATABASE ${database}`);
    const url = new URL(process.env.TEST_DATABASE_URL);
    url.pathname = `/${database}`;
    if (opts.migrate !== false) migrate(url.toString());
    return { url: url.toString(), stop: () => admin(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`) };
  }

  const databaseDir = path.join(os.tmpdir(), `horsehub-pg18-${name}`);
  const port = await freePort();
  let lastLog = "";
  const server = new EmbeddedPostgres({
    databaseDir,
    user: USER,
    password: PASSWORD,
    port,
    persistent: true,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    // Without separate I/O workers: on Windows they outlive an interrupted run and keep the data folder locked.
    postgresFlags: ["-c", "listen_addresses=127.0.0.1", "-c", "fsync=off", "-c", "io_method=sync"],
    onLog: (line) => void (lastLog = String(line).trim() || lastLog),
    onError: () => {},
  });
  if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await server.initialise();
  await server.start().catch(() => {
    throw new Error(`The test database could not start (data folder ${databaseDir}). Is another run still active? ${lastLog}`);
  });
  await dropLeftovers(server);
  await server.createDatabase(database);
  const url = `postgresql://${USER}:${PASSWORD}@127.0.0.1:${port}/${database}?schema=public&connection_limit=10`;
  if (opts.migrate !== false) migrate(url);
  return {
    url,
    stop: async () => {
      await server.dropDatabase(database).catch(() => {});
      await atMost(10_000, server.stop());
    },
  };
}
