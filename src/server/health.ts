import "server-only";
import { db } from "@/lib/db";
import { emailConfigured } from "@/lib/integrations/email";
import { storageProvider } from "@/lib/integrations/media-storage";
import { stripeConfigured, webhookConfigured } from "@/lib/integrations/stripe";
import { realtimeDriver } from "./realtime/bus";

const TIMEOUT_MS = 2_000;

function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`No answer within ${TIMEOUT_MS} ms`)), TIMEOUT_MS);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Ready means the database answers and has the tables this build expects. */
export async function checkReadiness() {
  const started = performance.now();
  try {
    await withTimeout(db.$queryRaw`SELECT 1 FROM "Job" LIMIT 1`);
    return { ready: true as const, databaseMs: Math.round(performance.now() - started) };
  } catch (error) {
    return { ready: false as const, error };
  }
}

/** For the staff system page: sizes and activity of the database, and the job queue. */
export async function databaseOverview() {
  const [[info], tables, jobs, oldest] = await Promise.all([
    db.$queryRaw<{ version: string; bytes: bigint; connections: bigint; max: string }[]>`
      SELECT current_setting('server_version') AS version, pg_database_size(current_database()) AS bytes,
        (SELECT count(*) FROM pg_stat_activity WHERE datname = current_database()) AS connections, current_setting('max_connections') AS max`,
    db.$queryRaw<{ name: string; bytes: bigint; rows: bigint; seqScans: bigint | null; indexScans: bigint | null }[]>`
      SELECT relname AS name, pg_total_relation_size(relid) AS bytes, n_live_tup AS rows, seq_scan AS "seqScans", idx_scan AS "indexScans"
      FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 10`,
    db.job.groupBy({ by: ["status"], _count: { _all: true } }),
    db.job.findFirst({ where: { status: "QUEUED" }, orderBy: { runAt: "asc" }, select: { runAt: true } }),
  ]);
  return {
    version: info.version, bytes: Number(info.bytes), connections: Number(info.connections), maxConnections: Number(info.max),
    tables: tables.map((t) => ({ name: t.name, bytes: Number(t.bytes), rows: Number(t.rows), seqScans: Number(t.seqScans ?? 0), indexScans: Number(t.indexScans ?? 0) })),
    jobs: Object.fromEntries(jobs.map((j) => [j.status, j._count._all])) as Partial<Record<"QUEUED" | "RUNNING" | "DONE" | "FAILED", number>>,
    oldestQueued: oldest?.runAt ?? null,
  };
}

/** Which integrations are switched on. Says nothing about whether the provider accepts the keys. */
export const integrations = () => [
  { name: "Photo and video storage", value: storageProvider() === "cloudinary" ? "Cloudinary" : storageProvider() === "local" ? "Local folder (development)" : null },
  { name: "Payments", value: stripeConfigured() ? (webhookConfigured() ? "Stripe" : "Stripe, webhook secret missing") : null },
  { name: "Email", value: emailConfigured() ? "Resend" : process.env.NODE_ENV !== "production" ? "Printed to the console (development)" : null },
  { name: "Error reporting", value: process.env.SENTRY_DSN ? "Sentry" : null },
  { name: "Real-time events", value: realtimeDriver() === "postgres" ? "PostgreSQL LISTEN/NOTIFY" : "In memory, one server process" },
  { name: "Background jobs", value: process.env.JOBS_WORKER === "off" ? "Separate worker" : "Inside the web server" },
];
