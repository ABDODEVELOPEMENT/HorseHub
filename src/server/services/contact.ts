import "server-only";
import { db } from "@/lib/db";
import { contactSchema } from "@/lib/validation/contact";
import { rateLimited } from "../errors";
import { parse } from "../validate";
import { queueEmail } from "./mailer";
import { enforce } from "./rate-limit";

const MAX_PER_EMAIL_PER_HOUR = 5;

export async function submitContactMessage(input: unknown, ip: string | null): Promise<{ message: string }> {
  // Bots fill the hidden field; answer normally without storing anything.
  if (typeof input === "object" && input !== null && "company" in input && input.company) return { message: "Thank you — we'll reply by email." };
  const { name, email, topic, body } = parse(contactSchema, input);
  await enforce("contact:ip", ip, "You've sent several messages recently. We'll reply to those first.");
  const recent = await db.contactMessage.count({ where: { email, createdAt: { gt: new Date(Date.now() - 3_600_000) } } });
  if (recent >= MAX_PER_EMAIL_PER_HOUR) throw rateLimited("You've sent several messages recently. We'll reply to those first.");

  await db.$transaction(async (tx) => {
    await tx.contactMessage.create({ data: { name, email, topic, body } });
    const inbox = process.env.CONTACT_INBOX;
    if (inbox) await queueEmail({ to: inbox, subject: `[Contact] ${topic} — ${name}`, text: `${name} <${email}>\n\n${body}` }, tx);
  });
  return { message: "Thank you — your message has reached our team. We usually reply within two working days." };
}
