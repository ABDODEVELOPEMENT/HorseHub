import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "../logger";
import { metrics } from "../metrics";
import { reportError } from "../report-error";
import { JOB_HANDLERS, type JobPayloads, type JobType } from "./handlers";

/**
 * Background work stored in PostgreSQL. Several workers can run at once: each
 * claims rows with FOR UPDATE SKIP LOCKED. A job that throws is retried with a
 * growing pause; one whose worker died is picked up again after LOCK_MS. Jobs
 * can therefore run twice, so handlers must tolerate that.
 */
const LOCK_MS = 5 * 60_000;
const BACKOFF_SEC = [30, 120, 600, 1800];

export async function enqueue<T extends JobType>(type: T, payload: JobPayloads[T], opts: { runAt?: Date; dedupeKey?: string; tx?: Prisma.TransactionClient } = {}) {
  await (opts.tx ?? db).job.createMany({
    data: [{ type, payload: payload as Prisma.InputJsonValue, runAt: opts.runAt, dedupeKey: opts.dedupeKey }],
    skipDuplicates: true,
  });
}

type ClaimedJob = { id: string; type: string; payload: unknown; attempts: number; maxAttempts: number };

/** Columns are UTC timestamps without a zone, so dates are passed as UTC text rather than zone-aware values. */
const claim = (limit: number, now: Date) => db.$queryRaw<ClaimedJob[]>`
  UPDATE "Job" SET "status" = 'RUNNING', "lockedAt" = ${now.toISOString()}::timestamp, "attempts" = "attempts" + 1
  WHERE "id" IN (
    SELECT "id" FROM "Job"
    WHERE ("status" = 'QUEUED' AND "runAt" <= ${now.toISOString()}::timestamp) OR ("status" = 'RUNNING' AND "lockedAt" < ${new Date(now.getTime() - LOCK_MS).toISOString()}::timestamp)
    ORDER BY "runAt" LIMIT ${limit} FOR UPDATE SKIP LOCKED
  )
  RETURNING "id", "type", "payload", "attempts", "maxAttempts"`;

async function run(job: ClaimedJob, now: Date) {
  try {
    const handler = JOB_HANDLERS[job.type as JobType] as ((payload: unknown) => Promise<void>) | undefined;
    if (!handler) throw new Error(`No handler for job type "${job.type}"`);
    await handler(job.payload);
    // The payload may hold an address and message text; it has no use once the job is done.
    await db.job.update({ where: { id: job.id }, data: { status: "DONE", finishedAt: new Date(), lockedAt: null, lastError: null, payload: {} } });
    metrics.jobs.inc({ type: job.type, outcome: "done" });
  } catch (err) {
    const gaveUp = job.attempts >= job.maxAttempts;
    const pause = BACKOFF_SEC[Math.min(job.attempts - 1, BACKOFF_SEC.length - 1)];
    await db.job.update({
      where: { id: job.id },
      data: {
        lastError: (err instanceof Error ? err.message : String(err)).slice(0, 500),
        lockedAt: null,
        ...(gaveUp ? { status: "FAILED", finishedAt: new Date() } : { status: "QUEUED", runAt: new Date(now.getTime() + pause * 1000) }),
      },
    });
    metrics.jobs.inc({ type: job.type, outcome: gaveUp ? "failed" : "retry" });
    if (gaveUp) await reportError("job", err, { jobId: job.id, type: job.type });
    else logger.warn("job will be retried", { jobId: job.id, type: job.type, attempt: job.attempts, retryInSec: pause });
  }
}

/** Runs due jobs until none are left (or `max` is reached). Returns how many ran. */
export async function runDueJobs({ batch = 5, max = 100, now = () => new Date() }: { batch?: number; max?: number; now?: () => Date } = {}): Promise<number> {
  let done = 0;
  while (done < max) {
    const jobs = await claim(batch, now());
    if (jobs.length === 0) break;
    await Promise.all(jobs.map((job) => run(job, now())));
    done += jobs.length;
  }
  return done;
}

const POLL_MS = 5_000;
const worker = globalThis as unknown as { horsehubWorker?: NodeJS.Timeout };

/** Polls for due jobs inside the web server. Set JOBS_WORKER=off to run them elsewhere (`npm run jobs`). */
export function startWorker() {
  if (worker.horsehubWorker) return;
  let busy = false;
  let hour = -1;
  worker.horsehubWorker = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const now = new Date();
      if (now.getUTCHours() !== hour) {
        hour = now.getUTCHours();
        // The key makes this one clean-up per hour, however many servers run.
        await enqueue("maintenance.cleanup", {}, { dedupeKey: `cleanup:${now.toISOString().slice(0, 13)}` });
      }
      await runDueJobs();
    } catch (err) {
      // The database may be restarting; the next tick tries again.
      logger.warn("job worker could not run", { error: err });
    } finally {
      busy = false;
    }
  }, POLL_MS);
  worker.horsehubWorker.unref();
  logger.info("job worker started", { pollMs: POLL_MS });
}
