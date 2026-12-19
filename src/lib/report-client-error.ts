let ready: Promise<typeof import("@sentry/nextjs")> | undefined;

/** Sends a browser error to Sentry. The library is downloaded only when a DSN is set and an error has happened. */
export async function reportClientError(error: unknown, digest?: string) {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  ready ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({ dsn, tracesSampleRate: 0, dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false }, defaultIntegrations: false });
    return Sentry;
  });
  (await ready).captureException(error, digest ? { tags: { digest } } : undefined);
}
