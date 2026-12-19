"use server";

import type { InquiryInput } from "@/lib/validation/horse";
import { runAction, type ActionFailure } from "@/server/action";
import { requireActor } from "@/server/actor";
import { sendInquiry } from "@/server/services/messaging";

/** `href` points to the conversation the message landed in. */
export type FormResult = { ok: true; message: string; href?: string } | ActionFailure;

export async function sendInquiryAction(input: InquiryInput): Promise<FormResult> {
  return runAction("send-inquiry", async () => {
    const actor = await requireActor("message:send", "Please sign in to contact the seller.");
    const { conversationId, sellerName } = await sendInquiry(actor, { kind: "horse", listingId: input?.horseId, body: input?.body });
    return { message: `Your message has been sent to ${sellerName ?? "the seller"}.`, href: `/dashboard/messages/${conversationId}` };
  });
}
