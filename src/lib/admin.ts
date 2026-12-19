import "server-only";
import type { ListingStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const QUEUE_TABS = [
  { id: "pending", label: "Waiting for review", statuses: ["PENDING_REVIEW"] },
  { id: "changes", label: "Changes requested", statuses: ["REJECTED"] },
  { id: "live", label: "Live", statuses: ["ACTIVE"] },
  { id: "all", label: "All", statuses: ["DRAFT", "PENDING_REVIEW", "ACTIVE", "SOLD", "REJECTED", "ARCHIVED"] },
] as const satisfies readonly { id: string; label: string; statuses: readonly ListingStatus[] }[];

export type QueueTab = (typeof QUEUE_TABS)[number]["id"];

export function queueTab(value: string | string[] | undefined) {
  return QUEUE_TABS.find((t) => t.id === value) ?? QUEUE_TABS[0];
}

export async function reviewCounts() {
  const rows = await db.horse.groupBy({ by: ["status"], _count: { _all: true } });
  const by = Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<ListingStatus, number>>;
  return Object.fromEntries(QUEUE_TABS.map((t) => [t.id, t.statuses.reduce((a, s) => a + (by[s] ?? 0), 0)])) as Record<QueueTab, number>;
}

const PAGE_SIZE = 50;

export async function reviewQueue(tab: (typeof QUEUE_TABS)[number], query: string) {
  const q = query.trim();
  const where: Prisma.HorseWhereInput = {
    status: { in: [...tab.statuses] },
    ...(q
      ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { seller: { email: { contains: q, mode: "insensitive" } } }, { seller: { name: { contains: q, mode: "insensitive" } } }] }
      : {}),
  };
  return db.horse.findMany({
    where,
    // The review queue is first-come, first-served; other tabs show the latest activity first.
    orderBy: tab.id === "pending" ? { updatedAt: "asc" } : { updatedAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true, name: true, slug: true, status: true, updatedAt: true, priceAmount: true, currency: true, priceOnRequest: true,
      breed: { select: { name: true } },
      country: { select: { name: true } },
      seller: { select: { id: true, name: true, email: true, verificationStatus: true } },
      media: { where: { type: "IMAGE" }, orderBy: { position: "asc" }, take: 1, select: { url: true } },
      _count: { select: { media: true, reports: { where: { status: "OPEN" } } } },
    },
  });
}

export async function getListingForReview(horseId: string) {
  return db.horse.findUnique({
    where: { id: horseId },
    include: {
      breed: { select: { name: true } },
      country: { select: { name: true } },
      stable: { select: { name: true } },
      disciplines: { select: { name: true } },
      media: { orderBy: [{ type: "asc" }, { position: "asc" }] },
      hotspots: { orderBy: { position: "asc" } },
      verifications: true,
      reports: { orderBy: { createdAt: "desc" }, take: 20, select: { id: true, reason: true, details: true, status: true, createdAt: true } },
      moderation: { orderBy: { createdAt: "desc" }, include: { reviewer: { select: { name: true, email: true } } } },
      seller: {
        select: {
          id: true, name: true, email: true, slug: true, role: true, status: true, sellerType: true, verificationStatus: true, verifiedAt: true, createdAt: true,
          _count: { select: { horses: true, reportsAgainst: { where: { status: "OPEN" } } } },
        },
      },
    },
  });
}

// ── Equipment ─────────────────────────────────────────────────────────────

export async function equipmentReviewCounts() {
  const rows = await db.equipment.groupBy({ by: ["status"], _count: { _all: true } });
  const by = Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<ListingStatus, number>>;
  return Object.fromEntries(QUEUE_TABS.map((t) => [t.id, t.statuses.reduce((a, s) => a + (by[s] ?? 0), 0)])) as Record<QueueTab, number>;
}

export async function equipmentReviewQueue(tab: (typeof QUEUE_TABS)[number], query: string) {
  const q = query.trim();
  const where: Prisma.EquipmentWhereInput = {
    status: { in: [...tab.statuses] },
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { seller: { email: { contains: q, mode: "insensitive" } } },
            { seller: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  return db.equipment.findMany({
    where,
    orderBy: tab.id === "pending" ? { updatedAt: "asc" } : { updatedAt: "desc" },
    take: PAGE_SIZE,
    select: {
      id: true, title: true, slug: true, status: true, updatedAt: true, priceAmount: true, currency: true, category: true, condition: true,
      country: { select: { name: true } },
      seller: { select: { id: true, name: true, email: true, verificationStatus: true } },
      media: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
      _count: { select: { media: true } },
    },
  });
}

export async function getEquipmentForReview(id: string) {
  return db.equipment.findUnique({
    where: { id },
    include: {
      country: { select: { name: true } },
      disciplines: { select: { name: true } },
      media: { orderBy: { position: "asc" } },
      moderation: { orderBy: { createdAt: "desc" }, include: { reviewer: { select: { name: true, email: true } } } },
      seller: {
        select: {
          id: true, name: true, email: true, slug: true, role: true, status: true, sellerType: true, verificationStatus: true, verifiedAt: true, createdAt: true,
          _count: { select: { horses: true, equipment: true, reportsAgainst: { where: { status: "OPEN" } } } },
        },
      },
    },
  });
}
