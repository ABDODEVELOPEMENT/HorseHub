import "server-only";
import type { Prisma, ReportStatus } from "@prisma/client";
import { db } from "@/lib/db";

export const REPORT_PAGE_SIZE = 40;

export const REPORT_TABS = [
  { id: "open", label: "Open", statuses: ["OPEN"] },
  { id: "reviewing", label: "In review", statuses: ["REVIEWING"] },
  { id: "closed", label: "Closed", statuses: ["RESOLVED", "DISMISSED"] },
  { id: "all", label: "All", statuses: ["OPEN", "REVIEWING", "RESOLVED", "DISMISSED"] },
] as const satisfies readonly { id: string; label: string; statuses: readonly ReportStatus[] }[];

export const REPORT_TYPES = [
  { id: "all", label: "Everything" },
  { id: "horse", label: "Horses" },
  { id: "equipment", label: "Equipment" },
  { id: "user", label: "Members" },
] as const;

export type ReportTab = (typeof REPORT_TABS)[number];
export type ReportType = (typeof REPORT_TYPES)[number]["id"];

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseReportFilters(sp: Record<string, string | string[] | undefined>) {
  const page = Number.parseInt(one(sp.page), 10);
  return {
    tab: REPORT_TABS.find((t) => t.id === one(sp.tab)) ?? REPORT_TABS[0],
    type: (REPORT_TYPES.find((t) => t.id === one(sp.type))?.id ?? "all") as ReportType,
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 1000) : 1,
  };
}

function typeWhere(type: ReportType): Prisma.ReportWhereInput {
  if (type === "horse") return { horseId: { not: null } };
  if (type === "equipment") return { equipmentId: { not: null } };
  if (type === "user") return { horseId: null, equipmentId: null };
  return {};
}

export async function reportCounts() {
  const rows = await db.report.groupBy({ by: ["status"], _count: { _all: true } });
  const by = Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<ReportStatus, number>>;
  return Object.fromEntries(REPORT_TABS.map((t) => [t.id, t.statuses.reduce((a, s) => a + (by[s] ?? 0), 0)])) as Record<ReportTab["id"], number>;
}

export async function reportQueue(tab: ReportTab, type: ReportType, page: number) {
  const where: Prisma.ReportWhereInput = { status: { in: [...tab.statuses] }, ...typeWhere(type) };
  const [reports, total] = await Promise.all([
    db.report.findMany({
      where,
      // Open reports are handled oldest first; other tabs show the latest activity.
      orderBy: tab.id === "open" ? { createdAt: "asc" } : { createdAt: "desc" },
      skip: (page - 1) * REPORT_PAGE_SIZE,
      take: REPORT_PAGE_SIZE,
      select: {
        id: true, reason: true, details: true, status: true, createdAt: true, resolvedAt: true,
        reporter: { select: { name: true, email: true } },
        reportedUser: { select: { id: true, name: true, email: true, status: true } },
        horse: { select: { id: true, name: true } },
        equipment: { select: { id: true, title: true } },
      },
    }),
    db.report.count({ where }),
  ]);
  return { reports, total, pages: Math.max(1, Math.ceil(total / REPORT_PAGE_SIZE)) };
}

export async function getReportForAdmin(id: string) {
  const report = await db.report.findUnique({
    where: { id },
    select: {
      id: true, reason: true, details: true, status: true, resolution: true, createdAt: true, resolvedAt: true,
      reporter: { select: { id: true, name: true, email: true, status: true, _count: { select: { reportsFiled: true } } } },
      reportedUser: {
        select: { id: true, name: true, email: true, role: true, status: true, verificationStatus: true, createdAt: true, _count: { select: { reportsAgainst: true } } },
      },
      horse: { select: { id: true, name: true, slug: true, status: true, media: { where: { type: "IMAGE" }, orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      equipment: { select: { id: true, title: true, slug: true, status: true, media: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      resolvedBy: { select: { name: true, email: true } },
      actions: { orderBy: { createdAt: "desc" }, select: { id: true, type: true, note: true, createdAt: true, actor: { select: { name: true, email: true } } } },
    },
  });
  if (!report) return null;

  // Other reports about the same listing or member, to spot patterns.
  const related = await db.report.findMany({
    where: {
      id: { not: report.id },
      OR: [
        ...(report.horse ? [{ horseId: report.horse.id }] : []),
        ...(report.equipment ? [{ equipmentId: report.equipment.id }] : []),
        ...(report.reportedUser ? [{ reportedUserId: report.reportedUser.id }] : []),
      ] satisfies Prisma.ReportWhereInput[],
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, reason: true, status: true, createdAt: true, horse: { select: { name: true } }, equipment: { select: { title: true } } },
  });
  return { ...report, related };
}

export type AdminReportDetail = NonNullable<Awaited<ReturnType<typeof getReportForAdmin>>>;

/** What a report is about, for labels. */
export function reportSubject(r: { horse: { name: string } | null; equipment: { title: string } | null; reportedUser?: { name: string | null; email: string } | null }) {
  if (r.horse) return { kind: "Horse", title: r.horse.name };
  if (r.equipment) return { kind: "Equipment", title: r.equipment.title };
  return { kind: "Member", title: r.reportedUser?.name ?? r.reportedUser?.email ?? "Deleted account" };
}
