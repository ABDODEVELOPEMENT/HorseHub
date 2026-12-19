import { z } from "./zod";
import { emailField } from "./auth";

export const CONTACT_TOPICS = ["Buying a horse", "Selling & membership", "Verification", "Report a problem", "Press & partnerships", "Other"] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: emailField,
  topic: z.enum(CONTACT_TOPICS),
  body: z.string().trim().min(20, "Please write at least 20 characters").max(4000),
  /** Honeypot — must stay empty. */
  company: z.string().max(0).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;
