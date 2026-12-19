import { logger } from "./logger";
import { metrics } from "./metrics";

/** One place for unexpected errors: log line, metric and, when SENTRY_DSN is set, a Sentry event. */
export async function reportError(source: string, error: unknown, fields: Record<string, unknown> = {}) {
  metrics.errors.inc({ source });
  logger.error(`unexpected error in ${source}`, { error, ...fields });
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureException(error, { tags: { source }, extra: fields });
}
