import "server-only";
import { logger } from "@/server/logger";

export type EmailResult = { ok: true } | { ok: false; reason: "not_configured" | "send_failed" };

type EmailMessage = { to: string; subject: string; text: string; html?: string };

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

/**
 * Transactional email via the Resend HTTP API (no SDK dependency).
 * When not configured:
 *  - development: the message is logged to the server console so flows can be tested;
 *  - production: returns `not_configured` so callers can tell the user honestly.
 */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[email:dev] To: ${message.to}\n[email:dev] Subject: ${message.subject}\n${message.text}\n`);
      return { ok: true };
    }
    return { ok: false, reason: "not_configured" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: message.to, subject: message.subject, text: message.text, html: message.html }),
    });
    if (!res.ok) {
      logger.error("email was not accepted", { status: res.status, reason: (await res.text()).slice(0, 300) });
      return { ok: false, reason: "send_failed" };
    }
    return { ok: true };
  } catch (err) {
    logger.error("email could not be sent", { error: err });
    return { ok: false, reason: "send_failed" };
  }
}
