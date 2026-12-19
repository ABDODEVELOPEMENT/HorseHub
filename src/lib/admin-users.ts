import "server-only";
import type { AccountStatus, Prisma, Role, VerificationStatus } from "@prisma/client";
import { db } from "@/lib/db";

export const USER_PAGE_SIZE = 30;

const ROLES = ["BUYER", "SELLER", "ADMIN"] as const satisfies readonly Role[];
const STATUSES = ["ACTIVE", "SUSPENDED"] as const satisfies readonly AccountStatus[];
const VERIFICATION = ["UNVERIFIED", "PENDING", "VERIFIED", "REJECTED"] as const satisfies readonly VerificationStatus[];

export const ROLE_LABEL: Record<Role, string> = { BUYER: "Buyer", SELLER: "Seller", ADMIN: "Staff" };
export const VERIFICATION_LABEL: Record<VerificationStatus, string> = { UNVERIFIED: "Not verified", PENDING: "Verification pending", VERIFIED: "Verified", REJECTED: "Verification declined" };

export type UserFilters = { q: string; role: Role | null; status: AccountStatus | null; verification: VerificationStatus | null; page: number };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const pick = <T extends string>(list: readonly T[], v: string) => (list as readonly string[]).includes(v) ? (v as T) : null;

export function parseUserFilters(sp: Record<string, string | string[] | undefined>): UserFilters {
  const page = Number.parseInt(one(sp.page), 10);
  return {
    q: one(sp.q).trim().slice(0, 100),
    role: pick(ROLES, one(sp.role)),
    status: pick(STATUSES, one(sp.status)),
    verification: pick(VERIFICATION, one(sp.verification)),
    page: Number.isFinite(page) && page > 1 ? Math.min(page, 1000) : 1,
  };
}

export function userFilterQuery(f: UserFilters, overrides: Partial<UserFilters> = {}) {
  const m = { ...f, ...overrides };
  const p = new URLSearchParams();
  if (m.q) p.set("q", m.q);
  if (m.role) p.set("role", m.role);
  if (m.status) p.set("status", m.status);
  if (m.verification) p.set("verification", m.verification);
  if (m.page > 1) p.set("page", String(m.page));
  const s = p.toString();
  return s ? `?${s}` : "";
}

const OPEN_REPORTS = { status: { in: ["OPEN", "REVIEWING"] } } satisfies Prisma.ReportWhereInput;

export async function searchUsers(f: UserFilters) {
  const where: Prisma.UserWhereInput = {
    ...(f.role ? { role: f.role } : {}),
    ...(f.status ? { status: f.status } : {}),
    ...(f.verification ? { verificationStatus: f.verification } : {}),
    ...(f.q
      ? { OR: [{ email: { contains: f.q, mode: "insensitive" } }, { name: { contains: f.q, mode: "insensitive" } }, { slug: { contains: f.q, mode: "insensitive" } }] }
      : {}),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * USER_PAGE_SIZE,
      take: USER_PAGE_SIZE,
      select: {
        id: true, name: true, email: true, role: true, status: true, verificationStatus: true, createdAt: true,
        _count: { select: { horses: true, equipment: true, reportsAgainst: { where: OPEN_REPORTS } } },
      },
    }),
    db.user.count({ where }),
  ]);
  return { users, total, pages: Math.max(1, Math.ceil(total / USER_PAGE_SIZE)) };
}

export async function userCounts() {
  const [byRole, suspended, pendingVerification] = await Promise.all([
    db.user.groupBy({ by: ["role"], _count: { _all: true } }),
    db.user.count({ where: { status: "SUSPENDED" } }),
    db.user.count({ where: { verificationStatus: "PENDING" } }),
  ]);
  const role = Object.fromEntries(byRole.map((r) => [r.role, r._count._all])) as Partial<Record<Role, number>>;
  return { buyers: role.BUYER ?? 0, sellers: role.SELLER ?? 0, admins: role.ADMIN ?? 0, suspended, pendingVerification };
}

export async function getUserForAdmin(id: string) {
  return db.user.findUnique({
    where: { id },
    select: {
      id: true, name: true, email: true, emailVerified: true, role: true, status: true, slug: true, sellerType: true,
      phone: true, website: true, city: true, verificationStatus: true, verifiedAt: true, suspendedAt: true, suspendedReason: true,
      createdAt: true, updatedAt: true, stripeCustomerId: true,
      country: { select: { name: true } },
      horses: { orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, name: true, status: true, updatedAt: true } },
      equipment: { orderBy: { updatedAt: "desc" }, take: 20, select: { id: true, title: true, status: true, updatedAt: true } },
      reportsAgainst: {
        orderBy: { createdAt: "desc" },
        take: 20,
        select: { id: true, reason: true, status: true, createdAt: true, horse: { select: { name: true } }, equipment: { select: { title: true } } },
      },
      adminActionsAbout: { orderBy: { createdAt: "desc" }, take: 30, select: { id: true, type: true, note: true, createdAt: true, actor: { select: { name: true, email: true } } } },
      subscriptions: { orderBy: { currentPeriodEnd: "desc" }, take: 1, select: { plan: true, status: true, currentPeriodEnd: true } },
      _count: {
        select: {
          horses: true, equipment: true, reportsFiled: true, favorites: true, equipmentFavorites: true,
          buyerConversations: true, sellerConversations: true, messages: true,
          reportsAgainst: { where: OPEN_REPORTS },
        },
      },
    },
  });
}

export type AdminUserDetail = NonNullable<Awaited<ReturnType<typeof getUserForAdmin>>>;
