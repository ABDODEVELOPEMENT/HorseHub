import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PAGE_SIZE } from "@/lib/domain";
import type { HorseFilters } from "@/lib/search-params";
import { findHorseIds, inOrder, suggestSearch } from "./search";

export const HORSES_TAG = "horses";
export const horseTag = (slug: string) => `horse:${slug}`;

/** Live and published, from an account that is not suspended. */
export const PUBLIC_STATUS: Prisma.HorseWhereInput = { status: "ACTIVE", publishedAt: { not: null }, seller: { status: "ACTIVE" } };

export const horseCardSelect = {
  id: true,
  slug: true,
  name: true,
  headline: true,
  gender: true,
  birthDate: true,
  heightCm: true,
  color: true,
  trainingLevel: true,
  priceAmount: true,
  currency: true,
  priceOnRequest: true,
  featuredUntil: true,
  publishedAt: true,
  city: true,
  breed: { select: { name: true, slug: true } },
  country: { select: { name: true, code: true, slug: true } },
  seller: { select: { name: true, slug: true, verificationStatus: true, sellerType: true } },
  media: {
    where: { type: "IMAGE" },
    orderBy: { position: "asc" },
    take: 1,
    select: { url: true, alt: true, width: true, height: true },
  },
  _count: { select: { media: { where: { type: "VIDEO" } } } },
} satisfies Prisma.HorseSelect;

export type HorseCardData = Prisma.HorseGetPayload<{ select: typeof horseCardSelect }>;

export function isFeatured(h: { featuredUntil: Date | null }, now = new Date()): boolean {
  return !!h.featuredUntil && h.featuredUntil > now;
}

export type HorseSearchResult = {
  items: HorseCardData[];
  total: number;
  page: number;
  pageCount: number;
  /** A close spelling that does have results, when this search has none. */
  suggestion: string | null;
  /** Reference time used by the query (for age and featured status). */
  now: Date;
};

export async function searchHorses(filters: HorseFilters): Promise<HorseSearchResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);

  const now = new Date();
  const page = filters.page ?? 1;
  const { ids, total } = await findHorseIds(filters, now, { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const [rows, suggestion] = await Promise.all([
    ids.length > 0 ? db.horse.findMany({ where: { id: { in: ids } }, select: horseCardSelect }) : [],
    total === 0 && filters.q ? suggestSearch("horse", filters.q) : null,
  ]);
  return { items: inOrder(ids, rows), total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)), suggestion, now };
}

export async function getFeaturedHorses(limit = 6): Promise<HorseCardData[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);
  const now = new Date();
  const featured = await db.horse.findMany({
    where: { ...PUBLIC_STATUS, featuredUntil: { gt: now } },
    select: horseCardSelect,
    orderBy: [{ featuredUntil: "desc" }],
    take: limit,
  });
  if (featured.length >= limit) return featured;
  // Top up with the newest listings so the section never looks empty.
  const rest = await db.horse.findMany({
    where: { ...PUBLIC_STATUS, id: { notIn: featured.map((h) => h.id) } },
    select: horseCardSelect,
    orderBy: { publishedAt: "desc" },
    take: limit - featured.length,
  });
  return [...featured, ...rest];
}

export async function countPublicHorses(where: Prisma.HorseWhereInput = {}): Promise<number> {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);
  return db.horse.count({ where: { AND: [PUBLIC_STATUS, where] } });
}

export async function getHorseBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG, horseTag(slug));
  return db.horse.findFirst({
    where: { slug, status: { in: ["ACTIVE", "SOLD"] }, publishedAt: { not: null }, seller: { status: "ACTIVE" } },
    include: {
      breed: true,
      country: true,
      disciplines: { orderBy: { name: "asc" } },
      stable: { select: { name: true, slug: true } },
      media: { orderBy: [{ type: "asc" }, { position: "asc" }] },
      hotspots: { orderBy: { position: "asc" } },
      documents: { where: { isPublic: true }, orderBy: { createdAt: "asc" } },
      verifications: { where: { status: "VERIFIED" }, orderBy: { field: "asc" } },
      seller: {
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          sellerType: true,
          city: true,
          languages: true,
          verificationStatus: true,
          createdAt: true,
          country: { select: { name: true } },
          _count: { select: { horses: { where: PUBLIC_STATUS } } },
        },
      },
    },
  });
}

export type HorseDetail = NonNullable<Awaited<ReturnType<typeof getHorseBySlug>>>;

export async function getSimilarHorses(horse: { id: string; breedId: string; disciplineIds: string[] }, limit = 3) {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);
  return db.horse.findMany({
    where: {
      ...PUBLIC_STATUS,
      id: { not: horse.id },
      OR: [{ breedId: horse.breedId }, { disciplines: { some: { id: { in: horse.disciplineIds } } } }],
    },
    select: horseCardSelect,
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
}

export async function getPublicHorseSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  return db.horse.findMany({
    where: PUBLIC_STATUS,
    select: { slug: true, updatedAt: true },
    orderBy: { publishedAt: "desc" },
  });
}

export async function getMarketStats() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  const [horses, countries, verifiedSellers] = await Promise.all([
    db.horse.count({ where: PUBLIC_STATUS }),
    db.country.count({ where: { horses: { some: PUBLIC_STATUS } } }),
    db.user.count({ where: { verificationStatus: "VERIFIED", status: "ACTIVE", horses: { some: PUBLIC_STATUS } } }),
  ]);
  return { horses, countries, verifiedSellers };
}
