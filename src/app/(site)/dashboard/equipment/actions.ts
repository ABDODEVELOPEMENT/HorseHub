"use server";

import { redirect } from "next/navigation";
import type { UploadTarget } from "@/lib/integrations/media-storage";
import type { EquipmentInput } from "@/lib/validation/equipment";
import { runAction, type ActionFailure, type ActionResult } from "@/server/action";
import { requireActor } from "@/server/actor";
import type { Actor } from "@/server/authz";
import { refreshListing, type ListingChange } from "@/server/cache";
import {
  attachEquipmentPhoto, createEquipment, deleteEquipment, describeEquipmentPhoto, moveEquipmentPhoto, moveEquipmentStatus,
  prepareEquipmentUpload, removeEquipmentPhoto, submitEquipment, updateEquipment,
} from "@/server/services/equipment-listings";
import type { AttachInput, MediaMove, SellerMove } from "@/server/services/listing-rules";
import { enforce } from "@/server/services/rate-limit";

export type EquipmentResult = ActionResult;

/** For actions whose only result is a changed item. */
const change = (name: string, fn: (actor: Actor) => Promise<ListingChange>, message?: string): Promise<EquipmentResult> =>
  runAction(name, async () => {
    refreshListing(await fn(await requireActor("listing:manage")));
    return message ? { message } : {};
  });

export async function createEquipmentAction(input: EquipmentInput): Promise<EquipmentResult> {
  return runAction("create-equipment", async () => {
    const { id } = await createEquipment(await requireActor("listing:manage"), input);
    return redirect(`/dashboard/equipment/${id}/edit?created=1`);
  });
}

export async function updateEquipmentAction(equipmentId: string, input: EquipmentInput): Promise<EquipmentResult> {
  return change("update-equipment", (actor) => updateEquipment(actor, equipmentId, input), "Changes saved.");
}

export async function submitEquipmentAction(equipmentId: string): Promise<EquipmentResult> {
  return runAction("submit-equipment", async () => {
    const { live, change } = await submitEquipment(await requireActor("listing:manage"), equipmentId);
    refreshListing(change);
    return { message: live ? "Your item is live." : "Submitted. Our team reviews new items, usually within one working day." };
  });
}

export async function changeEquipmentStatusAction(equipmentId: string, move: SellerMove): Promise<EquipmentResult> {
  return change("change-equipment-status", (actor) => moveEquipmentStatus(actor, equipmentId, move));
}

export async function deleteEquipmentAction(equipmentId: string): Promise<EquipmentResult> {
  return runAction("delete-equipment", async () => {
    refreshListing(await deleteEquipment(await requireActor("listing:manage"), equipmentId));
    return redirect("/dashboard/equipment?deleted=1");
  });
}

// ── Photos ────────────────────────────────────────────────────────────────

export async function prepareEquipmentUploadAction(equipmentId: string, file: { mime: string; size: number }): Promise<{ ok: true; target: UploadTarget } | ActionFailure> {
  return runAction("prepare-equipment-upload", async () => {
    const actor = await requireActor("listing:manage");
    await enforce("upload:user", actor.id, "You've uploaded a lot of files in a short time. Please wait a few minutes.");
    return { target: await prepareEquipmentUpload(actor, equipmentId, file) };
  });
}

export async function attachEquipmentMediaAction(equipmentId: string, input: AttachInput): Promise<EquipmentResult> {
  return change("attach-equipment-media", (actor) => attachEquipmentPhoto(actor, equipmentId, input));
}

export async function updateEquipmentMediaAltAction(mediaId: string, alt: string): Promise<EquipmentResult> {
  return change("describe-equipment-media", (actor) => describeEquipmentPhoto(actor, mediaId, alt));
}

export async function moveEquipmentMediaAction(mediaId: string, move: MediaMove): Promise<EquipmentResult> {
  return change("move-equipment-media", (actor) => moveEquipmentPhoto(actor, mediaId, move));
}

export async function removeEquipmentMediaAction(mediaId: string): Promise<EquipmentResult> {
  return change("remove-equipment-media", (actor) => removeEquipmentPhoto(actor, mediaId));
}
