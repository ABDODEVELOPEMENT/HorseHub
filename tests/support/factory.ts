import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { Actor, Role } from "@/server/authz";

const unique = () => randomBytes(4).toString("hex");

export async function makeUser(role: Role = "BUYER", data: Partial<Prisma.UserUncheckedCreateInput> = {}): Promise<Actor> {
  const id = unique();
  return db.user.create({
    data: { name: `Test ${role.toLowerCase()} ${id}`, email: `${id}@test.local`, role, ...(role === "BUYER" ? {} : { slug: `seller-${id}`, sellerType: "PRIVATE" as const }), ...data },
    select: { id: true, name: true, email: true, role: true, slug: true, verificationStatus: true },
  });
}

const refs = async (breed = "hanoverian", country = "germany") => ({
  breedId: (await db.breed.findFirstOrThrow({ where: { slug: breed } })).id,
  countryId: (await db.country.findFirstOrThrow({ where: { slug: country } })).id,
});

/** The database refuses a suspension without a date. */
export const SUSPENDED = { status: "SUSPENDED" as const, suspendedAt: new Date(), suspendedReason: "Test suspension" };

type HorseOptions = Partial<Prisma.HorseUncheckedCreateInput> & { breed?: string; country?: string; disciplines?: string[]; photo?: boolean };

export async function makeHorse(sellerId: string, { breed, country, disciplines = [], photo = true, ...data }: HorseOptions = {}) {
  return db.horse.create({
    data: {
      slug: `horse-${unique()}`, name: "Testhorse", description: "A calm and honest horse used in the integration tests.", sellerId, ...(await refs(breed, country)),
      gender: "MARE", birthDate: new Date("2018-04-01T00:00:00Z"), heightCm: 168, trainingLevel: "NOVICE", priceAmount: 1_500_000, priceEur: 1_500_000, currency: "EUR",
      status: "ACTIVE", publishedAt: new Date(),
      ...(photo ? { media: { create: { type: "IMAGE" as const, url: "/images/horses/black-trot-dust.jpg", alt: "Photo", width: 1600, height: 900, position: 0 } } } : {}),
      disciplines: { connect: disciplines.map((slug) => ({ slug })) },
      ...data,
    },
  });
}

type EquipmentOptions = Partial<Prisma.EquipmentUncheckedCreateInput> & { country?: string; photo?: boolean };

export async function makeEquipment(sellerId: string, { country, photo = true, ...data }: EquipmentOptions = {}) {
  return db.equipment.create({
    data: {
      slug: `item-${unique()}`, title: "Test saddle", description: "A saddle used in the integration tests.", sellerId, countryId: (await refs(undefined, country)).countryId,
      category: "SADDLES", condition: "GOOD", priceAmount: 90_000, priceEur: 90_000, currency: "EUR", status: "ACTIVE", publishedAt: new Date(),
      ...(photo ? { media: { create: { url: "/images/equipment/jumping-saddle.jpg", alt: "Photo", width: 1600, height: 900, position: 0 } } } : {}),
      ...data,
    },
  });
}

/** The code of the AppError a call ends with, for short assertions. */
export async function failure(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (err) {
    return (err as { code?: string }).code ?? String(err);
  }
  return "no error";
}
