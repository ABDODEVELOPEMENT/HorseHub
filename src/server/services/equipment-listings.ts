import "server-only";
import { db } from "@/lib/db";
import { toEurMinor } from "@/lib/currency";
import { equipmentPhotoQuota, equipmentSlotQuota, getOwnedEquipment, makeEquipmentSlug } from "@/lib/equipment";
import { createUploadTarget, deleteStoredMedia, isAllowedMediaUrl } from "@/lib/integrations/media-storage";
import { checkFile, kindOf } from "@/lib/media";
import { equipmentSchema, type EquipmentData } from "@/lib/validation/equipment";
import type { Actor } from "../authz";
import type { ListingChange } from "../cache";
import { conflict, invalid, notFound, unavailable } from "../errors";
import { CHECK_FIELDS, parse, parseId } from "../validate";
import { auditIn } from "./audit";
import { altSchema, applySellerMove, assertPhotoCanGo, attachSchema, canSubmit, mediaMoveSchema, mediaProblem, orNull, reorder, sellerMoveSchema, submissionOutcome, unverifiedUpload, uploadRequestSchema } from "./listing-rules";

/** Everything a seller does with their own equipment items. Every function starts by loading the row through its owner. */
const MAX_DRAFTS = 30;
const gone = () => notFound("Item not found.");
const changed = (slug: string, ...statuses: string[]): ListingChange => ({ kind: "equipment", slug, statuses });

async function owned(actor: Actor, rawId: unknown) {
  const item = await getOwnedEquipment(parseId(rawId, gone()), actor.id);
  if (!item) throw gone();
  return item;
}

async function ownedMedia(actor: Actor, rawId: unknown) {
  const media = await db.equipmentMedia.findFirst({
    where: { id: parseId(rawId, gone()), equipment: { sellerId: actor.id } },
    select: { id: true, url: true, publicId: true, equipment: { select: { id: true, slug: true, status: true } } },
  });
  if (!media) throw gone();
  return media;
}

async function toColumns(data: EquipmentData) {
  const [country, disciplines] = await Promise.all([
    db.country.findUnique({ where: { id: data.countryId }, select: { id: true } }),
    db.discipline.findMany({ where: { id: { in: data.disciplineIds } }, select: { id: true } }),
  ]);
  if (!country) throw invalid(CHECK_FIELDS.message, { countryId: "Choose a country from the list" });
  const priceAmount = Number(data.price) * 100;
  return {
    disciplineIds: disciplines.map((d) => ({ id: d.id })),
    columns: {
      title: data.title,
      description: data.description,
      category: data.category,
      condition: data.condition,
      brand: orNull(data.brand),
      size: orNull(data.size),
      countryId: country.id,
      city: orNull(data.city),
      priceAmount,
      currency: data.currency,
      priceEur: toEurMinor(priceAmount, data.currency),
    },
  };
}

// ── Create, edit, status ──────────────────────────────────────────────────

export async function createEquipment(actor: Actor, input: unknown) {
  const data = parse(equipmentSchema, input, CHECK_FIELDS);
  const drafts = await db.equipment.count({ where: { sellerId: actor.id, status: { in: ["DRAFT", "REJECTED"] } } });
  if (drafts >= MAX_DRAFTS) throw conflict(`You have ${MAX_DRAFTS} unfinished drafts. Finish or delete some before starting another.`);
  const mapped = await toColumns(data);
  return db.equipment.create({
    data: { ...mapped.columns, slug: await makeEquipmentSlug(data.title), sellerId: actor.id, status: "DRAFT", disciplines: { connect: mapped.disciplineIds } },
    select: { id: true },
  });
}

export async function updateEquipment(actor: Actor, id: unknown, input: unknown): Promise<ListingChange> {
  const item = await owned(actor, id);
  if (item.status === "ARCHIVED") throw conflict("Restore this item before editing it.");
  const data = parse(equipmentSchema, input, CHECK_FIELDS);
  const mapped = await toColumns(data);
  // The public address is fixed once the item has been published, so shared links keep working.
  const slug = item.publishedAt ? item.slug : await makeEquipmentSlug(data.title, item.id);
  await db.equipment.update({ where: { id: item.id }, data: { ...mapped.columns, slug, disciplines: { set: mapped.disciplineIds } } });
  return changed(slug, item.status);
}

export async function submitEquipment(actor: Actor, id: unknown) {
  const item = await owned(actor, id);
  if (!canSubmit(item.status)) throw conflict("This item has already been submitted.");
  if ((await db.equipmentMedia.count({ where: { equipmentId: item.id } })) === 0) throw conflict("Add at least one photo before submitting.");
  const slots = await equipmentSlotQuota(actor.id, item.id);
  if (!slots.available) throw conflict(`The ${slots.plan.name} plan includes ${slots.limit} equipment items at a time. Mark one as sold or archive it, or upgrade your plan.`);
  const data = submissionOutcome(actor.verificationStatus === "VERIFIED", item.publishedAt);
  await db.$transaction(async (tx) => {
    await tx.equipment.update({ where: { id: item.id }, data });
    await auditIn(tx, { action: "listing.submitted", actorId: actor.id, target: { type: "equipment", id: item.id }, metadata: { status: data.status } });
  });
  return { live: data.status === "ACTIVE", change: changed(item.slug, data.status) };
}

