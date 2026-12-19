"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionFailure } from "@/server/action";
import { requireActor } from "@/server/actor";
import type { Actor } from "@/server/authz";
import { refreshListing, refreshSellers } from "@/server/cache";
import { setVerification } from "@/server/services/members";
import { approveListing, sendBackListing } from "@/server/services/moderation";

export type AdminResult = { ok: true; message: string } | ActionFailure;

const moderate = (name: string, fn: (staff: Actor) => ReturnType<typeof approveListing>): Promise<AdminResult> =>
  runAction(name, async () => {
    const { message, change } = await fn(await requireActor("listing:moderate"));
    refreshListing(change);
    return { message };
  });

export async function approveListingAction(horseId: string): Promise<AdminResult> {
  return moderate("approve-listing", (staff) => approveListing(staff, "horse", horseId));
}
export async function requestChangesAction(horseId: string, reason: string): Promise<AdminResult> {
  return moderate("request-changes", (staff) => sendBackListing(staff, "horse", horseId, reason, "CHANGES_REQUESTED"));
}
export async function unpublishListingAction(horseId: string, reason: string): Promise<AdminResult> {
  return moderate("unpublish-listing", (staff) => sendBackListing(staff, "horse", horseId, reason, "UNPUBLISHED"));
}

export async function approveEquipmentAction(equipmentId: string): Promise<AdminResult> {
  return moderate("approve-equipment", (staff) => approveListing(staff, "equipment", equipmentId));
}
export async function requestEquipmentChangesAction(equipmentId: string, reason: string): Promise<AdminResult> {
  return moderate("request-equipment-changes", (staff) => sendBackListing(staff, "equipment", equipmentId, reason, "CHANGES_REQUESTED"));
}
export async function unpublishEquipmentAction(equipmentId: string, reason: string): Promise<AdminResult> {
  return moderate("unpublish-equipment", (staff) => sendBackListing(staff, "equipment", equipmentId, reason, "UNPUBLISHED"));
}

export async function setSellerVerificationAction(userId: string, verified: boolean): Promise<AdminResult> {
  return runAction("set-verification", async () => {
    const outcome = await setVerification(await requireActor("member:manage"), userId, verified === true);
    refreshSellers();
    revalidatePath(`/admin/users/${outcome.userId}`);
    return { message: outcome.message };
  });
}
