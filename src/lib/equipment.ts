import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getCountries, getDisciplines } from "@/lib/data/taxonomy";
import { slugify } from "@/lib/format";
import { SLOT_STATUSES, sellerPlan } from "@/lib/listings";

/** Seller rules for equipment items: ownership, plan quotas and slugs. */

export async function getOwnedEquipment(equipmentId: string, userId: string) {
  return db.equipment.findFirst({
    where: { id: equipmentId, sellerId: userId },
    select: { id: true, slug: true, title: true, status: true, publishedAt: true },
  });
}

export async function equipmentPhotoQuota(equipmentId: string, userId: string) {
  const plan = await sellerPlan(userId);
  const limit = plan.limits.photosPerListing;
  const used = await db.equipmentMedia.count({ where: { equipmentId } });
  return { plan, limit, used, remaining: Math.max(0, limit - used), message: `The ${plan.name} plan allows ${limit} photos per item.` };
}

export async function equipmentSlotQuota(userId: string, excludeId?: string) {
  const plan = await sellerPlan(userId);
  const used = await db.equipment.count({
    where: { sellerId: userId, status: { in: [...SLOT_STATUSES] }, ...(excludeId ? { id: { not: excludeId } } : {}) },
  });
  const limit = plan.limits.equipmentListings;
  return { plan, used, limit, available: limit === null || used < limit };
}

/** Readable, unique slug such as "passier-dressage-saddle-17". */
export async function makeEquipmentSlug(title: string, ignoreId?: string) {
  const base = slugify(title).slice(0, 70).replace(/-+$/, "") || "item";
  for (const candidate of [base, `${base}-${randomBytes(2).toString("hex")}`, `${base}-${randomBytes(4).toString("hex")}`]) {
    const taken = await db.equipment.findFirst({ where: { slug: candidate, ...(ignoreId ? { id: { not: ignoreId } } : {}) }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${base}-${randomBytes(6).toString("hex")}`;
}

/** Everything the edit screen needs about one of the seller's own items. */
export async function getEquipmentForEdit(equipmentId: string, userId: string) {
  return db.equipment.findFirst({
    where: { id: equipmentId, sellerId: userId },
    include: {
      disciplines: { select: { id: true } },
      media: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      _count: { select: { conversations: true } },
    },
  });
}

export async function getEquipmentFormOptions() {
  const [disciplines, countries] = await Promise.all([getDisciplines(), getCountries()]);
  return {
    disciplines: disciplines.map((d) => ({ id: d.id, name: d.name })),
    countries: countries.map((c) => ({ id: c.id, name: c.name })),
  };
}
