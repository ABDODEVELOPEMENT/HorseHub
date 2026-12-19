/**
 * Fictional sample equipment listings. Each one is created only when its photo
 * exists in public/images/equipment/, so the catalogue grows as images are added.
 * Prices are in minor units (cents, pence…).
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import sharp from "sharp";
import { toEurMinor } from "../src/lib/currency";
import { ILLUSTRATION_CREDIT } from "../src/lib/photo-credits";
import { DAY } from "./sample-horse";

export const EQUIP_IMG = (name: string) => `/images/equipment/${name}.jpg`;

type Category = "SADDLES" | "BRIDLES" | "BOOTS_PADS" | "RUGS" | "RIDER_WEAR" | "GROOMING_STABLE" | "TRANSPORT" | "OTHER";
type Condition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";

export type EquipmentSeed = {
  slug: string; title: string; seller: string; category: Category; condition: Condition; brand?: string; size?: string;
  disciplines: string[]; price: number; currency: "EUR" | "GBP" | "USD" | "AED" | "CHF"; country: string; city: string;
  image: string; publishedDaysAgo: number; views: number; description: string;
};

export const EQUIPMENT: EquipmentSeed[] = [
  {
    slug: "monoflap-dressage-saddle-17-5", title: "Black monoflap dressage saddle, 17.5 in", seller: "lindenhof", category: "SADDLES", condition: "GOOD",
    size: "17.5 in seat, medium tree", disciplines: ["dressage"], price: 185_000, currency: "EUR", country: "DE", city: "Verden (Aller)",
    image: "dressage-saddle", publishedDaysAgo: 4, views: 312,
    description: "Deep-seated monoflap dressage saddle with long knee blocks, used for four seasons on one of our young horses. The leather is supple and has been cleaned and oiled regularly.\n\nLight wear on the seat and the inside of the flaps, no repairs. The tree has been checked by our saddler and is sound. Girth straps are original. Sold without girth or stirrups.",
  },
  {
    slug: "close-contact-jumping-saddle-17", title: "Brown close-contact jumping saddle, 17 in", seller: "ashcombe", category: "SADDLES", condition: "LIKE_NEW",
    size: "17 in seat, adjustable gullet", disciplines: ["show-jumping", "eventing"], price: 120_000, currency: "GBP", country: "GB", city: "Cirencester, Gloucestershire",
    image: "jumping-saddle", publishedDaysAgo: 2, views: 204,
    description: "Close-contact jumping saddle in brown leather with a forward flap and small blocks. Ridden in for one season and kept in a heated tack room.\n\nThe gullet is adjustable and currently set to medium. Comes with the spare gullet plates. Minor stirrup-bar marks only.",
  },
  {
    slug: "tooled-western-ranch-saddle-16", title: "Hand-tooled western ranch saddle, 16 in", seller: "blueridge", category: "SADDLES", condition: "GOOD",
    size: "16 in seat, semi-QH bars", disciplines: ["western"], price: 210_000, currency: "USD", country: "US", city: "Weatherford, Texas",
    image: "western-saddle", publishedDaysAgo: 6, views: 268,
    description: "Hand-tooled ranch saddle with a roughout seat and full floral tooling on the skirts and fenders. A comfortable all-day saddle that has seen honest ranch work.\n\nSome scuffing on the horn wrap and stirrup treads, all straps and latigos are in good order. Rawhide-covered tree checked last spring.",
  },
  {
    slug: "black-double-bridle-full", title: "Black double bridle with gold-tone fittings, full size", seller: "olivos", category: "BRIDLES", condition: "LIKE_NEW",
    size: "Full", disciplines: ["dressage"], price: 32_000, currency: "EUR", country: "ES", city: "Jerez de la Frontera",
    image: "double-bridle", publishedDaysAgo: 5, views: 151,
    description: "Black leather double bridle with a padded crank noseband, gold-tone buckles and browband, sold with the bradoon and curb bits, curb chain and both reins. Used at three shows only.\n\nThe leather is soft and the stitching is intact; the bridle has only ever been stored on a bridle rack. Check the bit sizes (shown in the description on request) against your horse before buying.",
  },
  {
    slug: "brown-snaffle-bridle-cob", title: "Brown snaffle bridle with loose-ring bit, cob", seller: "duarte", category: "BRIDLES", condition: "GOOD",
    size: "Cob", disciplines: ["dressage", "show-jumping"], price: 9_500, currency: "EUR", country: "PT", city: "Golegã",
    image: "snaffle-bridle", publishedDaysAgo: 9, views: 88,
    description: "Everyday brown snaffle bridle with a padded noseband and browband, rubber-grip reins and a stainless steel loose-ring snaffle (12.5 cm). Fits a cob or a fine-headed horse.\n\nNormal wear for regular use, cleaned and conditioned before listing.",
  },
  {
    slug: "open-front-jumping-boots-set", title: "Open-front tendon boots and fetlock boots, set", seller: "ashcombe", category: "BOOTS_PADS", condition: "LIKE_NEW",
    size: "Full (horse)", disciplines: ["show-jumping", "eventing"], price: 14_000, currency: "GBP", country: "GB", city: "Cirencester, Gloucestershire",
    image: "jumping-boots", publishedDaysAgo: 3, views: 97,
    description: "Matching set of open-front tendon boots and hind fetlock boots with a hard shell and shock-absorbing lining. Used a handful of times before the horse they were bought for was sold.\n\nAll closures are in perfect order. Washed and ready to use.",
  },
  {
    slug: "quilted-stable-rug-6ft3", title: "Quilted stable rug, medium weight, 6'3\"", seller: "lindenhof", category: "RUGS", condition: "GOOD",
    size: "6'3\" (190 cm)", disciplines: [], price: 6_500, currency: "EUR", country: "DE", city: "Verden (Aller)",
    image: "quilted-rug", publishedDaysAgo: 8, views: 74,
    description: "Navy diamond-quilted stable rug with a medium fill, cross surcingles and a shaped neck. Professionally washed.\n\nOne small repaired tear at the front of the left shoulder, otherwise in good condition. All buckles and straps are complete.",
  },
  {
    slug: "white-dressage-saddle-pad-full", title: "White dressage saddle pad, full size", seller: "valdore", category: "BOOTS_PADS", condition: "NEW",
    size: "Full", disciplines: ["dressage"], price: 4_500, currency: "EUR", country: "FR", city: "Saint-Lô, Normandy",
    image: "dressage-pad", publishedDaysAgo: 1, views: 41,
    description: "Brand-new white dressage saddle pad with piping and a breathable lining. Bought as a spare and never used — still with its tags.",
  },
  {
    slug: "rider-gear-helmet-boots-gloves", title: "Riding helmet, tall boots and gloves", seller: "duarte", category: "RIDER_WEAR", condition: "GOOD",
    size: "Helmet 57 cm · Boots EU 39 · Gloves 7", disciplines: ["dressage", "show-jumping"], price: 28_000, currency: "EUR", country: "PT", city: "Golegã",
    image: "rider-gear", publishedDaysAgo: 7, views: 119,
    description: "A bundle of my competition kit: a velvet-finish helmet, black leather tall boots and matching gloves. Everything has been looked after and stored in its bag.\n\nThe helmet has never had a fall. Check that it meets the safety standard your competitions require before buying — the label is shown in the photos on request.",
  },
  {
    slug: "grooming-box-with-brushes", title: "Wooden grooming box with brushes", seller: "nordurljos", category: "GROOMING_STABLE", condition: "LIKE_NEW",
    disciplines: [], price: 7_500, currency: "EUR", country: "IS", city: "Hella",
    image: "grooming-box", publishedDaysAgo: 5, views: 63,
    description: "Wooden grooming box with a carry handle, sold with a full set of brushes: dandy, body brush, face brush, curry comb and hoof pick.\n\nThe brushes were used for one season and washed before listing.",
  },
  {
    slug: "horsebox-lorry-with-living", title: "Horsebox lorry for four horses with living area", seller: "lindenhof", category: "TRANSPORT", condition: "GOOD",
    size: "4 horses, 26 t, living for 2", disciplines: [], price: 14_500_000, currency: "EUR", country: "DE", city: "Verden (Aller)",
    image: "horsebox", publishedDaysAgo: 10, views: 402,
    description: "Our yard horsebox: a three-axle lorry with stalls for four horses, rubber-matted floor, camera system, tack locker and a living area with kitchenette, shower and sleeping space for two.\n\nRegularly serviced, with a full service history and the latest roadworthiness inspection report available to serious buyers. A heavy-goods licence is required to drive it. Viewing at our yard in Verden.",
  },
];

export type EquipmentSyncResult = { created: number; updated: number; skippedNoImage: string[] };

/**
 * Creates or refreshes sample equipment listings that have a photo on disk.
 * Items owned by another seller (a real user who took the same slug) are left alone.
 */
