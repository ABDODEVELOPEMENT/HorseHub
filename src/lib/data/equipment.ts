import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PAGE_SIZE } from "@/lib/domain";
import type { EquipmentFilters } from "@/lib/equipment-filters";
import { findEquipmentIds, inOrder, suggestSearch } from "./search";

export const EQUIPMENT_TAG = "equipment";
export const equipmentTag = (slug: string) => `equipment:${slug}`;

/** Live and published, from an account that is not suspended. */
export const PUBLIC_STATUS: Prisma.EquipmentWhereInput = { status: "ACTIVE", publishedAt: { not: null }, seller: { status: "ACTIVE" } };

export const equipmentCardSelect = {
  id: true,
  slug: true,
  title: true,
  category: true,
  condition: true,
  brand: true,
  size: true,
  priceAmount: true,
  currency: true,
  city: true,
  status: true,
  country: { select: { name: true, slug: true } },
  seller: { select: { name: true, slug: true, verificationStatus: true } },
  media: { orderBy: { position: "asc" }, take: 1, select: { url: true, alt: true, width: true, height: true } },
} satisfies Prisma.EquipmentSelect;

export type EquipmentCardData = Prisma.EquipmentGetPayload<{ select: typeof equipmentCardSelect }>;

export async function searchEquipment(filters: EquipmentFilters) {
  "use cache";
  cacheLife("minutes");
  cacheTag(EQUIPMENT_TAG);

  const page = filters.page ?? 1;
  const { ids, total } = await findEquipmentIds(filters, { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE });
  const [rows, suggestion] = await Promise.all([
    ids.length > 0 ? db.equipment.findMany({ where: { id: { in: ids } }, select: equipmentCardSelect }) : [],
    total === 0 && filters.q ? suggestSearch("equipment", filters.q) : null,
  ]);
  return { items: inOrder(ids, rows), total, page, pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)), suggestion };
}

/** Filter options with live counts, so nobody is offered a choice that returns nothing. */
export async function getEquipmentFacets() {
  "use cache";
  cacheLife("minutes");
  cacheTag(EQUIPMENT_TAG);
  const [categories, conditions, countries, disciplines, total] = await Promise.all([
    db.equipment.groupBy({ by: ["category"], where: PUBLIC_STATUS, _count: { _all: true } }),
    db.equipment.groupBy({ by: ["condition"], where: PUBLIC_STATUS, _count: { _all: true } }),
    db.country.findMany({
      where: { equipment: { some: PUBLIC_STATUS } },
      select: { name: true, slug: true, _count: { select: { equipment: { where: PUBLIC_STATUS } } } },
      orderBy: { name: "asc" },
    }),
    db.discipline.findMany({
      where: { equipment: { some: PUBLIC_STATUS } },
      select: { name: true, slug: true, _count: { select: { equipment: { where: PUBLIC_STATUS } } } },
      orderBy: { name: "asc" },
    }),
    db.equipment.count({ where: PUBLIC_STATUS }),
  ]);
  return {
    total,
    categories: Object.fromEntries(categories.map((c) => [c.category, c._count._all])) as Partial<Record<string, number>>,
    conditions: Object.fromEntries(conditions.map((c) => [c.condition, c._count._all])) as Partial<Record<string, number>>,
    countries: countries.map((c) => ({ value: c.slug, label: c.name, count: c._count.equipment })),
    disciplines: disciplines.map((d) => ({ value: d.slug, label: d.name, count: d._count.equipment })),
  };
}

export type EquipmentFacets = Awaited<ReturnType<typeof getEquipmentFacets>>;

export async function getEquipmentBySlug(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(EQUIPMENT_TAG, equipmentTag(slug));
  return db.equipment.findFirst({
    where: { slug, status: { in: ["ACTIVE", "SOLD"] }, publishedAt: { not: null }, seller: { status: "ACTIVE" } },
    include: {
      country: { select: { name: true, slug: true } },
      disciplines: { select: { name: true, slug: true }, orderBy: { name: "asc" } },
      media: { orderBy: { position: "asc" } },
      seller: {
        select: {
          id: true, name: true, slug: true, sellerType: true, city: true, verificationStatus: true, createdAt: true,
          country: { select: { name: true } },
        },
      },
    },
  });
}

export type EquipmentDetail = NonNullable<Awaited<ReturnType<typeof getEquipmentBySlug>>>;

export async function getRelatedEquipment(item: { id: string; category: EquipmentDetail["category"] }, limit = 3) {
  "use cache";
  cacheLife("minutes");
  cacheTag(EQUIPMENT_TAG);
  return db.equipment.findMany({
    where: { ...PUBLIC_STATUS, id: { not: item.id }, category: item.category },
    select: equipmentCardSelect,
    orderBy: { publishedAt: "desc" },
    take: limit,
  });
}

export async function getLatestEquipment(limit = 4) {
  "use cache";
  cacheLife("minutes");
  cacheTag(EQUIPMENT_TAG);
  return db.equipment.findMany({ where: PUBLIC_STATUS, select: equipmentCardSelect, orderBy: { publishedAt: "desc" }, take: limit });
}

export async function getPublicEquipmentSlugs() {
  "use cache";
  cacheLife("hours");
  cacheTag(EQUIPMENT_TAG);
  return db.equipment.findMany({ where: PUBLIC_STATUS, select: { slug: true, updatedAt: true }, orderBy: { publishedAt: "desc" } });
}
