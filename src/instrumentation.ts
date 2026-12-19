import type { Instrumentation } from "next";

/** Runs once when a server process starts, before it takes requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { startServer } = await import("./server/startup");
  await startServer();
}

/** Errors thrown while rendering a page or running a route handler that nothing else caught. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportError } = await import("./server/report-error");
  await reportError("request", error, {
    path: request.path.split("?")[0], // query strings can hold search text and reset tokens
    method: request.method,
    route: context.routePath,
    kind: context.routeType,
    digest: (error as { digest?: string }).digest,
  });
};
