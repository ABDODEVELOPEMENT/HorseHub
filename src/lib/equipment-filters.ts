import { z } from "@/lib/validation/zod";
import { CURRENCIES, EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_INFO, EQUIPMENT_SORTS, ITEM_CONDITIONS, type EquipmentCategoryValue } from "./domain";

const slug = z.string().trim().toLowerCase().regex(/^[a-z0-9-]{1,80}$/);
const intIn = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const CATEGORY_SLUGS = EQUIPMENT_CATEGORIES.map((c) => EQUIPMENT_CATEGORY_INFO[c].slug) as [string, ...string[]];

/** Equipment search filters. Every value is optional; invalid values are dropped rather than erroring. */
export const equipmentFilterSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORY_SLUGS).optional(),
  condition: z.enum(ITEM_CONDITIONS).optional(),
  discipline: slug.optional(),
  country: slug.optional(),
  priceMin: intIn(0, 10_000_000).optional(),
  priceMax: intIn(0, 10_000_000).optional(),
  currency: z.enum(CURRENCIES).optional(),
  sort: z.enum(EQUIPMENT_SORTS.map((s) => s.value) as [string, ...string[]]).optional(),
  page: intIn(1, 500).optional(),
});

export type EquipmentFilters = z.infer<typeof equipmentFilterSchema>;
export const EQUIPMENT_FILTER_KEYS = Object.keys(equipmentFilterSchema.shape) as (keyof EquipmentFilters)[];

export function parseEquipmentFilters(raw: Record<string, string | string[] | undefined>): EquipmentFilters {
  const out: Record<string, unknown> = {};
  for (const key of EQUIPMENT_FILTER_KEYS) {
    const value = raw[key];
    const v = Array.isArray(value) ? value[0] : value;
    if (v == null || v === "") continue;
    const parsed = equipmentFilterSchema.shape[key].safeParse(v);
    if (parsed.success && parsed.data !== undefined && parsed.data !== "") out[key] = parsed.data;
  }
  return out as EquipmentFilters;
}

export function equipmentQuery(filters: EquipmentFilters, overrides: Partial<Record<keyof EquipmentFilters, string | number | undefined>> = {}): string {
  const params = new URLSearchParams();
  const merged: Record<string, unknown> = { ...filters, ...overrides };
  for (const key of EQUIPMENT_FILTER_KEYS) {
    const v = merged[key];
    if (v !== undefined && v !== null && v !== "") params.set(key, String(v));
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

export function categoryFromSlug(value: string | undefined): EquipmentCategoryValue | undefined {
  return EQUIPMENT_CATEGORIES.find((c) => EQUIPMENT_CATEGORY_INFO[c].slug === value);
}
