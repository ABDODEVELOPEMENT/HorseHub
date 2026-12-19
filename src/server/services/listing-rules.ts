import { z } from "zod";
import { MEDIA_RULES } from "@/lib/media";
import { conflict, invalid } from "../errors";

/** Rules horses and equipment share. Pure functions: no database, no framework. */
export type ListingStatus = "DRAFT" | "PENDING_REVIEW" | "ACTIVE" | "SOLD" | "REJECTED" | "ARCHIVED";

const SELLER_MOVES = {
  sold: { from: ["ACTIVE"], to: "SOLD" },
  archive: { from: ["DRAFT", "PENDING_REVIEW", "ACTIVE", "REJECTED", "SOLD"], to: "ARCHIVED" },
  restore: { from: ["ARCHIVED"], to: "DRAFT" },
} as const satisfies Record<string, { from: readonly ListingStatus[]; to: ListingStatus }>;

export type SellerMove = keyof typeof SELLER_MOVES;
export const sellerMoveSchema = z.enum(["sold", "archive", "restore"], { error: "Unknown action." });

/** The status a seller's action leads to, or an error when it isn't possible from here. */
export function applySellerMove(current: ListingStatus, move: SellerMove, noun: "listing" | "item"): (typeof SELLER_MOVES)[SellerMove]["to"] {
  const rule = SELLER_MOVES[move];
  if (!(rule.from as readonly ListingStatus[]).includes(current)) throw conflict(`That change isn't possible for this ${noun}.`);
  return rule.to;
}

export const canSubmit = (status: ListingStatus) => status === "DRAFT" || status === "REJECTED";

/** Verified sellers publish straight away; everyone else goes through moderation. */
export function submissionOutcome(verified: boolean, publishedAt: Date | null, now = new Date()) {
  return verified
    ? ({ status: "ACTIVE", publishedAt: publishedAt ?? now, rejectionReason: null } as const)
    : ({ status: "PENDING_REVIEW", rejectionReason: null } as const);
}

export const mediaMoveSchema = z.enum(["earlier", "later", "cover"], { error: "Unknown action." });
export type MediaMove = z.infer<typeof mediaMoveSchema>;

/** New order of `ids` after moving one of them. */
export function reorder(ids: readonly string[], id: string, move: MediaMove): string[] {
  const from = ids.indexOf(id);
  if (from < 0) return [...ids];
  const to = move === "cover" ? 0 : move === "earlier" ? Math.max(0, from - 1) : Math.min(ids.length - 1, from + 1);
  const next = [...ids];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** A listing that staff or buyers have seen must keep a photo. */
export function assertPhotoCanGo(status: ListingStatus, photoCount: number, noun: "listing" | "item") {
  if (status === "DRAFT" || status === "ARCHIVED" || photoCount > 1) return;
  throw conflict(`A submitted ${noun} needs at least one photo. Upload another photo first.`);
}

export const altSchema = z.string({ error: "Describe the photo in a few words." }).transform((v) => v.trim().slice(0, 160)).refine((v) => v.length >= 3, "Describe the photo in a few words.");

export const uploadRequestSchema = z.object({ mime: z.string().max(100), size: z.number().int().min(1, "This file is empty.") });

export const attachSchema = z.object({
  url: z.string().min(1).max(500),
  publicId: z.string().max(300).nullable(),
  mime: z.string().max(100),
  width: z.number().int().min(1).max(20000),
  height: z.number().int().min(1).max(20000),
  durationSec: z.number().min(0).max(MEDIA_RULES.VIDEO.maxDurationSec + 1).nullable(),
});
export type AttachInput = z.input<typeof attachSchema>;

export const unverifiedUpload = () => invalid("This upload could not be verified. Please try again.");

/** Problem with an uploaded file's measurements, or null. */
export function mediaProblem(kind: "IMAGE" | "VIDEO", m: { width: number; height: number; durationSec: number | null }): string | null {
  if (kind === "IMAGE" && Math.max(m.width, m.height) < MEDIA_RULES.IMAGE.minEdgePx) return `Photos need to be at least ${MEDIA_RULES.IMAGE.minEdgePx} px on the long edge.`;
  if (kind === "VIDEO" && m.durationSec !== null && m.durationSec > MEDIA_RULES.VIDEO.maxDurationSec) return "Videos can be up to 10 minutes long.";
  return null;
}

export const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
