import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db } from "@/lib/db";
import { slugify } from "@/lib/format";
import { hashResetToken, issuePasswordReset } from "@/lib/password-reset";
import { changePasswordSchema, forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from "@/lib/validation/auth";
import type { Actor } from "../authz";
import { AppError, invalid, rateLimited, unavailable } from "../errors";
import { metrics } from "../metrics";
import { publish } from "../realtime/bus";
import { CHECK_FIELDS, parse } from "../validate";
import { audit, auditIn } from "./audit";
import { emailAvailable } from "./mailer";
import { announce, createNotification } from "./notifications";
import { clear, enforce, hit, peek } from "./rate-limit";

const BCRYPT_COST = 12;
/** Compared when the account doesn't exist, so the answer takes the same time either way. */
const DUMMY_HASH = "$2b$12$Z.YGPt2BVgZ3K489XkW0pOvncYuHRAiZTxNKIRfumPh7egY8a7Pva";

export const sellerSlug = (name: string | null) => `${slugify(name ?? "") || "seller"}-${randomBytes(3).toString("hex")}`;

// ── Signing in ────────────────────────────────────────────────────────────

export type SignInRefusal = "invalid" | "blocked" | "suspended";

/**
 * Checks an email and password. Wrong passwords are counted per account and
 * address, per account, and per address. Only failures count, whether or not
 * the account exists, so the limits reveal nothing. "suspended" is only
 * returned after a correct password.
 */
export async function verifyCredentials(raw: unknown, ip: string | null) {
  const refuse = (reason: SignInRefusal) => ({ ok: false as const, reason });
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return refuse("invalid");
  const { email, password } = parsed.data;
  const address = ip ?? "unknown";
  const subjects = [["login:account-ip", `${email}|${address}`], ["login:account", email], ["login:ip", address]] as const;

  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, name: true, image: true, role: true, status: true, passwordHash: true, sessionVersion: true } });
  const target = user ? ({ type: "user", id: user.id } as const) : undefined;

  const limits = await Promise.all(subjects.map(([policy, subject]) => peek(policy, subject)));
  if (limits.some((l) => !l.allowed)) {
    metrics.logins.inc({ outcome: "blocked" });
    await audit({ action: "auth.login.blocked", target });
    return refuse("blocked");
  }

  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user?.passwordHash || !matches) {
    await Promise.all(subjects.map(([policy, subject]) => hit(policy, subject)));
    metrics.logins.inc({ outcome: "failed" });
    await audit({ action: "auth.login.failed", target });
    return refuse("invalid");
  }
  if (user.status !== "ACTIVE") {
    metrics.logins.inc({ outcome: "suspended" });
    await audit({ action: "auth.login.suspended", target });
    return refuse("suspended");
  }
  await clear(...subjects[0]);
  metrics.logins.inc({ outcome: "succeeded" });
  await audit({ action: "auth.login.succeeded", actorId: user.id, target });
  return { ok: true as const, user };
}

// ── Creating an account ───────────────────────────────────────────────────

export async function registerAccount(input: unknown, ip: string | null) {
  const { name, email, password, accountType } = parse(registerSchema, input, CHECK_FIELDS);
  await enforce("register:ip", ip, "Too many accounts were created from this connection. Please try again later.");
  const taken = () => new AppError("CONFLICT", "An account with this email already exists.", { fieldErrors: { email: "Already registered — try signing in." } });
  if (await db.user.findUnique({ where: { email }, select: { id: true } })) throw taken();

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  // Sellers get a public profile address straight away; the suffix keeps it unique.
  const seller = accountType === "SELLER" ? { sellerType: "PRIVATE" as const, slug: sellerSlug(name) } : {};
  try {
    await db.$transaction(async (tx) => {
      const user = await tx.user.create({ data: { name, email, role: accountType, passwordHash, ...seller }, select: { id: true } });
      await auditIn(tx, { action: "auth.registered", actorId: user.id, target: { type: "user", id: user.id }, metadata: { accountType } });
    });
  } catch (err) {
    if ((err as { code?: string }).code === "P2002") throw taken();
    throw err;
  }
  return { email, password };
}

/** Switches a buyer account to a seller account. Does nothing for sellers and staff. */
export async function becomeSeller(actor: Actor) {
  if (actor.role !== "BUYER") return;
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { role: "SELLER", sellerType: "PRIVATE", slug: actor.slug ?? sellerSlug(actor.name) } });
    await auditIn(tx, { action: "member.became-seller", actorId: actor.id, target: { type: "user", id: actor.id } });
  });
}

