import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import type { Actor } from "../authz";
import { notFound } from "../errors";
import { idSchema } from "../validate";

export const favoriteSchema = z.object({ kind: z.enum(["horse", "equipment"]), id: idSchema });
export type FavoriteTarget = z.infer<typeof favoriteSchema>;

const LIVE = { status: "ACTIVE" as const, publishedAt: { not: null }, seller: { status: "ACTIVE" as const } };

/** Ids only: cached listing cards use them to show each visitor their own saved state. */
export async function listFavoriteIds(actor: Actor) {
  const [horses, equipment] = await Promise.all([
    db.favorite.findMany({ where: { userId: actor.id }, select: { horseId: true } }),
    db.equipmentFavorite.findMany({ where: { userId: actor.id }, select: { equipmentId: true } }),
  ]);
  return { horses: horses.map((f) => f.horseId), equipment: equipment.map((f) => f.equipmentId) };
}

/** Saving twice is fine. Only listings the public can see may be saved. */
export async function saveFavorite(actor: Actor, { kind, id }: FavoriteTarget) {
  const userId = actor.id;
  if (kind === "horse") {
    if (!(await db.horse.findFirst({ where: { id, ...LIVE }, select: { id: true } }))) throw notFound("This horse is no longer available.");
    await db.favorite.createMany({ data: { userId, horseId: id }, skipDuplicates: true });
  } else {
    if (!(await db.equipment.findFirst({ where: { id, ...LIVE }, select: { id: true } }))) throw notFound("This item is no longer available.");
    await db.equipmentFavorite.createMany({ data: { userId, equipmentId: id }, skipDuplicates: true });
  }
}

/** Always works, so sold or withdrawn listings can be cleared from the list. */
export async function removeFavorite(actor: Actor, { kind, id }: FavoriteTarget) {
  if (kind === "horse") await db.favorite.deleteMany({ where: { userId: actor.id, horseId: id } });
  else await db.equipmentFavorite.deleteMany({ where: { userId: actor.id, equipmentId: id } });
}
