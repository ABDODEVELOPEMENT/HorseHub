import { createHash, timingSafeEqual } from "node:crypto";
import { metrics } from "@/server/metrics";

const digest = (v: string) => createHash("sha256").update(v).digest();

/** Prometheus metrics. Looks like a missing page unless METRICS_TOKEN is set and sent as a bearer token. */
export async function GET(request: Request) {
  const given = request.headers.get("authorization") ?? "";
  const token = process.env.METRICS_TOKEN;
  if (!token || !timingSafeEqual(digest(given), digest(`Bearer ${token}`))) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(await metrics.register.metrics(), { headers: { "Content-Type": metrics.register.contentType, "Cache-Control": "no-store" } });
}
