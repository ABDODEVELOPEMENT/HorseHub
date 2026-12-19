import "server-only";
import { db } from "@/lib/db";
import { notFound } from "../errors";
import { parseId } from "../validate";

/** Counts a page view of a live listing for its seller's statistics. */
export async function recordView(kind: "horse" | "equipment", rawId: unknown) {
  const id = parseId(rawId, notFound("Listing not found."));
  const where = { id, status: "ACTIVE" as const };
  const data = { viewCount: { increment: 1 } };
  if (kind === "equipment") {
    if ((await db.equipment.updateMany({ where, data })).count === 0) throw notFound("Listing not found.");
    return;
  }
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  await db.$transaction(async (tx) => {
    if ((await tx.horse.updateMany({ where, data })).count === 0) throw notFound("Listing not found.");
    await tx.horseDailyStat.upsert({ where: { horseId_date: { horseId: id, date } }, create: { horseId: id, date, views: 1 }, update: { views: { increment: 1 } } });
  });
}
