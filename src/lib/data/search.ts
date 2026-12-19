import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { toEurMinor } from "@/lib/currency";
import type { CurrencyCode } from "@/lib/domain";
import { categoryFromSlug, type EquipmentFilters } from "@/lib/equipment-filters";
import type { HorseFilters } from "@/lib/search-params";
import { searchTerms } from "@/lib/search-terms";

/**
 * Marketplace search on PostgreSQL full-text search (docs/adr/0005).
 *
 * These functions return ids in order; the caller loads the cards through
 * Prisma. Every value is a bound parameter: `Prisma.sql` never puts input into
 * the SQL text.
 */
const { sql, join, empty } = Prisma;
type Sql = Prisma.Sql;

const all = (conditions: Sql[]) => join(conditions, " AND ");
const day = (d: Date) => sql`${d.toISOString()}::timestamp`;

/** Words are stemmed and stripped of accents by the `horsehub` configuration; `:*` also matches longer words. */
const tsquery = (terms: string[]) => sql`to_tsquery('horsehub', ${terms.map((t) => `${t}:*`).join(" & ")})`;

function textCondition(alias: Sql, q: string): { where: Sql; rank: Sql } {
  const terms = searchTerms(q);
  if (terms.length === 0) return { where: sql`FALSE`, rank: sql`0` };
  const query = tsquery(terms);
  return { where: sql`${alias}."searchVector" @@ ${query}`, rank: sql`ts_rank(${alias}."searchVector", ${query})` };
}

function priceConditions(alias: Sql, f: { priceMin?: number; priceMax?: number; currency?: string }): Sql[] {
  const currency = (f.currency ?? "EUR") as CurrencyCode;
  return [
    ...(f.priceMin !== undefined ? [sql`${alias}."priceEur" >= ${toEurMinor(f.priceMin * 100, currency)}`] : []),
    ...(f.priceMax !== undefined ? [sql`${alias}."priceEur" <= ${toEurMinor(f.priceMax * 100, currency)}`] : []),
  ];
}

const sellerActive = (alias: Sql) => sql`NOT EXISTS (SELECT 1 FROM "User" s WHERE s.id = ${alias}."sellerId" AND s.status <> 'ACTIVE')`;

type Row = { id: string };
const ids = (rows: Row[]) => rows.map((r) => r.id);
const count = async (query: Sql) => Number((await db.$queryRaw<{ n: bigint }[]>(query))[0].n);

// ── Horses ────────────────────────────────────────────────────────────────

const H = sql`h`;

/** Age N means born after (now - N - 1 years) and on or before (now - N years). */
function yearsAgo(years: number, now: Date): Date {
  const d = new Date(now);
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d;
}

function horseConditions(f: HorseFilters, now: Date): Sql[] {
  const c: Sql[] = [sql`h.status = 'ACTIVE'`, sql`h."publishedAt" IS NOT NULL`, sellerActive(H)];
  if (f.q) c.push(textCondition(H, f.q).where);
  if (f.country) c.push(sql`h."countryId" = (SELECT id FROM "Country" WHERE slug = ${f.country})`);
  if (f.breed) c.push(sql`h."breedId" = (SELECT id FROM "Breed" WHERE slug = ${f.breed})`);
  if (f.discipline) c.push(sql`EXISTS (SELECT 1 FROM "_DisciplineToHorse" x JOIN "Discipline" d ON d.id = x."A" WHERE x."B" = h.id AND d.slug = ${f.discipline})`);
  if (f.gender) c.push(sql`h.gender = ${f.gender}::"Gender"`);
  if (f.level) c.push(sql`h."trainingLevel" = ${f.level}::"TrainingLevel"`);
  if (f.ageMin !== undefined) c.push(sql`h."birthDate" <= ${day(yearsAgo(f.ageMin, now))}`);
  if (f.ageMax !== undefined) c.push(sql`h."birthDate" > ${day(yearsAgo(f.ageMax + 1, now))}`);
  if (f.heightMin !== undefined) c.push(sql`h."heightCm" >= ${f.heightMin}`);
  if (f.heightMax !== undefined) c.push(sql`h."heightCm" <= ${f.heightMax}`);
  c.push(...priceConditions(H, f));
  if (f.verified) c.push(sql`EXISTS (SELECT 1 FROM "User" s WHERE s.id = h."sellerId" AND s."verificationStatus" = 'VERIFIED')`);
  if (f.video) c.push(sql`EXISTS (SELECT 1 FROM "HorseMedia" m WHERE m."horseId" = h.id AND m.type = 'VIDEO')`);
  return c;
}

const horseIds = async (where: Sql, orderBy: Sql, take: number, skip = 0) =>
  ids(await db.$queryRaw<Row[]>(sql`SELECT h.id FROM "Horse" h WHERE ${where} ORDER BY ${orderBy} LIMIT ${take} OFFSET ${skip}`));

