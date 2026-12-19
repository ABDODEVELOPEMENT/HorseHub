import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { HORSES_TAG, horseCardSelect } from "./horses";

const PUBLIC = { status: "ACTIVE" as const, publishedAt: { not: null }, seller: { status: "ACTIVE" as const } };
export const SELLERS_TAG = "sellers";

export async function getSellerBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(SELLERS_TAG, HORSES_TAG);
  const seller = await db.user.findFirst({
    where: { slug, status: "ACTIVE", role: { in: ["SELLER", "ADMIN"] } },
    select: {
      id: true,
      name: true,
      slug: true,
      image: true,
      coverImage: true,
      bio: true,
      sellerType: true,
      city: true,
      website: true,
      languages: true,
      verificationStatus: true,
      createdAt: true,
      country: { select: { name: true, slug: true } },
      stables: { select: { name: true, slug: true, tagline: true } },
      horses: { where: PUBLIC, select: horseCardSelect, orderBy: { publishedAt: "desc" } },
      reviewsReceived: {
        where: { status: "PUBLISHED" },
        orderBy: { createdAt: "desc" },
        select: { id: true, rating: true, title: true, body: true, createdAt: true, author: { select: { name: true } } },
      },
    },
  });
  if (!seller) return null;
  const ratings = seller.reviewsReceived.map((r) => r.rating);
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null;
  return { ...seller, avgRating };
}

export async function getTrustedSellers(limit = 4) {
  "use cache";
  cacheLife("hours");
  cacheTag(SELLERS_TAG, HORSES_TAG);
  const rows = await db.user.findMany({
    where: { verificationStatus: "VERIFIED", status: "ACTIVE", slug: { not: null }, horses: { some: PUBLIC } },
    select: {
      name: true,
      slug: true,
      sellerType: true,
      city: true,
      country: { select: { name: true } },
      _count: { select: { horses: { where: PUBLIC } } },
      reviewsReceived: { where: { status: "PUBLISHED" }, select: { rating: true } },
      horses: {
        where: PUBLIC,
        take: 1,
        orderBy: { publishedAt: "desc" },
        select: { media: { where: { type: "IMAGE" }, orderBy: { position: "asc" }, take: 1, select: { url: true } } },
      },
    },
    orderBy: { horses: { _count: "desc" } },
    take: limit,
  });
  return rows.map((s) => ({
    name: s.name,
    slug: s.slug!,
    sellerType: s.sellerType,
    location: [s.city, s.country?.name].filter(Boolean).join(", "),
    listingCount: s._count.horses,
    reviewCount: s.reviewsReceived.length,
    avgRating: s.reviewsReceived.length
      ? s.reviewsReceived.reduce((a, r) => a + r.rating, 0) / s.reviewsReceived.length
      : null,
    image: s.horses[0]?.media[0]?.url ?? null,
  }));
}

export async function getPublicSellerSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(SELLERS_TAG, HORSES_TAG);
  return db.user.findMany({
    where: { slug: { not: null }, status: "ACTIVE", horses: { some: PUBLIC } },
    select: { slug: true, updatedAt: true },
  });
}
