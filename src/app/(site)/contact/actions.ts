"use server";

import type { ContactInput } from "@/lib/validation/contact";
import { requestIp, runAction, type ActionFailure } from "@/server/action";
import { submitContactMessage } from "@/server/services/contact";

export type ContactResult = { ok: true; message: string } | ActionFailure;

export async function sendContactMessage(input: ContactInput): Promise<ContactResult> {
  return runAction("contact", async () => submitContactMessage(input, await requestIp()));
}