export async function moveEquipmentStatus(actor: Actor, id: unknown, rawMove: unknown): Promise<ListingChange> {
  const move = parse(sellerMoveSchema, rawMove);
  const item = await owned(actor, id);
  const to = applySellerMove(item.status, move, "item");
  await db.equipment.update({ where: { id: item.id }, data: { status: to, ...(to === "SOLD" ? { soldAt: new Date() } : {}) } });
  return changed(item.slug, item.status, to);
}

export async function deleteEquipment(actor: Actor, id: unknown): Promise<ListingChange> {
  const item = await owned(actor, id);
  const media = await db.equipmentMedia.findMany({ where: { equipmentId: item.id }, select: { url: true, publicId: true } });
  await db.$transaction(async (tx) => {
    await tx.equipment.delete({ where: { id: item.id } }); // cascades photos and review history
    await auditIn(tx, { action: "listing.deleted", actorId: actor.id, target: { type: "equipment", id: item.id }, metadata: { status: item.status } });
  });
  await Promise.all(media.map((m) => deleteStoredMedia({ ...m, type: "IMAGE" })));
  return changed(item.slug, item.status);
}

// ── Photos ────────────────────────────────────────────────────────────────

export async function prepareEquipmentUpload(actor: Actor, id: unknown, rawFile: unknown) {
  const item = await owned(actor, id);
  const file = parse(uploadRequestSchema, rawFile);
  const problem = checkFile(file.mime, file.size);
  if (problem) throw invalid(problem);
  if (kindOf(file.mime) !== "IMAGE") throw invalid("Equipment listings take photos only (JPEG, PNG, WebP or AVIF).");
  const quota = await equipmentPhotoQuota(item.id, actor.id);
  if (quota.remaining <= 0) throw conflict(quota.message);
  const target = createUploadTarget(item.id, "IMAGE", "equipment");
  if (!target) throw unavailable("Photo uploads aren't available yet: media storage has not been connected.");
  return target;
}

export async function attachEquipmentPhoto(actor: Actor, id: unknown, input: unknown): Promise<ListingChange> {
  const item = await owned(actor, id);
  const parsed = attachSchema.safeParse(input);
  if (!parsed.success || kindOf(parsed.data.mime) !== "IMAGE" || !isAllowedMediaUrl(parsed.data.url, parsed.data.publicId, item.id, "equipment")) throw unverifiedUpload();
  const { url, publicId, width, height } = parsed.data;

  const quota = await equipmentPhotoQuota(item.id, actor.id);
  const problem = mediaProblem("IMAGE", parsed.data) ?? (quota.remaining <= 0 ? quota.message : null);
  if (problem) {
    await deleteStoredMedia({ url, publicId, type: "IMAGE" });
    throw invalid(problem);
  }
  const last = await db.equipmentMedia.findFirst({ where: { equipmentId: item.id }, orderBy: { position: "desc" }, select: { position: true } });
  await db.equipmentMedia.create({ data: { equipmentId: item.id, url, publicId, width, height, alt: `${item.title} — photo ${quota.used + 1}`, position: (last?.position ?? -1) + 1 } });
  return changed(item.slug, item.status);
}

export async function describeEquipmentPhoto(actor: Actor, mediaId: unknown, alt: unknown): Promise<ListingChange> {
  const media = await ownedMedia(actor, mediaId);
  await db.equipmentMedia.update({ where: { id: media.id }, data: { alt: parse(altSchema, alt) } });
  return changed(media.equipment.slug, media.equipment.status);
}

export async function moveEquipmentPhoto(actor: Actor, mediaId: unknown, rawMove: unknown): Promise<ListingChange> {
  const move = parse(mediaMoveSchema, rawMove);
  const media = await ownedMedia(actor, mediaId);
  const siblings = await db.equipmentMedia.findMany({ where: { equipmentId: media.equipment.id }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true } });
  const ids = reorder(siblings.map((s) => s.id), media.id, move);
  await db.$transaction(ids.map((id, position) => db.equipmentMedia.update({ where: { id }, data: { position } })));
  return changed(media.equipment.slug, media.equipment.status);
}

export async function removeEquipmentPhoto(actor: Actor, mediaId: unknown): Promise<ListingChange> {
  const media = await ownedMedia(actor, mediaId);
  assertPhotoCanGo(media.equipment.status, await db.equipmentMedia.count({ where: { equipmentId: media.equipment.id } }), "item");
  await db.equipmentMedia.delete({ where: { id: media.id } });
  await deleteStoredMedia({ url: media.url, publicId: media.publicId, type: "IMAGE" });
  return changed(media.equipment.slug, media.equipment.status);
}
