import "server-only";
import { PrismaClient } from "@prisma/client";
import { demoMode } from "@/lib/demo";
import { demoAdapter } from "@/lib/demo-db";
import { logger } from "@/server/logger";
import { metrics } from "@/server/metrics";

/** Every query is timed for /api/metrics; slow ones are logged (the SQL only, never its values). */
function create() {
  const client = new PrismaClient({
    ...(demoMode ? { adapter: demoAdapter } : {}),
    log: [{ emit: "event", level: "query" }, { emit: "event", level: "warn" }, { emit: "event", level: "error" }],
  });
  const slowMs = Number(process.env.SLOW_QUERY_MS) || 500;
  client.$on("query", (e) => {
    metrics.dbDuration.observe(e.duration / 1000);
    if (e.duration < slowMs) return;
    metrics.slowQueries.inc();
    logger.warn("slow query", { durationMs: e.duration, sql: e.query.slice(0, 500) });
  });
  client.$on("warn", (e) => logger.warn("prisma", { detail: e.message }));
  client.$on("error", (e) => logger.error("prisma", { detail: e.message }));
  return client;
}

/** One client per process, shared between the separately bundled parts of the app and kept across hot reloads. */
const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof create> };

export const db = (globalForPrisma.prisma ??= create());