export async function syncSampleEquipment(db: PrismaClient, sellerSlugs: Record<string, string>): Promise<EquipmentSyncResult> {
  const result: EquipmentSyncResult = { created: 0, updated: 0, skippedNoImage: [] };
  for (const e of EQUIPMENT) {
    const file = path.join(process.cwd(), "public", "images", "equipment", `${e.image}.jpg`);
    if (!existsSync(file)) {
      result.skippedNoImage.push(e.image);
      continue;
    }
    const seller = await db.user.findUnique({ where: { slug: sellerSlugs[e.seller] }, select: { id: true } });
    if (!seller) continue;
    const meta = await sharp(file).metadata();
    const country = await db.country.findUniqueOrThrow({ where: { code: e.country }, select: { id: true } });
    const disciplineIds = await Promise.all(e.disciplines.map(async (slug) => (await db.discipline.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id));

    const details = {
      title: e.title, description: e.description, category: e.category, condition: e.condition, brand: e.brand ?? null, size: e.size ?? null,
      priceAmount: e.price, currency: e.currency, priceEur: toEurMinor(e.price, e.currency), countryId: country.id, city: e.city,
    };
    const media = [{ url: EQUIP_IMG(e.image), width: meta.width ?? null, height: meta.height ?? null, alt: e.title, credit: ILLUSTRATION_CREDIT, position: 0 }];

    const existing = await db.equipment.findUnique({ where: { slug: e.slug }, select: { id: true, sellerId: true } });
    if (existing && existing.sellerId !== seller.id) continue;
    if (existing) {
      await db.$transaction([
        db.equipmentMedia.deleteMany({ where: { equipmentId: existing.id } }),
        db.equipment.update({
          where: { id: existing.id },
          data: { ...details, disciplines: { set: disciplineIds.map((id) => ({ id })) }, media: { create: media } },
        }),
      ]);
      result.updated++;
    } else {
      const publishedAt = new Date(Date.now() - e.publishedDaysAgo * DAY);
      await db.equipment.create({
        data: {
          ...details, slug: e.slug, sellerId: seller.id, status: "ACTIVE", publishedAt, createdAt: publishedAt, viewCount: e.views,
          disciplines: { connect: disciplineIds.map((id) => ({ id })) },
          media: { create: media },
        },
      });
      result.created++;
    }
  }
  return result;
}
