import { z } from "@/lib/validation/zod";
import { CURRENCIES, GENDERS, SORT_OPTIONS, TRAINING_LEVELS } from "./domain";

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/);
const intIn = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
const flag = z.enum(["1"]);

/** Every filter is optional and invalid values are dropped rather than erroring. */
export const horseFilterSchema = z.object({
  q: z.string().trim().max(80).optional(),
  country: slug.optional(),
  breed: slug.optional(),
  discipline: slug.optional(),
  gender: z.enum(GENDERS).optional(),
  level: z.enum(TRAINING_LEVELS).optional(),
  ageMin: intIn(0, 40).optional(),
  ageMax: intIn(0, 40).optional(),
  heightMin: intIn(70, 215).optional(),
  heightMax: intIn(70, 215).optional(),
  priceMin: intIn(0, 100_000_000).optional(),
  priceMax: intIn(0, 100_000_000).optional(),
  currency: z.enum(CURRENCIES).optional(),
  verified: flag.optional(),
  video: flag.optional(),
  sort: z.enum(SORT_OPTIONS.map((s) => s.value) as [string, ...string[]]).optional(),
  page: intIn(1, 500).optional(),
});

export type HorseFilters = z.infer<typeof horseFilterSchema>;
export const FILTER_KEYS = Object.keys(horseFilterSchema.shape) as (keyof HorseFilters)[];

type RawParams = Record<string, string | string[] | undefined>;

export function parseHorseFilters(raw: RawParams): HorseFilters {
  const out: Record<string, unknown> = {};
  for (const key of FILTER_KEYS) {
    const value = raw[key];
    const v = Array.isArray(value) ? value[0] : value;
    if (v == null || v === "") continue;
    const parsed = horseFilterSchema.shape[key].safeParse(v);
    if (parsed.success && parsed.data !== undefined && parsed.data !== "") out[key] = parsed.data;
  }
  return out as HorseFilters;
}

/** Serialise filters back to a query string, optionally overriding values. */
export function filtersToQuery(filters: HorseFilters, overrides: Partial<Record<keyof HorseFilters, string | number | undefined>> = {}): string {
  const params = new URLSearchParams();
  const merged: Record<string, unknown> = { ...filters, ...overrides };
  for (const key of FILTER_KEYS) {
    const v = merged[key];
    if (v !== undefined && v !== null && v !== "") params.set(key, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

/** Number of user-chosen filters (ignores sort and page). */
export function activeFilterCount(filters: HorseFilters): number {
  return FILTER_KEYS.filter((k) => k !== "sort" && k !== "page" && k !== "currency" && filters[k] !== undefined).length;
}
