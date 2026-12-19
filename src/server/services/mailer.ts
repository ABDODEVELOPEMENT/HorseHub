import "server-only";
import type { Prisma } from "@prisma/client";
import { emailConfigured } from "@/lib/integrations/email";
import { enqueue } from "../jobs/queue";

/** Development prints emails to the console; production needs a provider. */
export const emailAvailable = () => emailConfigured() || process.env.NODE_ENV !== "production";

/**
 * Queues a notification email, so a slow or failing provider never holds up the
 * request and the message is retried. Password reset links are sent directly
 * instead (src/lib/password-reset.ts): a working link must never sit in a table.
 */
export async function queueEmail(message: { to: string; subject: string; text: string }, tx?: Prisma.TransactionClient): Promise<boolean> {
  if (!emailAvailable()) return false;
  await enqueue("email.send", message, { tx });
  return true;
}
