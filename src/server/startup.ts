import "server-only";
import { demoMode } from "@/lib/demo";
import { checkEnv } from "./env";
import { startWorker } from "./jobs/queue";
import { logger } from "./logger";
import { closeBus } from "./realtime/bus";
import { closeStreams } from "./realtime/stream";

/** Checks the configuration, connects error reporting and starts background work. */
export async function startServer() {
  if (demoMode) {
    logger.warn("demo mode: sample data only, nothing is saved");
    return; // no accounts, so there are no settings to check, mails to send or jobs to run
  }
  const { errors, warnings } = checkEnv(process.env);
  for (const warning of warnings) logger.warn(`configuration: ${warning}`);
  if (errors.length > 0) {
    for (const error of errors) logger.error(`configuration: ${error}`);
    // A production server with broken settings should fail its deployment, not its visitors.
    if (process.env.NODE_ENV === "production") process.exit(1);
  }

  if (process.env.SENTRY_DSN) {
    const Sentry = await import("@sentry/nextjs");
    Sentry.init({
      dsn: process.env.SENTRY_DSN,
      environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV,
      release: process.env.RELEASE || undefined,
      // Errors only: no tracing, and no addresses, cookies or request bodies.
      tracesSampleRate: 0,
      dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    });
    logger.info("error reporting is on");
  }

  if (process.env.JOBS_WORKER !== "off") startWorker();

  // Open event streams would otherwise keep the server from stopping until the platform kills it.
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      closeStreams();
      void closeBus();
    });
  }
}
