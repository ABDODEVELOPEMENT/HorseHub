"use server";

import type { FormResult } from "@/app/(site)/horses/[slug]/actions";
import type { EquipmentInquiryInput } from "@/lib/validation/equipment";
import { runAction } from "@/server/action";
import { requireActor } from "@/server/actor";
import { sendInquiry } from "@/server/services/messaging";

export async function sendEquipmentInquiryAction(input: EquipmentInquiryInput): Promise<FormResult> {
  return runAction("send-equipment-inquiry", async () => {
    const actor = await requireActor("message:send", "Please sign in to contact the seller.");
    const { conversationId, sellerName } = await sendInquiry(actor, { kind: "equipment", listingId: input?.equipmentId, body: input?.body });
    return { message: `Your message has been sent to ${sellerName ?? "the seller"}.`, href: `/dashboard/messages/${conversationId}` };
  });
}
