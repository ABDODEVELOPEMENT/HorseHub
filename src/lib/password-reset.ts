import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { sendEmail, type EmailResult } from "@/lib/integrations/email";
import { absoluteUrl } from "@/lib/seo";

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export const hashResetToken = (token: string) => createHash("sha256").update(token).digest("hex");

/**
 * Replaces any unused reset token with a new one and emails the link.
 * Only the hash is stored, so the link cannot be rebuilt from the database.
 */
export async function issuePasswordReset(user: { id: string; email: string }, requestedBy: "member" | "staff"): Promise<EmailResult> {
  const token = randomBytes(32).toString("hex");
  await db.$transaction([
    db.passwordResetToken.deleteMany({ where: { userId: user.id, usedAt: null } }),
    db.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) } }),
  ]);
  const link = absoluteUrl(`/reset-password?token=${token}`);
  const intro =
    requestedBy === "staff"
      ? "HorseHub support has sent you a link to set a new password for your account."
      : "Someone requested a password reset for your HorseHub account.";
  return sendEmail({
    to: user.email,
    subject: "Reset your HorseHub password",
    text: `${intro}\n\nReset your password: ${link}\n\nThis link expires in one hour. If you didn't expect it, you can ignore this email — your password stays the same.`,
  });
}
