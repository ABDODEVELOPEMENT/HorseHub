import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import { HORSES_TAG } from "./horses";

const PUBLIC = { status: "ACTIVE" as const, publishedAt: { not: null } };
export const TAXONOMY_TAG = "taxonomy";

export async function getBreeds() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG, HORSES_TAG);
  const rows = await db.breed.findMany({
    orderBy: { name: "asc" },
    include: {
      originCountry: { select: { name: true } },
      _count: { select: { horses: { where: PUBLIC } } },
    },
  });
  return rows.map(({ _count, ...b }) => ({ ...b, listingCount: _count.horses }));
}

export async function getBreedBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG);
  return db.breed.findUnique({ where: { slug }, include: { originCountry: { select: { name: true } } } });
}

export async function getDisciplines() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG, HORSES_TAG);
  const rows = await db.discipline.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { horses: { where: PUBLIC } } } },
  });
  return rows.map(({ _count, ...d }) => ({ ...d, listingCount: _count.horses }));
}

export async function getDisciplineBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG);
  return db.discipline.findUnique({ where: { slug } });
}

export async function getCountries() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG, HORSES_TAG);
  const rows = await db.country.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { horses: { where: PUBLIC } } } },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, listingCount: _count.horses }));
}

export async function getCountryBySlug(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG);
  return db.country.findUnique({ where: { slug } });
}

/** Everything the marketplace filter panel needs, in one cached call. */
export async function getFilterOptions() {
  "use cache";
  cacheLife("hours");
  cacheTag(TAXONOMY_TAG, HORSES_TAG);
  const [breeds, disciplines, countries] = await Promise.all([getBreeds(), getDisciplines(), getCountries()]);
  return {
    breeds: breeds.map((b) => ({ value: b.slug, label: b.name, count: b.listingCount })),
    disciplines: disciplines.map((d) => ({ value: d.slug, label: d.name, count: d.listingCount })),
    countries: countries.map((c) => ({ value: c.slug, label: c.name, count: c.listingCount })),
  };
}

export type FilterOptions = Awaited<ReturnType<typeof getFilterOptions>>;
