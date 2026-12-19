import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getBreeds, getCountries, getDisciplines } from "@/lib/data/taxonomy";
import { slugify } from "@/lib/format";
import { getPlan, type PlanDefinition } from "@/lib/plans";
import type { MediaKind } from "@/lib/media";

/** Statuses that occupy one of the plan's active-listing slots. */
export const SLOT_STATUSES = ["ACTIVE", "PENDING_REVIEW"] as const;
/** Statuses visible to the public. */
export const PUBLIC_STATUSES = ["ACTIVE", "SOLD"] as const;

export async function getOwnedHorse(horseId: string, userId: string) {
  return db.horse.findFirst({
    where: { id: horseId, sellerId: userId },
    select: { id: true, slug: true, name: true, status: true, publishedAt: true, featuredUntil: true },
  });
}

export async function sellerPlan(userId: string): Promise<PlanDefinition> {
  const sub = await db.subscription.findFirst({
    where: { userId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } },
    orderBy: { currentPeriodEnd: "desc" },
    select: { plan: true },
  });
  return getPlan(sub?.plan ?? "FREE");
}

export async function mediaQuota(horseId: string, userId: string, kind: MediaKind) {
  const plan = await sellerPlan(userId);
  const limit = kind === "IMAGE" ? plan.limits.photosPerListing : plan.limits.videosPerListing;
  const used = await db.horseMedia.count({ where: { horseId, type: kind } });
  const remaining = Math.max(0, limit - used);
  const message =
    limit === 0
      ? `Videos aren't included in the ${plan.name} plan. Upgrade to Professional to add videos.`
      : `The ${plan.name} plan allows ${limit} ${kind === "IMAGE" ? "photos" : "videos"} per horse.`;
  return { plan, limit, used, remaining, message };
}

export async function listingSlotQuota(userId: string, excludeHorseId?: string) {
  const plan = await sellerPlan(userId);
  const used = await db.horse.count({
    where: { sellerId: userId, status: { in: [...SLOT_STATUSES] }, ...(excludeHorseId ? { id: { not: excludeHorseId } } : {}) },
  });
  const limit = plan.limits.activeListings;
  return { plan, used, limit, available: limit === null || used < limit };
}

/** Readable, unique slug such as "nour-al-sahra-arabian-mare". */
export async function makeHorseSlug(parts: { name: string; breed: string; gender: string }, ignoreId?: string) {
  const base = slugify(`${parts.name} ${parts.breed} ${parts.gender}`) || "horse";
  for (const candidate of [base, `${base}-${randomBytes(2).toString("hex")}`, `${base}-${randomBytes(4).toString("hex")}`]) {
    const taken = await db.horse.findFirst({ where: { slug: candidate, ...(ignoreId ? { id: { not: ignoreId } } : {}) }, select: { id: true } });
    if (!taken) return candidate;
  }
  return `${base}-${randomBytes(6).toString("hex")}`;
}

/** Everything the edit screen needs about one of the seller's own listings. */
export async function getListingForEdit(horseId: string, userId: string) {
  return db.horse.findFirst({
    where: { id: horseId, sellerId: userId },
    include: {
      breed: { select: { name: true } },
      disciplines: { select: { id: true } },
      media: { orderBy: [{ type: "asc" }, { position: "asc" }, { createdAt: "asc" }] },
      hotspots: { orderBy: { position: "asc" } },
      dailyStats: { where: { date: { gte: new Date(Date.now() - 30 * 86_400_000) } }, select: { views: true, inquiries: true } },
      _count: { select: { conversations: true, favorites: true } },
    },
  });
}

export async function getSellerStables(userId: string) {
  return db.stable.findMany({ where: { ownerId: userId }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}

export const LISTING_STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_REVIEW: "In review",
  ACTIVE: "Live",
  REJECTED: "Changes needed",
  SOLD: "Sold",
  ARCHIVED: "Archived",
};

/** Select options for the listing form. */
export async function getListingFormOptions(userId: string) {
  const [breeds, disciplines, countries, stables] = await Promise.all([getBreeds(), getDisciplines(), getCountries(), getSellerStables(userId)]);
  return {
    breeds: breeds.map((b) => ({ id: b.id, name: b.name })),
    disciplines: disciplines.map((d) => ({ id: d.id, name: d.name })),
    countries: countries.map((c) => ({ id: c.id, name: c.name })),
    stables,
  };
}
