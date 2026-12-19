import "server-only";
import { db } from "@/lib/db";
import { toEurMinor } from "@/lib/currency";
import { createCheckoutSession } from "@/lib/integrations/stripe";
import { createUploadTarget, deleteStoredMedia, isAllowedMediaUrl, videoPosterUrl } from "@/lib/integrations/media-storage";
import { getOwnedHorse, listingSlotQuota, makeHorseSlug, mediaQuota } from "@/lib/listings";
import { checkFile, kindOf } from "@/lib/media";
import { hotspotsSchema, listingSchema, type ListingData } from "@/lib/validation/listing";
import type { Actor } from "../authz";
import type { ListingChange } from "../cache";
import { conflict, invalid, notFound, unavailable } from "../errors";
import { CHECK_FIELDS, parse, parseId } from "../validate";
import { auditIn } from "./audit";
import { altSchema, applySellerMove, assertPhotoCanGo, attachSchema, canSubmit, mediaMoveSchema, mediaProblem, orNull, reorder, sellerMoveSchema, submissionOutcome, unverifiedUpload, uploadRequestSchema } from "./listing-rules";

/** Everything a seller does with their own horse listings. Every function starts by loading the row through its owner. */
const MAX_DRAFTS = 20;
const gone = () => notFound("Listing not found.");
const changed = (slug: string, ...statuses: string[]): ListingChange => ({ kind: "horse", slug, statuses });

async function owned(actor: Actor, rawId: unknown) {
  const horse = await getOwnedHorse(parseId(rawId, gone()), actor.id);
  if (!horse) throw gone();
  return horse;
}

async function ownedMedia(actor: Actor, rawId: unknown) {
  const media = await db.horseMedia.findFirst({
    where: { id: parseId(rawId, gone()), horse: { sellerId: actor.id } },
    select: { id: true, type: true, url: true, publicId: true, horse: { select: { id: true, slug: true, status: true } } },
  });
  if (!media) throw gone();
  return media;
}

/** Checks the references (breed, country, disciplines, own stable) and maps the form to columns. */
async function toColumns(data: ListingData, actor: Actor) {
  const [breed, country, disciplines, stable] = await Promise.all([
    db.breed.findUnique({ where: { id: data.breedId }, select: { id: true, name: true } }),
    db.country.findUnique({ where: { id: data.countryId }, select: { id: true } }),
    db.discipline.findMany({ where: { id: { in: data.disciplineIds } }, select: { id: true } }),
    data.stableId ? db.stable.findFirst({ where: { id: data.stableId, ownerId: actor.id }, select: { id: true } }) : null,
  ]);
  if (!breed) throw invalid(CHECK_FIELDS.message, { breedId: "Choose a breed from the list" });
  if (!country) throw invalid(CHECK_FIELDS.message, { countryId: "Choose a country from the list" });
  if (data.stableId && !stable) throw invalid(CHECK_FIELDS.message, { stableId: "Choose one of your stables" });

  const priceAmount = data.priceOnRequest ? null : Number(data.price) * 100;
  return {
    breedName: breed.name,
    disciplineIds: disciplines.map((d) => ({ id: d.id })),
    columns: {
      name: data.name,
      headline: orNull(data.headline),
      description: data.description,
      breedId: breed.id,
      countryId: country.id,
      city: orNull(data.city),
      stableId: stable?.id ?? null,
      gender: data.gender,
      birthDate: new Date(`${data.birthDate}T00:00:00Z`),
      heightCm: Number(data.heightCm),
      color: orNull(data.color),
      trainingLevel: data.trainingLevel,
      priceOnRequest: data.priceOnRequest,
      priceAmount,
      currency: data.currency,
      priceEur: priceAmount === null ? null : toEurMinor(priceAmount, data.currency),
      sire: orNull(data.sire),
      dam: orNull(data.dam),
      damSire: orNull(data.damSire),
      studbook: orNull(data.studbook),
      ueln: orNull(data.ueln),
      microchip: orNull(data.microchip),
      passportNumber: orNull(data.passportNumber),
    },
  };
}

// ── Create, edit, status ──────────────────────────────────────────────────

