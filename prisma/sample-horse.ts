import type { Prisma, PrismaClient } from "@prisma/client";
import { toEurMinor } from "../src/lib/currency";
import { BREEDS, IMG, PHOTO_SIZES, photoCredit, type HorseSeed } from "./seed-data";

export const DAY = 24 * 60 * 60 * 1000;

const VERIFICATION_SUMMARY = {
  IDENTITY: "Passport details and UELN cross-checked by HorseHub",
  PEDIGREE: "Pedigree matched against the registering studbook",
  VETERINARY: "Veterinary report confirmed with the examining practice",
  OWNERSHIP: "Proof of ownership reviewed by HorseHub",
} as const;

export type SampleIds = {
  sellerId: string; stableId: string | null; breedId: string; countryId: string; disciplineIds: string[];
};

/** Gallery rows for a sample listing, in display order. */
export function sampleMedia(h: HorseSeed): Prisma.HorseMediaCreateWithoutHorseInput[] {
  const breed = BREEDS.find((b) => b.slug === h.breed)!.name;
  return h.images.map((name, position) => ({
    type: "IMAGE",
    url: IMG(name),
    width: PHOTO_SIZES[name][0],
    height: PHOTO_SIZES[name][1],
    alt: `${h.name}, ${h.color.toLowerCase()} ${breed} ${h.gender.toLowerCase()} — photo ${position + 1}`,
    credit: photoCredit(name).credit,
    creditUrl: photoCredit(name).url,
    position,
  }));
}

/** The descriptive fields of a sample listing (everything a re-sync may overwrite). */
export function sampleDetails(h: HorseSeed, ids: SampleIds) {
  return {
    slug: h.slug, name: h.name, headline: h.headline, description: h.description,
    sellerId: ids.sellerId, stableId: ids.stableId, breedId: ids.breedId, countryId: ids.countryId, city: h.city,
    gender: h.gender, birthDate: new Date(`${h.birth}T00:00:00Z`), heightCm: h.heightCm, color: h.color,
    trainingLevel: h.level,
    priceAmount: h.price, currency: h.currency, priceOnRequest: h.price == null,
    priceEur: h.price == null ? null : toEurMinor(h.price, h.currency),
    sire: h.sire ?? null, dam: h.dam ?? null, damSire: h.damSire ?? null, studbook: h.studbook ?? null, ueln: h.ueln ?? null,
  } satisfies Prisma.HorseUncheckedUpdateInput;
}

/** Creates one sample listing with its media, highlights, verifications and 14 days of analytics. */
export async function createSampleHorse(db: PrismaClient, h: HorseSeed, ids: SampleIds, adminId: string | null) {
  const status = h.status ?? "ACTIVE";
  const publishedAt = status === "PENDING_REVIEW" ? null : new Date(Date.now() - h.publishedDaysAgo * DAY);

  const horse = await db.horse.create({
    data: {
      ...sampleDetails(h, ids),
      status, publishedAt, viewCount: h.views,
      soldAt: status === "SOLD" ? new Date(Date.now() - 10 * DAY) : null,
      featuredUntil: h.featuredDays ? new Date(Date.now() + h.featuredDays * DAY) : null,
      createdAt: publishedAt ?? new Date(),
      disciplines: { connect: ids.disciplineIds.map((id) => ({ id })) },
      media: { create: sampleMedia(h) },
      hotspots: { create: h.hotspots.map((spot, position) => ({ ...spot, position })) },
    },
  });

  for (const field of h.verified ?? []) {
    await db.horseVerification.create({
      data: {
        horseId: horse.id, field, status: "VERIFIED", summary: VERIFICATION_SUMMARY[field],
        verifiedById: adminId,
        verifiedAt: new Date(Date.now() - (h.publishedDaysAgo + 1) * DAY),
      },
    });
  }

  if (status === "ACTIVE") {
    const days = Array.from({ length: 14 }, (_, i) => {
      const date = new Date(Date.now() - i * DAY);
      date.setUTCHours(0, 0, 0, 0);
      const base = Math.max(4, Math.round(h.views / 40));
      return { horseId: horse.id, date, views: base + ((i * 7) % 11), favorites: i % 4, inquiries: i % 6 === 0 ? 1 : 0 };
    });
    await db.horseDailyStat.createMany({ data: days });
  }
  return horse;
}