export async function findHorseIds(f: HorseFilters, now: Date, page: { skip: number; take: number }): Promise<{ ids: string[]; total: number }> {
  const conditions = horseConditions(f, now);
  const where = all(conditions);
  const total = count(sql`SELECT count(*) AS n FROM "Horse" h WHERE ${where}`);

  const ORDER: Record<string, Sql> = {
    newest: sql`h."publishedAt" DESC, h.id`,
    "price-asc": sql`h."priceEur" ASC NULLS LAST, h.id`,
    "price-desc": sql`h."priceEur" DESC NULLS LAST, h.id`,
  };
  const order = f.sort && ORDER[f.sort];
  if (order) {
    const [n, found] = await Promise.all([total, horseIds(where, order, page.take, page.skip)]);
    return { ids: found, total: n };
  }

  // "Featured": promoted listings first, then the best text match or, without a search, the newest.
  // Two queries, so each can read its rows straight from an index.
  const last = page.skip + page.take;
  const [n, featured] = await Promise.all([
    total,
    horseIds(all([...conditions, sql`h."featuredUntil" > ${day(now)}`]), sql`h."featuredUntil" DESC, h.id`, last),
  ]);
  const found = featured.slice(page.skip);
  if (found.length < page.take && n > featured.length) {
    const rest = all([...conditions, sql`(h."featuredUntil" IS NULL OR h."featuredUntil" <= ${day(now)})`]);
    const relevance = f.q ? sql`${textCondition(H, f.q).rank} DESC, ` : empty;
    found.push(...(await horseIds(rest, sql`${relevance}h."publishedAt" DESC, h.id`, page.take - found.length, Math.max(0, page.skip - featured.length))));
  }
  return { ids: found, total: n };
}

// ── Equipment ─────────────────────────────────────────────────────────────

const E = sql`e`;

function equipmentConditions(f: EquipmentFilters): Sql[] {
  const c: Sql[] = [sql`e.status = 'ACTIVE'`, sql`e."publishedAt" IS NOT NULL`, sellerActive(E)];
  if (f.q) c.push(textCondition(E, f.q).where);
  const category = categoryFromSlug(f.category);
  if (category) c.push(sql`e.category = ${category}::"EquipmentCategory"`);
  if (f.condition) c.push(sql`e.condition = ${f.condition}::"ItemCondition"`);
  if (f.discipline) c.push(sql`EXISTS (SELECT 1 FROM "_DisciplineToEquipment" x JOIN "Discipline" d ON d.id = x."A" WHERE x."B" = e.id AND d.slug = ${f.discipline})`);
  if (f.country) c.push(sql`e."countryId" = (SELECT id FROM "Country" WHERE slug = ${f.country})`);
  c.push(...priceConditions(E, f));
  return c;
}

export async function findEquipmentIds(f: EquipmentFilters, page: { skip: number; take: number }): Promise<{ ids: string[]; total: number }> {
  const where = all(equipmentConditions(f));
  const relevance = f.q && f.sort !== "newest" ? sql`${textCondition(E, f.q).rank} DESC, ` : empty;
  const order = f.sort === "price-asc" ? sql`e."priceEur" ASC, e.id` : f.sort === "price-desc" ? sql`e."priceEur" DESC, e.id` : sql`${relevance}e."publishedAt" DESC, e.id`;
  const [total, rows] = await Promise.all([
    count(sql`SELECT count(*) AS n FROM "Equipment" e WHERE ${where}`),
    db.$queryRaw<Row[]>(sql`SELECT e.id FROM "Equipment" e WHERE ${where} ORDER BY ${order} LIMIT ${page.take} OFFSET ${page.skip}`),
  ]);
  return { ids: ids(rows), total };
}

/** Puts rows loaded with `id: { in: ids }` back into search order. */
export function inOrder<T extends { id: string }>(order: string[], rows: T[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return order.flatMap((id) => byId.get(id) ?? []);
}

// ── "Did you mean" ────────────────────────────────────────────────────────

const MIN_LENGTH = 4;

/**
 * The closest known name by spelling, for a search that found nothing. Only a
 * name that does lead to live listings is returned.
 */
export async function suggestSearch(kind: "horse" | "equipment", q: string): Promise<string | null> {
  const term = q.trim().slice(0, 80);
  if (term.length < MIN_LENGTH) return null;
  const names =
    kind === "horse"
      ? sql`SELECT name FROM "Breed" UNION SELECT name FROM "Discipline" UNION SELECT name FROM "Country"
            UNION (SELECT name FROM "Horse" WHERE status = 'ACTIVE' AND ${term} <% name LIMIT 200)`
      : sql`SELECT name FROM "Discipline" UNION SELECT brand FROM "Equipment" WHERE status = 'ACTIVE' AND brand IS NOT NULL
            UNION (SELECT title FROM "Equipment" WHERE status = 'ACTIVE' AND ${term} <% title LIMIT 200)`;
  const candidates = await db.$queryRaw<{ name: string }[]>(sql`
    SELECT c.name FROM (${names}) c(name)
    WHERE word_similarity(lower(unaccent(${term})), lower(unaccent(c.name))) >= 0.45 AND lower(c.name) <> lower(${term})
    ORDER BY word_similarity(lower(unaccent(${term})), lower(unaccent(c.name))) DESC, length(c.name), c.name LIMIT 3`);
  for (const { name } of candidates) {
    const where = all(kind === "horse" ? horseConditions({ q: name }, new Date()) : equipmentConditions({ q: name }));
    const table = kind === "horse" ? sql`"Horse" h` : sql`"Equipment" e`;
    if ((await db.$queryRaw<unknown[]>(sql`SELECT 1 FROM ${table} WHERE ${where} LIMIT 1`)).length > 0) return name;
  }
  return null;
}
