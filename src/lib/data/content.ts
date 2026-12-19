import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { HORSES_TAG } from "./horses";

const PUBLIC = { status: "ACTIVE" as const, publishedAt: { not: null }, seller: { status: "ACTIVE" as const } };
export const STABLES_TAG = "stables";
export const BLOG_TAG = "blog";

export async function getStables(opts: { featuredOnly?: boolean; limit?: number } = {}) {
  "use cache";
  cacheLife("hours");
  cacheTag(STABLES_TAG, HORSES_TAG);
  return db.stable.findMany({
    where: opts.featuredOnly ? { isFeatured: true } : undefined,
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
    take: opts.limit,
    include: {
      country: { select: { name: true, slug: true } },
      disciplines: { select: { name: true, slug: true }, orderBy: { name: "asc" } },
      owner: { select: { slug: true, verificationStatus: true } },
      _count: { select: { horses: { where: PUBLIC } } },
    },
  });
}

export async function getPublishedPosts(limit?: number) {
  "use cache";
  cacheLife("hours");
  cacheTag(BLOG_TAG);
  return db.blogPost.findMany({
    where: { publishedAt: { not: null } },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: {
      slug: true,
      title: true,
      excerpt: true,
      coverImage: true,
      category: true,
      readingMinutes: true,
      publishedAt: true,
      authorName: true,
      updatedAt: true,
    },
  });
}

export async function getPostBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(BLOG_TAG, `post:${slug}`);
  return db.blogPost.findFirst({ where: { slug, publishedAt: { not: null } } });
}

