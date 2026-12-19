import { reportClientError } from "@/lib/report-client-error";

/** Errors outside React, such as in event handlers. Does nothing until a DSN is configured. */
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  window.addEventListener("error", (e) => void reportClientError(e.error ?? e.message));
  window.addEventListener("unhandledrejection", (e) => void reportClientError(e.reason));
}
