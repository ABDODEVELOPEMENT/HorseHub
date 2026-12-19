import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requestContext } from "../context";
import { reportError } from "../report-error";

/**
 * Append-only security log. Messages, passwords and email addresses never go
 * into `metadata`; entries refer to accounts and listings by id.
 */
export const AUDIT_ACTIONS = {
  "auth.login.succeeded": "Signed in",
  "auth.login.failed": "Wrong password",
  "auth.login.blocked": "Sign-in blocked (too many attempts)",
  "auth.login.suspended": "Suspended account tried to sign in",
  "auth.registered": "Account created",
  "auth.password.reset-requested": "Password reset requested",
  "auth.password.reset": "Password reset completed",
  "auth.password.changed": "Password changed",
  "auth.sessions.revoked": "Signed out everywhere",
  "access.denied": "Access refused",
  "listing.submitted": "Listing submitted",
  "listing.deleted": "Listing deleted",
  "listing.approved": "Listing approved",
  "listing.changes-requested": "Changes requested",
  "listing.unpublished": "Listing taken offline",
  "member.became-seller": "Became a seller",
  "member.role-changed": "Role changed",
  "member.suspended": "Member suspended",
  "member.reactivated": "Member reactivated",
  "member.verified": "Seller verified",
  "member.unverified": "Verification removed",
  "member.reset-link-sent": "Reset link sent by staff",
  "report.filed": "Report filed",
  "report.updated": "Report updated",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

export type AuditEntry = {
  action: AuditAction;
  actorId?: string | null;
  target?: { type: "user" | "horse" | "equipment" | "report"; id: string };
  metadata?: Prisma.InputJsonObject;
};

const toRow = (entry: AuditEntry): Prisma.AuditEventCreateManyInput => {
  const context = requestContext();
  return {
    action: entry.action,
    actorId: entry.actorId ?? null,
    targetType: entry.target?.type,
    targetId: entry.target?.id,
    metadata: entry.metadata,
    ipHash: context?.ipHash,
    userAgent: context?.userAgent,
    requestId: context?.requestId,
  };
};

/** Writes the entry in the caller's transaction, so a staff decision and its record succeed or fail together. */
export async function auditIn(tx: Prisma.TransactionClient, entry: AuditEntry) {
  await tx.auditEvent.createMany({ data: [toRow(entry)] });
}

/** For events without a transaction. A failure is reported but doesn't break the request that caused it. */
export async function audit(entry: AuditEntry) {
  try {
    await auditIn(db, entry);
  } catch (err) {
    await reportError("audit", err, { action: entry.action });
  }
}

export const AUDIT_PAGE_SIZE = 50;

export async function listAuditEvents(filter: { action?: AuditAction; accountId?: string; page: number }) {
  const where: Prisma.AuditEventWhereInput = {
    ...(filter.action ? { action: filter.action } : {}),
    ...(filter.accountId ? { OR: [{ actorId: filter.accountId }, { targetId: filter.accountId }] } : {}),
  };
  const [events, total] = await Promise.all([
    db.auditEvent.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (filter.page - 1) * AUDIT_PAGE_SIZE, take: AUDIT_PAGE_SIZE }),
    db.auditEvent.count({ where }),
  ]);
  const ids = [...new Set(events.flatMap((e) => [e.actorId, e.targetType === "user" ? e.targetId : null]).filter((v): v is string => !!v))];
  const users = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } });
  const people = new Map(users.map((u) => [u.id, u]));
  return { events: events.map((e) => ({ ...e, actor: e.actorId ? (people.get(e.actorId) ?? null) : null, targetUser: e.targetType === "user" && e.targetId ? (people.get(e.targetId) ?? null) : null })), total, pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)) };
}

const ACCOUNT_ACTIVITY: AuditAction[] = ["auth.login.succeeded", "auth.login.failed", "auth.login.blocked", "auth.password.changed", "auth.password.reset", "auth.sessions.revoked"];

/** What a member sees about their own account on the security page. */
export function recentAccountActivity(userId: string, take = 12) {
  return db.auditEvent.findMany({
    where: { targetType: "user", targetId: userId, action: { in: ACCOUNT_ACTIVITY } },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, action: true, userAgent: true, createdAt: true },
  });
}
