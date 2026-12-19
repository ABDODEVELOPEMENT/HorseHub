"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { UploadTarget } from "@/lib/integrations/media-storage";
import type { HotspotInput, ListingInput } from "@/lib/validation/listing";
import { runAction, type ActionFailure, type ActionResult } from "@/server/action";
import { currentActor, requireActor } from "@/server/actor";
import type { Actor } from "@/server/authz";
import { refreshListing, refreshSellers, type ListingChange } from "@/server/cache";
import { becomeSeller } from "@/server/services/accounts";
import {
  attachHorseMedia, createHorseListing, deleteHorseListing, describeHorseMedia, moveHorseListing, moveHorseMedia,
  prepareHorseUpload, removeHorseMedia, saveHotspots, startFeaturedCheckout, submitHorseListing, updateHorseListing,
} from "@/server/services/horse-listings";
import type { AttachInput, MediaMove, SellerMove } from "@/server/services/listing-rules";
import { enforce } from "@/server/services/rate-limit";

export type ListingResult = ActionResult;

/** For actions whose only result is a changed listing. */
const change = (name: string, fn: (actor: Actor) => Promise<ListingChange>, message?: string): Promise<ListingResult> =>
  runAction(name, async () => {
    refreshListing(await fn(await requireActor("listing:manage")));
    return message ? { message } : {};
  });

export async function becomeSellerAction(): Promise<ListingResult> {
  return runAction("become-seller", async () => {
    await becomeSeller(await requireActor("account:manage"));
    refreshSellers();
    revalidatePath("/dashboard", "layout");
    return {};
  });
}

export async function createListingAction(input: ListingInput): Promise<ListingResult> {
  return runAction("create-listing", async () => {
    const { id } = await createHorseListing(await requireActor("listing:manage"), input);
    return redirect(`/dashboard/listings/${id}/edit?created=1`);
  });
}

export async function updateListingAction(horseId: string, input: ListingInput): Promise<ListingResult> {
  return change("update-listing", (actor) => updateHorseListing(actor, horseId, input), "Changes saved.");
}

export async function submitListingAction(horseId: string): Promise<ListingResult> {
  return runAction("submit-listing", async () => {
    const { live, change } = await submitHorseListing(await requireActor("listing:manage"), horseId);
    refreshListing(change);
    return { message: live ? "Your listing is live." : "Submitted. Our team reviews new listings, usually within one working day." };
  });
}

export async function changeListingStatusAction(horseId: string, move: SellerMove): Promise<ListingResult> {
  return change("change-listing-status", (actor) => moveHorseListing(actor, horseId, move));
}

export async function deleteListingAction(horseId: string): Promise<ListingResult> {
  return runAction("delete-listing", async () => {
    refreshListing(await deleteHorseListing(await requireActor("listing:manage"), horseId));
    return redirect("/dashboard/listings?deleted=1");
  });
}

// ── Media ─────────────────────────────────────────────────────────────────

export async function prepareUploadAction(horseId: string, file: { mime: string; size: number }): Promise<{ ok: true; target: UploadTarget } | ActionFailure> {
  return runAction("prepare-upload", async () => {
    const actor = await requireActor("listing:manage");
    await enforce("upload:user", actor.id, "You've uploaded a lot of files in a short time. Please wait a few minutes.");
    return { target: await prepareHorseUpload(actor, horseId, file) };
  });
}

export async function attachMediaAction(horseId: string, input: AttachInput): Promise<ListingResult> {
  return change("attach-media", (actor) => attachHorseMedia(actor, horseId, input));
}

export async function updateMediaAltAction(mediaId: string, alt: string): Promise<ListingResult> {
  return change("describe-media", (actor) => describeHorseMedia(actor, mediaId, alt));
}

export async function moveMediaAction(mediaId: string, move: MediaMove): Promise<ListingResult> {
  return change("move-media", (actor) => moveHorseMedia(actor, mediaId, move));
}

export async function removeMediaAction(mediaId: string): Promise<ListingResult> {
  return change("remove-media", (actor) => removeHorseMedia(actor, mediaId));
}

export async function saveHotspotsAction(horseId: string, hotspots: HotspotInput[]): Promise<ListingResult> {
  return runAction("save-hotspots", async () => {
    const { count, change } = await saveHotspots(await requireActor("listing:manage"), horseId, hotspots);
    refreshListing(change);
    return { message: count ? "Highlights saved." : "Highlights removed." };
  });
}

// ── Featured listing (Stripe) ─────────────────────────────────────────────

/** Starts a Stripe Checkout session. Nothing is marked as paid here; only the verified webhook does that. */
export async function startFeaturedCheckoutAction(formData: FormData) {
  const outcome = await runAction("start-featured-checkout", async () => {
    const actor = await currentActor();
    if (!actor) redirect("/login?callbackUrl=%2Fdashboard%2Flistings");
    const checkout = await startFeaturedCheckout(actor, formData.get("horseId"));
    if (!checkout) redirect("/dashboard/listings");
    const { horseId, result } = checkout;
    if (!result.ok) redirect(`/dashboard/listings/${horseId}/edit?checkout=${result.reason === "not_configured" ? "unavailable" : "error"}`);
    return { url: result.url };
  });
  redirect(outcome.ok ? outcome.url : "/dashboard/listings");
}
