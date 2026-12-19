import "server-only";
import { updateTag } from "next/cache";
import { EQUIPMENT_TAG, equipmentTag } from "@/lib/data/equipment";
import { HORSES_TAG, horseTag } from "@/lib/data/horses";
import { SELLERS_TAG } from "@/lib/data/sellers";
import { PUBLIC_STATUSES } from "@/lib/listings";

/**
 * Refreshes cached public pages after a change. Services return what changed;
 * server actions call these, so services don't depend on Next.js.
 */
export type ListingChange = { kind: "horse" | "equipment"; slug: string; statuses: readonly string[] };

/** Does nothing when the listing neither is nor was visible to the public. */
export function refreshListing({ kind, slug, statuses }: ListingChange) {
  if (!statuses.some((s) => (PUBLIC_STATUSES as readonly string[]).includes(s))) return;
  updateTag(kind === "horse" ? HORSES_TAG : EQUIPMENT_TAG);
  updateTag(kind === "horse" ? horseTag(slug) : equipmentTag(slug));
}

/** Seller names and badges appear on listing cards as well as on seller pages. */
export function refreshSellers() {
  updateTag(HORSES_TAG);
  updateTag(EQUIPMENT_TAG);
  updateTag(SELLERS_TAG);
}
