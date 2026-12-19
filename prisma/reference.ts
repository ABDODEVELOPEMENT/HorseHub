import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { BREEDS, COUNTRIES, DISCIPLINES, IMG } from "./seed-data";

/**
 * Countries, breeds and disciplines the site needs before anyone can list a horse.
 * Only adds what is missing: rows that exist (and any edits to them) are left alone.
 */
export async function seedReference(db: PrismaClient) {
  const countries = new Map<string, string>();
  for (const c of COUNTRIES) {
    const row = await db.country.upsert({ where: { code: c.code }, create: c, update: {} });
    countries.set(c.code, row.id);
  }

  const breeds = new Map<string, string>();
  for (const b of BREEDS) {
    const row = await db.breed.upsert({
      where: { slug: b.slug },
      create: {
        name: b.name, slug: b.slug, description: b.description, temperament: b.temperament,
        typicalHeightMinCm: b.min, typicalHeightMaxCm: b.max, imageUrl: IMG(b.image),
        originCountryId: countries.get(b.origin),
      },
      update: {},
    });
    breeds.set(b.slug, row.id);
  }

  const disciplines = new Map<string, string>();
  for (const d of DISCIPLINES) {
    const row = await db.discipline.upsert({
      where: { slug: d.slug },
      create: { name: d.name, slug: d.slug, description: d.description, imageUrl: IMG(d.image) },
      update: {},
    });
    disciplines.set(d.slug, row.id);
  }
  return { countries, breeds, disciplines };
}

/** Creates the admin from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD. An account that already exists is never changed. */
export async function seedAdmin(db: PrismaClient): Promise<string | null> {
  const email = process.env.SEED_ADMIN_EMAIL?.toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) return null;
  const existing = await db.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (existing) {
    console.log("The admin email already has an account; it was left as it is.");
    return existing.role === "ADMIN" ? existing.id : null;
  }
  const admin = await db.user.create({
    data: { email, name: "HorseHub Admin", role: "ADMIN", passwordHash: await bcrypt.hash(password, 12), emailVerified: new Date() },
  });
  console.log(`Created admin account ${admin.email}`);
  return admin.id;
}
