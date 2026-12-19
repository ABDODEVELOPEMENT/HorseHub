/**
 * Brings an already-seeded database in line with prisma/seed-data.ts without
 * wiping it: images of sample breeds, disciplines, stables and journal posts,
 * and the details, photos and highlights of sample listings (matched by slug),
 * plus sample equipment whose photo exists in public/images/equipment/.
 * Sample listings missing from the database are created. Listings created by
 * real users are never touched.
 *
 *   npm run db:sync-sample
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { createSampleHorse, sampleDetails, sampleMedia } from "./sample-horse";
import { syncSampleEquipment } from "./sample-equipment";
import { BLOG_POSTS, BREEDS, DISCIPLINES, HORSES, IMG, SELLERS, STABLE_IMG, STABLES, photoCredit } from "./seed-data";

const db = new PrismaClient();

/** Sample listings whose slug changed since an earlier seed. */
const RENAMED: Record<string, string> = {
  "blanca-estrella-lusitano-mare": "estrela-do-tejo-lusitano-gelding",
};

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SAMPLE_SEED !== "true") {
    throw new Error("Refusing to change sample data in production. Set ALLOW_SAMPLE_SEED=true to override.");
  }
  if ((await db.horse.count()) === 0) {
    console.log("No horses yet — run `npm run db:seed` instead.");
    return;
  }

  const countryId = async (code: string) => (await db.country.findUniqueOrThrow({ where: { code } })).id;

  for (const b of BREEDS) {
    const data = {
      name: b.name, description: b.description, temperament: b.temperament,
      typicalHeightMinCm: b.min, typicalHeightMaxCm: b.max, imageUrl: IMG(b.image), originCountryId: await countryId(b.origin),
    };
    await db.breed.upsert({ where: { slug: b.slug }, update: { imageUrl: data.imageUrl }, create: { slug: b.slug, ...data } });
  }
  for (const d of DISCIPLINES) {
    await db.discipline.updateMany({ where: { slug: d.slug }, data: { imageUrl: IMG(d.image) } });
  }
  for (const s of STABLES) {
    await db.stable.updateMany({ where: { slug: s.slug }, data: { coverImage: STABLE_IMG(s.cover) } });
  }
  for (const p of BLOG_POSTS) {
    await db.blogPost.updateMany({ where: { slug: p.slug }, data: { coverImage: IMG(p.cover), coverCredit: photoCredit(p.cover).credit } });
  }

  for (const [from, to] of Object.entries(RENAMED)) {
    if (!(await db.horse.findUnique({ where: { slug: to } }))) {
      await db.horse.updateMany({ where: { slug: from }, data: { slug: to } });
    }
  }

  const admin = await db.user.findFirst({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" }, select: { id: true } });
  let updated = 0;
  let created = 0;
  for (const h of HORSES) {
    const seller = await db.user.findUnique({ where: { slug: SELLERS.find((s) => s.key === h.seller)!.slug }, select: { id: true } });
    if (!seller) {
      console.warn(`Skipping ${h.slug}: sample seller ${h.seller} is missing.`);
      continue;
    }
    const ids = {
      sellerId: seller.id,
      stableId: h.stable ? (await db.stable.findUniqueOrThrow({ where: { slug: h.stable } })).id : null,
      breedId: (await db.breed.findUniqueOrThrow({ where: { slug: h.breed } })).id,
      countryId: await countryId(h.country),
      disciplineIds: await Promise.all(h.disciplines.map(async (slug) => (await db.discipline.findUniqueOrThrow({ where: { slug } })).id)),
    };

    const existing = await db.horse.findUnique({ where: { slug: h.slug }, select: { id: true, sellerId: true } });
    if (!existing) {
      await createSampleHorse(db, h, ids, admin?.id ?? null);
      created++;
      continue;
    }
    if (existing.sellerId !== seller.id) {
      console.warn(`Skipping ${h.slug}: it belongs to a different seller.`);
      continue;
    }
    await db.$transaction([
      db.horseMedia.deleteMany({ where: { horseId: existing.id } }),
      db.horseHotspot.deleteMany({ where: { horseId: existing.id } }),
      db.horse.update({
        where: { id: existing.id },
        data: {
          ...sampleDetails(h, ids),
          disciplines: { set: ids.disciplineIds.map((id) => ({ id })) },
          media: { create: sampleMedia(h) },
          hotspots: { create: h.hotspots.map((spot, position) => ({ ...spot, position })) },
        },
      }),
    ]);
    updated++;
  }
  console.log(`Sample catalogue synced: ${updated} listings updated, ${created} created.`);

  const sellerSlugs = Object.fromEntries(SELLERS.map((s) => [s.key, s.slug]));
  const eq = await syncSampleEquipment(db, sellerSlugs);
  console.log(`Sample equipment: ${eq.created} created, ${eq.updated} updated.${eq.skippedNoImage.length ? ` Waiting for photos in public/images/equipment/: ${eq.skippedNoImage.map((n) => `${n}.jpg`).join(", ")}.` : ""}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
