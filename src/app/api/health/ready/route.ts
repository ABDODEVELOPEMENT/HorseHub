import { connection } from "next/server";
import { checkReadiness } from "@/server/health";
import { logger } from "@/server/logger";

/** Whether this server can take traffic. Details of a failure go to the log, not to the caller. */
export async function GET() {
  await connection();
  const result = await checkReadiness();
  if (!result.ready) logger.error("readiness check failed", { error: result.error });
  return Response.json(
    result.ready ? { status: "ok", checks: { database: "ok" }, databaseMs: result.databaseMs } : { status: "unavailable", checks: { database: "failed" } },
    { status: result.ready ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
