import "dotenv/config";
import { PrismaClient, type Prisma } from "@prisma/client";
import { seedAdmin, seedReference } from "./reference";
import { createSampleHorse, DAY } from "./sample-horse";
import { syncSampleEquipment } from "./sample-equipment";
import { BLOG_POSTS, HORSES, IMG, SELLERS, STABLE_IMG, STABLES, photoCredit } from "./seed-data";

const db = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_SAMPLE_SEED !== "true") {
    throw new Error("Refusing to seed sample data in production. Set ALLOW_SAMPLE_SEED=true to override.");
  }

  const existing = await db.horse.count();
  if (existing > 0) {
    console.log(`Database already contains ${existing} horses — skipping sample seed.`);
    return;
  }

  const { countries, breeds, disciplines } = await seedReference(db);
  const adminId = await seedAdmin(db);

  // Sample sellers (no passwords: they cannot sign in)
  const sellers = new Map<string, string>();
  for (const s of SELLERS) {
    const row = await db.user.create({
      data: {
        email: `${s.slug}@example.com`,
        name: s.name,
        slug: s.slug,
        role: "SELLER",
        sellerType: s.type,
        bio: s.bio,
        city: s.city,
        countryId: countries.get(s.country),
        languages: [...s.languages],
        verificationStatus: s.verified,
        verifiedAt: s.verified === "VERIFIED" ? new Date(Date.now() - 90 * DAY) : null,
        createdAt: new Date(Date.now() - 400 * DAY),
      },
    });
    sellers.set(s.key, row.id);
  }

  // Sample buyers for reviews
  const buyers: string[] = [];
  for (const [i, name] of ["Charlotte W.", "Markus H.", "Fatima A."].entries()) {
    const u = await db.user.create({ data: { email: `buyer${i + 1}@example.com`, name, role: "BUYER" } });
    buyers.push(u.id);
  }

  // Stables
  const stables = new Map<string, string>();
  for (const s of STABLES) {
    const row = await db.stable.create({
      data: {
        slug: s.slug, name: s.name, tagline: s.tagline, description: s.description,
        ownerId: sellers.get(s.owner)!, countryId: countries.get(s.country)!, city: s.city,
        foundedYear: s.founded, isFeatured: s.featured, coverImage: STABLE_IMG(s.cover),
        verificationStatus: "VERIFIED",
        disciplines: { connect: s.disciplines.map((slug) => ({ id: disciplines.get(slug)! })) },
      },
    });
    stables.set(s.slug, row.id);
  }

  // Horses
  for (const h of HORSES) {
    await createSampleHorse(db, h, {
      sellerId: sellers.get(h.seller)!,
      stableId: h.stable ? stables.get(h.stable)! : null,
      breedId: breeds.get(h.breed)!,
      countryId: countries.get(h.country)!,
      disciplineIds: h.disciplines.map((slug) => disciplines.get(slug)!),
    }, adminId);
  }

  // Reviews
  const reviewRows: Prisma.ReviewCreateManyInput[] = [
    { sellerId: sellers.get("lindenhof")!, authorId: buyers[0], rating: 5, title: "Exactly as described", body: "Honest descriptions, full X-rays supplied before I travelled, and great aftercare. My gelding arrived happy and settled." },
    { sellerId: sellers.get("lindenhof")!, authorId: buyers[1], rating: 5, title: "Professional from start to finish", body: "Videos, vetting and transport were all organised smoothly. Would buy again." },
    { sellerId: sellers.get("ashcombe")!, authorId: buyers[0], rating: 4, title: "Lovely young horse", body: "Very helpful team and a genuine horse. Transport took a little longer than planned." },
    { sellerId: sellers.get("alwaha")!, authorId: buyers[2], rating: 5, title: "Outstanding conditioning", body: "The mare's records were complete and accurate. Excellent communication in Arabic and English." },
    { sellerId: sellers.get("olivos")!, authorId: buyers[1], rating: 5, title: "Beautiful PRE horses", body: "Visited the yard in Jerez — horses are kept and trained beautifully." },
  ];
  await db.review.createMany({ data: reviewRows });

  // One open report for the admin queue
  const anyHorse = await db.horse.findFirst({ where: { slug: "golden-mesa-quarter-horse" } });
  await db.report.create({
    data: { reporterId: buyers[2], horseId: anyHorse?.id, reason: "MISLEADING_INFORMATION", details: "Height stated may be inaccurate — please check." },
  });

  // Journal
  for (const p of BLOG_POSTS) {
    await db.blogPost.create({
      data: {
        slug: p.slug, title: p.title, excerpt: p.excerpt, body: p.body, category: p.category, authorName: p.authorName,
        readingMinutes: p.readingMinutes, coverImage: IMG(p.cover), coverCredit: photoCredit(p.cover).credit,
        publishedAt: new Date(Date.now() - p.daysAgo * DAY),
      },
    });
  }

  const sellerSlugs = Object.fromEntries(SELLERS.map((s) => [s.key, s.slug]));
  const eq = await syncSampleEquipment(db, sellerSlugs);
  console.log(`Sample equipment: ${eq.created} created, ${eq.updated} updated.${eq.skippedNoImage.length ? ` Waiting for photos in public/images/equipment/: ${eq.skippedNoImage.map((n) => `${n}.jpg`).join(", ")}.` : ""}`);
  console.log(`Seeded ${HORSES.length} horses, ${SELLERS.length} sellers, ${STABLES.length} stables, ${BLOG_POSTS.length} posts.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