export async function createHorseListing(actor: Actor, input: unknown) {
  const data = parse(listingSchema, input, CHECK_FIELDS);
  const drafts = await db.horse.count({ where: { sellerId: actor.id, status: { in: ["DRAFT", "REJECTED"] } } });
  if (drafts >= MAX_DRAFTS) throw conflict(`You have ${MAX_DRAFTS} unfinished drafts. Finish or delete some before starting another.`);
  const mapped = await toColumns(data, actor);
  const slug = await makeHorseSlug({ name: data.name, breed: mapped.breedName, gender: data.gender });
  return db.horse.create({ data: { ...mapped.columns, slug, sellerId: actor.id, status: "DRAFT", disciplines: { connect: mapped.disciplineIds } }, select: { id: true } });
}

export async function updateHorseListing(actor: Actor, id: unknown, input: unknown): Promise<ListingChange> {
  const horse = await owned(actor, id);
  if (horse.status === "ARCHIVED") throw conflict("Restore this listing before editing it.");
  const data = parse(listingSchema, input, CHECK_FIELDS);
  const mapped = await toColumns(data, actor);
  // The public address is fixed once a listing has been published, so shared links keep working.
  const slug = horse.publishedAt ? horse.slug : await makeHorseSlug({ name: data.name, breed: mapped.breedName, gender: data.gender }, horse.id);
  await db.horse.update({ where: { id: horse.id }, data: { ...mapped.columns, slug, disciplines: { set: mapped.disciplineIds } } });
  return changed(slug, horse.status);
}

export async function submitHorseListing(actor: Actor, id: unknown) {
  const horse = await owned(actor, id);
  if (!canSubmit(horse.status)) throw conflict("This listing has already been submitted.");
  if ((await db.horseMedia.count({ where: { horseId: horse.id, type: "IMAGE" } })) === 0) throw conflict("Add at least one photo before submitting.");
  const slots = await listingSlotQuota(actor.id, horse.id);
  if (!slots.available) {
    throw conflict(`The ${slots.plan.name} plan includes ${slots.limit} active ${slots.limit === 1 ? "listing" : "listings"}. Mark a horse as sold or archive one, or upgrade your plan.`);
  }
  const data = submissionOutcome(actor.verificationStatus === "VERIFIED", horse.publishedAt);
  await db.$transaction(async (tx) => {
    await tx.horse.update({ where: { id: horse.id }, data });
    await auditIn(tx, { action: "listing.submitted", actorId: actor.id, target: { type: "horse", id: horse.id }, metadata: { status: data.status } });
  });
  return { live: data.status === "ACTIVE", change: changed(horse.slug, data.status) };
}

export async function moveHorseListing(actor: Actor, id: unknown, rawMove: unknown): Promise<ListingChange> {
  const move = parse(sellerMoveSchema, rawMove);
  const horse = await owned(actor, id);
  const to = applySellerMove(horse.status, move, "listing");
  await db.horse.update({
    where: { id: horse.id },
    data: { status: to, ...(to === "SOLD" ? { soldAt: new Date() } : {}), ...(to === "DRAFT" ? {} : { featuredUntil: null }) },
  });
  return changed(horse.slug, horse.status, to);
}

export async function deleteHorseListing(actor: Actor, id: unknown): Promise<ListingChange> {
  const horse = await owned(actor, id);
  const media = await db.horseMedia.findMany({ where: { horseId: horse.id }, select: { url: true, publicId: true, type: true } });
  await db.$transaction(async (tx) => {
    await tx.horse.delete({ where: { id: horse.id } }); // cascades media rows, highlights, documents and statistics
    await auditIn(tx, { action: "listing.deleted", actorId: actor.id, target: { type: "horse", id: horse.id }, metadata: { status: horse.status } });
  });
  await Promise.all(media.map(deleteStoredMedia));
  return changed(horse.slug, horse.status);
}

// ── Media ─────────────────────────────────────────────────────────────────

export async function prepareHorseUpload(actor: Actor, id: unknown, rawFile: unknown) {
  const horse = await owned(actor, id);
  const file = parse(uploadRequestSchema, rawFile);
  const problem = checkFile(file.mime, file.size);
  if (problem) throw invalid(problem);
  const kind = kindOf(file.mime)!;
  const quota = await mediaQuota(horse.id, actor.id, kind);
  if (quota.remaining <= 0) throw conflict(quota.message);
  const target = createUploadTarget(horse.id, kind);
  if (!target) throw unavailable("Photo and video uploads aren't available yet: media storage has not been connected.");
  return target;
}

