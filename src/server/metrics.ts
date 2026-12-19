import client from "prom-client";

/**
 * Prometheus metrics for this process, served by /api/metrics. Kept on globalThis
 * because Next.js bundles pages, actions and route handlers separately and each
 * bundle would otherwise get its own registry.
 */
function create() {
  const register = new client.Registry();
  client.collectDefaultMetrics({ register, prefix: "horsehub_" });
  const registers = [register];
  return {
    register,
    httpDuration: new client.Histogram({ name: "horsehub_api_duration_seconds", help: "API request duration", labelNames: ["route", "method", "status"], buckets: [0.005, 0.02, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5], registers }),
    actionDuration: new client.Histogram({ name: "horsehub_action_duration_seconds", help: "Server action duration", labelNames: ["action", "outcome"], buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5], registers }),
    dbDuration: new client.Histogram({ name: "horsehub_db_query_duration_seconds", help: "Database query duration", buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5], registers }),
    slowQueries: new client.Counter({ name: "horsehub_db_slow_queries_total", help: "Queries slower than SLOW_QUERY_MS", registers }),
    errors: new client.Counter({ name: "horsehub_errors_total", help: "Unexpected errors", labelNames: ["source"], registers }),
    logins: new client.Counter({ name: "horsehub_logins_total", help: "Sign-in attempts", labelNames: ["outcome"], registers }),
    rateLimited: new client.Counter({ name: "horsehub_rate_limited_total", help: "Requests refused by a rate limit", labelNames: ["policy"], registers }),
    jobs: new client.Counter({ name: "horsehub_jobs_total", help: "Finished background jobs", labelNames: ["type", "outcome"], registers }),
    streams: new client.Gauge({ name: "horsehub_realtime_streams", help: "Open realtime connections", registers }),
  };
}

const store = globalThis as unknown as { horsehubMetrics?: ReturnType<typeof create> };
export const metrics = (store.horsehubMetrics ??= create());
