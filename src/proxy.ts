import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { demoMode } from "@/lib/demo";
import { logger } from "@/server/logger";

/**
 * Real 404 status codes for unknown slugs.
 *
 * With Cache Components, a page starts streaming with a 200 before it can call
 * notFound(), so a missing listing would be a "soft 404" (still noindex). This
 * Proxy runs first and does one indexed lookup per detail page. It only answers
 * 404 when the slug is certainly not public, using the same rules as the pages;
 * anything else continues to the page as usual. It also marks filtered
 * marketplace views as noindex, which lets the page itself stay static.
 *
 * A demo skips the lookup: it would need its own copy of the sample database here,
 * so unknown slugs get the not-found page with a 200 and noindex.
 */
type Check = (slug: string) => Promise<boolean>;

const PUBLIC_LISTING = { status: { in: ["ACTIVE" as const, "SOLD" as const] }, publishedAt: { not: null }, seller: { status: "ACTIVE" as const } };

const CHECKS: { pattern: RegExp; exists: Check }[] = [
  { pattern: /^\/horses\/([^/]+)$/, exists: async (slug) => !!(await db.horse.findFirst({ where: { slug, ...PUBLIC_LISTING }, select: { id: true } })) },
  { pattern: /^\/equipment\/([^/]+)$/, exists: async (slug) => !!(await db.equipment.findFirst({ where: { slug, ...PUBLIC_LISTING }, select: { id: true } })) },
  {
    pattern: /^\/sellers\/([^/]+)$/,
    exists: async (slug) => !!(await db.user.findFirst({ where: { slug, status: "ACTIVE", role: { in: ["SELLER", "ADMIN"] } }, select: { id: true } })),
  },
  { pattern: /^\/blog\/([^/]+)$/, exists: async (slug) => !!(await db.blogPost.findFirst({ where: { slug, publishedAt: { not: null } }, select: { id: true } })) },
  { pattern: /^\/horses-for-sale\/breed\/([^/]+)$/, exists: async (slug) => !!(await db.breed.findUnique({ where: { slug }, select: { id: true } })) },
  { pattern: /^\/horses-for-sale\/discipline\/([^/]+)$/, exists: async (slug) => !!(await db.discipline.findUnique({ where: { slug }, select: { id: true } })) },
  { pattern: /^\/horses-for-sale\/country\/([^/]+)$/, exists: async (slug) => !!(await db.country.findUnique({ where: { slug }, select: { id: true } })) },
];

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  for (const { pattern, exists } of demoMode ? [] : CHECKS) {
    const match = pattern.exec(path);
    if (!match) continue;
    let slug: string;
    try {
      slug = decodeURIComponent(match[1]);
    } catch {
      break; // malformed escape: let the page handle it
    }
    try {
      if (!(await exists(slug))) return NextResponse.rewrite(new URL("/_not-found-page", request.url), { status: 404 });
    } catch (err) {
      // Never block a page because the check itself failed; the page applies the same rules.
      logger.error("slug check failed", { error: err });
    }
    break;
  }
  const response = NextResponse.next();
  // Sorted, filtered and paged views repeat the main page: search engines should follow their links but not list them.
  const filtered = [...request.nextUrl.searchParams].some(([key, value]) => key !== "_rsc" && value !== "");
  if (filtered && path.startsWith("/horses-for-sale")) response.headers.set("X-Robots-Tag", "noindex, follow");
  return response;
}

export const config = {
  matcher: [
    "/horses-for-sale",
    "/horses/:slug",
    "/equipment/:slug",
    "/sellers/:slug",
    "/blog/:slug",
    "/horses-for-sale/breed/:slug",
    "/horses-for-sale/discipline/:slug",
    "/horses-for-sale/country/:slug",
  ],
};