export async function attachHorseMedia(actor: Actor, id: unknown, input: unknown): Promise<ListingChange> {
  const horse = await owned(actor, id);
  const parsed = attachSchema.safeParse(input);
  const kind = parsed.success ? kindOf(parsed.data.mime) : null;
  if (!parsed.success || !kind || !isAllowedMediaUrl(parsed.data.url, parsed.data.publicId, horse.id)) throw unverifiedUpload();
  const { url, publicId, width, height, durationSec } = parsed.data;

  const quota = await mediaQuota(horse.id, actor.id, kind);
  const problem = mediaProblem(kind, parsed.data) ?? (quota.remaining <= 0 ? quota.message : null);
  if (problem) {
    await deleteStoredMedia({ url, publicId, type: kind });
    throw invalid(problem);
  }
  const last = await db.horseMedia.findFirst({ where: { horseId: horse.id, type: kind }, orderBy: { position: "desc" }, select: { position: true } });
  await db.horseMedia.create({
    data: {
      horseId: horse.id, type: kind, url, publicId, width, height,
      durationSec: durationSec === null ? null : Math.round(durationSec),
      posterUrl: kind === "VIDEO" ? videoPosterUrl(url, publicId) : null,
      alt: `${horse.name} — ${kind === "IMAGE" ? "photo" : "video"} ${quota.used + 1}`,
      position: (last?.position ?? -1) + 1,
    },
  });
  return changed(horse.slug, horse.status);
}

export async function describeHorseMedia(actor: Actor, mediaId: unknown, alt: unknown): Promise<ListingChange> {
  const media = await ownedMedia(actor, mediaId);
  await db.horseMedia.update({ where: { id: media.id }, data: { alt: parse(altSchema, alt) } });
  return changed(media.horse.slug, media.horse.status);
}

export async function moveHorseMedia(actor: Actor, mediaId: unknown, rawMove: unknown): Promise<ListingChange> {
  const move = parse(mediaMoveSchema, rawMove);
  const media = await ownedMedia(actor, mediaId);
  const siblings = await db.horseMedia.findMany({ where: { horseId: media.horse.id, type: media.type }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const ids = reorder(siblings.map((s) => s.id), media.id, move);
  await db.$transaction(ids.map((id, position) => db.horseMedia.update({ where: { id }, data: { position } })));
  return changed(media.horse.slug, media.horse.status);
}

export async function removeHorseMedia(actor: Actor, mediaId: unknown): Promise<ListingChange> {
  const media = await ownedMedia(actor, mediaId);
  if (media.type === "IMAGE") assertPhotoCanGo(media.horse.status, await db.horseMedia.count({ where: { horseId: media.horse.id, type: "IMAGE" } }), "listing");
  await db.horseMedia.delete({ where: { id: media.id } });
  await deleteStoredMedia(media);
  return changed(media.horse.slug, media.horse.status);
}

/** Interactive points on the main photo. Replaces the whole set. */
export async function saveHotspots(actor: Actor, id: unknown, input: unknown) {
  const horse = await owned(actor, id);
  const hotspots = parse(hotspotsSchema, input);
  const round = (n: number) => Math.round(n * 10) / 10;
  await db.$transaction([
    db.horseHotspot.deleteMany({ where: { horseId: horse.id } }),
    db.horseHotspot.createMany({ data: hotspots.map((h, position) => ({ horseId: horse.id, position, x: round(h.x), y: round(h.y), label: h.label, detail: h.detail })) }),
  ]);
  return { count: hotspots.length, change: changed(horse.slug, horse.status) };
}

// ── Featured listing (Stripe) ─────────────────────────────────────────────

/** Starts a Stripe Checkout session. Null when the listing can't be featured. Nothing is marked as paid here. */
export async function startFeaturedCheckout(actor: Actor, id: unknown) {
  const horse = await owned(actor, id).catch(() => null);
  if (horse?.status !== "ACTIVE") return null;
  const { stripeCustomerId } = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { stripeCustomerId: true } });
  return { horseId: horse.id, result: await createCheckoutSession({ userId: actor.id, email: actor.email, stripeCustomerId, plan: "FEATURED", horseId: horse.id }) };
}
