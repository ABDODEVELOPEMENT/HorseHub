import "server-only";
import type { AdminActionType, ReportStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { reportDecisionSchema, submitReportSchema } from "@/lib/validation/report";
import type { Actor } from "../authz";
import { conflict, invalid, notFound, rateLimited } from "../errors";
import { parse } from "../validate";
import { auditIn } from "./audit";
import { queueEmail } from "./mailer";
import { announce, createNotification } from "./notifications";

const PUBLIC = ["ACTIVE", "SOLD"] as const;
const MAX_PER_DAY = 10;

async function findTarget(type: "horse" | "equipment" | "user", id: string) {
  if (type === "horse") {
    const horse = await db.horse.findFirst({ where: { id, status: { in: [...PUBLIC] } }, select: { id: true, sellerId: true } });
    return horse && { horseId: horse.id, reportedUserId: horse.sellerId };
  }
  if (type === "equipment") {
    const item = await db.equipment.findFirst({ where: { id, status: { in: [...PUBLIC] } }, select: { id: true, sellerId: true } });
    return item && { equipmentId: item.id, reportedUserId: item.sellerId };
  }
  const member = await db.user.findUnique({ where: { id }, select: { id: true } });
  return member && { reportedUserId: member.id };
}

/**
 * A member flags a horse, an equipment item or another member for staff.
 * Listing reports also name the seller, so staff see every report against an account.
 */
export async function fileReport(actor: Actor, input: unknown): Promise<{ message: string }> {
  const { targetType, targetId, reason, details } = parse(submitReportSchema, input);
  const target: { horseId?: string; equipmentId?: string; reportedUserId: string } | null = await findTarget(targetType, targetId);
  if (!target) throw notFound(targetType === "user" ? "Member not found." : "Listing not found.");
  if (target.reportedUserId === actor.id) throw invalid("You can't report your own account or listings.");

  const duplicate = await db.report.findFirst({
    where: { reporterId: actor.id, status: { in: ["OPEN", "REVIEWING"] }, horseId: target.horseId ?? null, equipmentId: target.equipmentId ?? null, reportedUserId: target.reportedUserId },
    select: { id: true },
  });
  if (duplicate) return { message: "You've already reported this — our team is reviewing it." };

  const today = await db.report.count({ where: { reporterId: actor.id, createdAt: { gt: new Date(Date.now() - 86_400_000) } } });
  if (today >= MAX_PER_DAY) throw rateLimited("You've sent a lot of reports today. Please contact us if something is urgent.");

  await db.$transaction(async (tx) => {
    const report = await tx.report.create({ data: { ...target, reporterId: actor.id, reason, details }, select: { id: true } });
    await auditIn(tx, { action: "report.filed", actorId: actor.id, target: { type: "report", id: report.id }, metadata: { reason, targetType } });
  });
  return { message: "Thank you. Our moderation team will review your report." };
}

/** Allowed moves, so two staff members acting at once can't overwrite each other. */
export const REPORT_FROM: Record<ReportStatus, ReportStatus[]> = {
  REVIEWING: ["OPEN"],
  RESOLVED: ["OPEN", "REVIEWING"],
  DISMISSED: ["OPEN", "REVIEWING"],
  OPEN: ["RESOLVED", "DISMISSED"],
};

const LOG: Record<ReportStatus, AdminActionType> = { REVIEWING: "REPORT_REVIEWING", RESOLVED: "REPORT_RESOLVED", DISMISSED: "REPORT_DISMISSED", OPEN: "REPORT_REOPENED" };

const DONE: Record<ReportStatus, string> = {
  REVIEWING: "Marked as in review.",
  RESOLVED: "Report resolved. The reporter has been thanked.",
  DISMISSED: "Report dismissed. The reporter has been thanked.",
  OPEN: "Report reopened.",
};

export async function updateReportStatus(staff: Actor, input: unknown): Promise<{ reportId: string; message: string }> {
  const { reportId, status, note: rawNote } = parse(reportDecisionSchema, input, { message: "Invalid request." });
  const note = rawNote?.trim() || null;
  const closing = status === "RESOLVED" || status === "DISMISSED";
  if (closing && (!note || note.length < 10)) throw invalid("Write a short note (at least 10 characters) about what was decided.");

  const now = new Date();
  const notification = await db.$transaction(async (tx) => {
    const updated = await tx.report.updateMany({
      where: { id: reportId, status: { in: REPORT_FROM[status] } },
      data: closing
        ? { status, resolution: note, resolvedAt: now, resolvedById: staff.id }
        : status === "OPEN"
          ? { status, resolution: null, resolvedAt: null, resolvedById: null }
          : { status },
    });
    if (updated.count === 0) throw conflict("This report changed in the meantime. Reload the page to see its current state.");
    const report = await tx.report.findUniqueOrThrow({
      where: { id: reportId },
      select: { reportedUserId: true, reporter: { select: { id: true, email: true, status: true } }, horse: { select: { name: true } }, equipment: { select: { title: true } } },
    });
    await tx.adminAction.create({ data: { actorId: staff.id, reportId, targetUserId: report.reportedUserId, type: LOG[status], note } });
    await auditIn(tx, { action: "report.updated", actorId: staff.id, target: { type: "report", id: reportId }, metadata: { status } });

    if (!closing || report.reporter?.status !== "ACTIVE") return null;
    const about = report.horse ? ` about ${report.horse.name}` : report.equipment ? ` about ${report.equipment.title}` : "";
    const text = `Thank you for your report${about}. Our team has reviewed it.\n\nTo protect everyone's privacy we don't share the details of any action taken. Thank you for helping keep HorseHub safe.`;
    await queueEmail({ to: report.reporter.email, subject: "We've reviewed your report", text }, tx);
    return createNotification(tx, { userId: report.reporter.id, type: "REPORT_REVIEWED", title: "We've reviewed your report", body: text.replace("\n\n", " ") });
  });
  if (notification) await announce(notification);
  return { reportId, message: DONE[status] };
}
