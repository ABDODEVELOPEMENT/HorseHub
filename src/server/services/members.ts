import "server-only";
import { db } from "@/lib/db";
import { issuePasswordReset } from "@/lib/password-reset";
import { absoluteUrl } from "@/lib/seo";
import { changeRoleSchema, reactivateSchema, suspendSchema } from "@/lib/validation/admin-users";
import type { Actor } from "../authz";
import { conflict, invalid, notFound, unavailable } from "../errors";
import { publish } from "../realtime/bus";
import { parse, parseId } from "../validate";
import { sellerSlug } from "./accounts";
import { auditIn } from "./audit";
import { queueEmail } from "./mailer";
import { announce, createNotification } from "./notifications";

/** Staff actions on member accounts. Each writes the staff history shown in the admin area and the audit log. */
type Outcome = { userId: string; message: string; changed: boolean };

const VISIBLE = ["PENDING_REVIEW", "ACTIVE", "SOLD"] as const;
const BAD_REQUEST = { message: "Invalid request." };

export async function changeRole(staff: Actor, input: unknown): Promise<Outcome> {
  const { userId, role } = parse(changeRoleSchema, input, BAD_REQUEST);
  if (userId === staff.id) throw invalid("You can't change your own role. Ask another staff member.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true, role: true, slug: true, status: true } });
  if (!user) throw notFound("Account not found.");
  if (user.role === role) return { userId, changed: false, message: "No change — the account already has this role." };
  if (role === "ADMIN" && user.status !== "ACTIVE") throw conflict("Reactivate the account before giving it staff access.");
  if (role === "BUYER") {
    // A buyer has no public profile, so live listings would point to a missing seller page.
    const where = { sellerId: userId, status: { in: [...VISIBLE] } };
    const [horses, items] = await Promise.all([db.horse.count({ where }), db.equipment.count({ where })]);
    if (horses + items > 0) throw conflict(`This account has ${horses + items} listing(s) in review, live or sold. Archive them first, or suspend the account instead.`);
  }

  await db.$transaction(async (tx) => {
    const needsProfile = role !== "BUYER" && !user.slug;
    await tx.user.update({ where: { id: userId }, data: { role, ...(needsProfile ? { slug: sellerSlug(user.name), sellerType: "PRIVATE" as const } : {}) } });
    await tx.adminAction.create({ data: { actorId: staff.id, targetUserId: userId, type: "ROLE_CHANGED", note: `${user.role} → ${role}` } });
    await auditIn(tx, { action: "member.role-changed", actorId: staff.id, target: { type: "user", id: userId }, metadata: { from: user.role, to: role } });
  });
  return { userId, changed: true, message: role === "ADMIN" ? "Staff access granted. It applies from their next page load." : `Role changed to ${role.toLowerCase()}.` };
}

export async function suspendMember(staff: Actor, input: unknown): Promise<Outcome> {
  const { userId, reason } = parse(suspendSchema, input);
  if (userId === staff.id) throw invalid("You can't suspend your own account.");
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, role: true, status: true } });
  if (!user) throw notFound("Account not found.");
  if (user.role === "ADMIN") throw conflict("Remove staff access before suspending this account.");
  if (user.status === "SUSPENDED") return { userId, changed: false, message: "This account is already suspended." };

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status: "SUSPENDED", suspendedAt: new Date(), suspendedReason: reason, sessionVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { userId } });
    await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
    await tx.adminAction.create({ data: { actorId: staff.id, targetUserId: userId, type: "SUSPENDED", note: reason } });
    await auditIn(tx, { action: "member.suspended", actorId: staff.id, target: { type: "user", id: userId } });
    await queueEmail({
      to: user.email,
      subject: "Your HorseHub account has been suspended",
      text: `Your HorseHub account has been suspended, and your listings are hidden from the marketplace.\n\nReason given by our team:\n${reason}\n\nIf you believe this is a mistake, contact us: ${absoluteUrl("/contact")}`,
    }, tx);
  });
  await publish([userId], { type: "session.ended" });
  return { userId, changed: true, message: "Account suspended. Their listings are hidden and they can no longer sign in." };
}

export async function reactivateMember(staff: Actor, input: unknown): Promise<Outcome> {
  const { userId, note } = parse(reactivateSchema, input, BAD_REQUEST);
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, status: true } });
  if (!user) throw notFound("Account not found.");
  if (user.status === "ACTIVE") return { userId, changed: false, message: "This account is already active." };

  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status: "ACTIVE", suspendedAt: null, suspendedReason: null } });
    await tx.adminAction.create({ data: { actorId: staff.id, targetUserId: userId, type: "REACTIVATED", note: note || null } });
    await auditIn(tx, { action: "member.reactivated", actorId: staff.id, target: { type: "user", id: userId } });
    await queueEmail({
      to: user.email,
      subject: "Your HorseHub account is active again",
      text: "Your HorseHub account has been reactivated. You can sign in again, and your live listings are visible in the marketplace.",
    }, tx);
  });
  return { userId, changed: true, message: "Account reactivated." };
}

export async function sendResetLink(staff: Actor, rawId: unknown): Promise<Outcome> {
  const userId = parseId(rawId, notFound("Account not found."));
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, status: true } });
  if (!user) throw notFound("Account not found.");
  if (user.status !== "ACTIVE") throw conflict("Reactivate the account first.");

  const sent = await issuePasswordReset(user, "staff");
  if (!sent.ok) throw unavailable(sent.reason === "not_configured" ? "Email is not configured on this server, so no link was sent." : "The email could not be sent. Try again shortly.");
  await db.$transaction(async (tx) => {
    await tx.adminAction.create({ data: { actorId: staff.id, targetUserId: userId, type: "PASSWORD_RESET_SENT" } });
    await auditIn(tx, { action: "member.reset-link-sent", actorId: staff.id, target: { type: "user", id: userId } });
  });
  return { userId, changed: true, message: `A reset link was sent to ${user.email}. It expires in one hour.` };
}

export async function setVerification(staff: Actor, rawId: unknown, verified: boolean): Promise<Outcome> {
  const userId = parseId(rawId, notFound("Seller not found."));
  const seller = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!seller || seller.role === "BUYER") throw notFound("Seller not found.");

  const notification = await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: verified ? { verificationStatus: "VERIFIED", verifiedAt: new Date() } : { verificationStatus: "UNVERIFIED", verifiedAt: null } });
    await tx.adminAction.create({ data: { actorId: staff.id, targetUserId: userId, type: verified ? "SELLER_VERIFIED" : "SELLER_UNVERIFIED" } });
    await auditIn(tx, { action: verified ? "member.verified" : "member.unverified", actorId: staff.id, target: { type: "user", id: userId } });
    return createNotification(tx, verified
      ? { userId, type: "SELLER_VERIFIED", title: "You're a verified seller", body: "Your profile now shows the verified badge, and new listings go live without review.", href: "/dashboard/listings" }
      : { userId, type: "SELLER_UNVERIFIED", title: "Your verified badge was removed", body: "Your next listings will be reviewed before they go live. Contact us if you have questions.", href: "/contact" });
  });
  await announce(notification);
  return { userId, changed: true, message: verified ? "Seller marked as verified. Their future listings publish without review." : "Verification removed. Their next listings will be reviewed." };
}
