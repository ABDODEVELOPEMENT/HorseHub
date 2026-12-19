import { connection } from "next/server";

/** The process is up. Never touches the database, so a database outage doesn't restart healthy servers. */
export async function GET() {
  await connection();
  return Response.json({ status: "ok", uptimeSec: Math.round(process.uptime()) }, { headers: { "Cache-Control": "no-store" } });
}
