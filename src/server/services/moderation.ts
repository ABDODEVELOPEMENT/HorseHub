import "server-only";
import type { ListingDecision, ListingStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/seo";
import { reviewReasonSchema } from "@/lib/validation/admin";
import type { Actor } from "../authz";
import type { ListingChange } from "../cache";
import { conflict, notFound } from "../errors";
import { parse, parseId } from "../validate";
import { auditIn } from "./audit";
import { emailAvailable, queueEmail } from "./mailer";
import { announce, createNotification } from "./notifications";

export type ListingKind = "horse" | "equipment";

const KIND = {
  horse: { label: "Listing", aNoun: "A listing", publicPath: (slug: string) => `/horses/${slug}`, editPath: (id: string) => `/dashboard/listings/${id}/edit` },
  equipment: { label: "Item", aNoun: "An item", publicPath: (slug: string) => `/equipment/${slug}`, editPath: (id: string) => `/dashboard/equipment/${id}/edit` },
} as const;

type Listing = { title: string; slug: string; publishedAt: Date | null; photos: number; seller: { id: string; email: string; name: string | null } };

async function findListing(kind: ListingKind, id: string): Promise<Listing | null> {
  const seller = { select: { id: true, email: true, name: true } };
  if (kind === "horse") {
    const h = await db.horse.findUnique({ where: { id }, select: { name: true, slug: true, publishedAt: true, seller, _count: { select: { media: { where: { type: "IMAGE" } } } } } });
    return h && { title: h.name, slug: h.slug, publishedAt: h.publishedAt, photos: h._count.media, seller: h.seller };
  }
  const e = await db.equipment.findUnique({ where: { id }, select: { title: true, slug: true, publishedAt: true, seller, _count: { select: { media: true } } } });
  return e && { title: e.title, slug: e.slug, publishedAt: e.publishedAt, photos: e._count.media, seller: e.seller };
}

/**
 * Moves a listing only if it still has the status the reviewer saw, so two
 * reviewers acting at once can't overwrite each other.
 */
async function move(tx: Prisma.TransactionClient, opts: { kind: ListingKind; id: string; staffId: string; from: ListingStatus; decision: ListingDecision; reason: string | null; data: { status: ListingStatus; rejectionReason: string | null; publishedAt?: Date } }) {
  const where = { id: opts.id, status: opts.from };
  const moved = opts.kind === "horse" ? await tx.horse.updateMany({ where, data: opts.data }) : await tx.equipment.updateMany({ where, data: opts.data });
  if (moved.count === 0) throw conflict("This listing changed in the meantime. Reload the page to see its current state.");
  const target = opts.kind === "horse" ? { horseId: opts.id } : { equipmentId: opts.id };
  await tx.listingReview.create({ data: { ...target, reviewerId: opts.staffId, decision: opts.decision, reason: opts.reason } });
}

const emailNote = () => (emailAvailable() ? "" : " The seller sees this in their notifications; email is not set up.");
const greeting = (name: string | null) => `Hello${name ? ` ${name}` : ""},`;

type Outcome = { message: string; change: ListingChange };

export async function approveListing(staff: Actor, kind: ListingKind, rawId: unknown): Promise<Outcome> {
  const k = KIND[kind];
  const id = parseId(rawId, notFound(`${k.label} not found.`));
  const listing = await findListing(kind, id);
  if (!listing) throw notFound(`${k.label} not found.`);
  if (listing.photos === 0) throw conflict(`${k.aNoun} needs at least one photo before it can go live.`);

  const notification = await db.$transaction(async (tx) => {
    await move(tx, { kind, id, staffId: staff.id, from: "PENDING_REVIEW", decision: "APPROVED", reason: null, data: { status: "ACTIVE", rejectionReason: null, publishedAt: listing.publishedAt ?? new Date() } });
    await auditIn(tx, { action: "listing.approved", actorId: staff.id, target: { type: kind, id } });
    await queueEmail({
      to: listing.seller.email,
      subject: `${listing.title} is now live on HorseHub`,
      text: `${greeting(listing.seller.name)}\n\nYour listing for ${listing.title} has been approved and is now visible to buyers:\n${absoluteUrl(k.publicPath(listing.slug))}\n\nYou can edit it or mark it as sold from your dashboard:\n${absoluteUrl(k.editPath(id))}\n\nThe HorseHub team`,
    }, tx);
    return createNotification(tx, { userId: listing.seller.id, type: "LISTING_APPROVED", title: `${listing.title} is live`, body: "Your listing was approved and buyers can now see it.", href: k.publicPath(listing.slug) });
  });
  await announce(notification);
  return { message: `Approved. ${listing.title} is live.${emailNote()}`, change: { kind, slug: listing.slug, statuses: ["ACTIVE"] } };
}

/** Sends a waiting listing back with a note, or takes a live one offline. */
export async function sendBackListing(staff: Actor, kind: ListingKind, rawId: unknown, rawReason: unknown, decision: "CHANGES_REQUESTED" | "UNPUBLISHED"): Promise<Outcome> {
  const k = KIND[kind];
  const id = parseId(rawId, notFound(`${k.label} not found.`));
  const reason = parse(reviewReasonSchema, rawReason);
  const listing = await findListing(kind, id);
  if (!listing) throw notFound(`${k.label} not found.`);
  const unpublished = decision === "UNPUBLISHED";

  const notification = await db.$transaction(async (tx) => {
    await move(tx, { kind, id, staffId: staff.id, from: unpublished ? "ACTIVE" : "PENDING_REVIEW", decision, reason, data: { status: "REJECTED", rejectionReason: reason } });
    await auditIn(tx, { action: unpublished ? "listing.unpublished" : "listing.changes-requested", actorId: staff.id, target: { type: kind, id } });
    await queueEmail({
      to: listing.seller.email,
      subject: unpublished ? `${listing.title} has been taken offline` : `Changes needed before ${listing.title} goes live`,
      text: `${greeting(listing.seller.name)}\n\n${unpublished ? `Our team has taken your listing for ${listing.title} offline.` : `Thank you for listing ${listing.title}. Before it can go live, our team asks for a few changes.`}\n\nNote from the reviewer:\n${reason}\n\nYou can update the listing and submit it again here:\n${absoluteUrl(k.editPath(id))}\n\nThe HorseHub team`,
    }, tx);
    return createNotification(tx, {
      userId: listing.seller.id, type: unpublished ? "LISTING_UNPUBLISHED" : "LISTING_CHANGES_REQUESTED",
      title: unpublished ? `${listing.title} was taken offline` : `${listing.title} needs changes`, body: reason, href: k.editPath(id),
    });
  });
  await announce(notification);
  return {
    message: `${unpublished ? "Taken offline" : "Sent back to the seller"} with your note.${emailNote()}`,
    change: { kind, slug: listing.slug, statuses: unpublished ? ["ACTIVE"] : [] },
  };
}