// ── Passwords and sessions ────────────────────────────────────────────────

const RESET_SENT = "If an account exists for that address, we've sent a link to reset your password. It expires in one hour.";

/** Gives the same answer whether or not the account exists. */
export async function requestPasswordReset(input: unknown, ip: string | null): Promise<{ message: string }> {
  const { email } = parse(forgotPasswordSchema, input, { message: "Enter a valid email address." });
  // Decided before the account is looked up, so the answer can't depend on it.
  if (!emailAvailable()) throw unavailable("Password reset emails are temporarily unavailable. Please contact support.");
  await enforce("password-reset:ip", ip);
  if (!(await hit("password-reset:account", email)).allowed) return { message: RESET_SENT };

  const user = await db.user.findUnique({ where: { email }, select: { id: true, email: true, status: true } });
  if (user?.status !== "ACTIVE") return { message: RESET_SENT };
  await audit({ action: "auth.password.reset-requested", target: { type: "user", id: user.id } });
  const sent = await issuePasswordReset(user, "member");
  if (!sent.ok) throw unavailable("We couldn't send the email right now. Please try again shortly.");
  return { message: RESET_SENT };
}

/** Sets a new password from an emailed link. The link works once, and every existing session ends. */
export async function resetPassword(input: unknown): Promise<{ message: string }> {
  const { token, password } = parse(resetPasswordSchema, input, CHECK_FIELDS);
  const expired = () => invalid("This reset link is invalid or has expired. Please request a new one.");
  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: hashResetToken(token) }, select: { id: true, userId: true, usedAt: true, expiresAt: true } });
  if (!record || record.usedAt || record.expiresAt < new Date()) throw expired();

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const notification = await db.$transaction(async (tx) => {
    // Claiming the token in the same statement that checks it means two requests can't both use it.
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claimed.count === 0) throw expired();
    return replacePassword(tx, record.userId, passwordHash, "auth.password.reset");
  });
  await announce(notification);
  await publish([record.userId], { type: "session.ended" });
  return { message: "Your password has been updated. You can now sign in." };
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

async function replacePassword(tx: Tx, userId: string, passwordHash: string, action: "auth.password.reset" | "auth.password.changed") {
  await tx.user.update({ where: { id: userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
  await tx.session.deleteMany({ where: { userId } });
  await tx.passwordResetToken.deleteMany({ where: { userId, usedAt: null } });
  await auditIn(tx, { action, actorId: userId, target: { type: "user", id: userId } });
  return createNotification(tx, {
    userId, type: "SECURITY", title: "Your password was changed", href: "/dashboard/security",
    body: "Every device that was signed in has been signed out. If this wasn't you, reset your password now and contact us.",
  });
}

/** Asks for the password again before a sensitive change, so an unattended open session isn't enough. */
async function reauthenticate(actor: Actor, password: string) {
  const limit = await hit("reauthenticate:user", actor.id);
  if (!limit.allowed) throw rateLimited("Too many attempts. Please wait a few minutes and try again.", limit.retryAfterSec);
  const user = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { passwordHash: true } });
  if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    throw invalid("Your current password is not correct.", { currentPassword: "Not correct" });
  }
  await clear("reauthenticate:user", actor.id);
}

/** Ends every session, this one included. The caller signs the current device in again. */
export async function changePassword(actor: Actor, input: unknown) {
  const { currentPassword, password } = parse(changePasswordSchema, input, CHECK_FIELDS);
  await reauthenticate(actor, currentPassword);
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const notification = await db.$transaction((tx) => replacePassword(tx, actor.id, passwordHash, "auth.password.changed"));
  await announce(notification);
  return { email: actor.email, password };
}

export async function revokeSessions(actor: Actor, currentPassword: unknown) {
  const password = parse(z.string().min(1, "Enter your password").max(128), currentPassword);
  await reauthenticate(actor, password);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: actor.id }, data: { sessionVersion: { increment: 1 } } });
    await tx.session.deleteMany({ where: { userId: actor.id } });
    await auditIn(tx, { action: "auth.sessions.revoked", actorId: actor.id, target: { type: "user", id: actor.id } });
  });
  await publish([actor.id], { type: "session.ended" });
  return { email: actor.email, password };
}

/** What a session must still match to stay valid. Null once the account is gone or suspended. */
export async function sessionState(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { status: true, sessionVersion: true, passwordHash: true } });
  return user?.status === "ACTIVE" ? user : null;
}

