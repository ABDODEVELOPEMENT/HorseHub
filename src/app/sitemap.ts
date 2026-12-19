import type { MetadataRoute } from "next";
import { getPublicHorseSlugs } from "@/lib/data/horses";
import { getEquipmentFacets, getPublicEquipmentSlugs } from "@/lib/data/equipment";
import { EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_INFO } from "@/lib/domain";
import { getPublicSellerSlugs } from "@/lib/data/sellers";
import { getBreeds, getCountries, getDisciplines } from "@/lib/data/taxonomy";
import { getPublishedPosts } from "@/lib/data/content";
import { absoluteUrl } from "@/lib/seo";

/** Only pages with real content: facet pages without listings are left out (and are noindex). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [horses, sellers, breeds, disciplines, countries, posts, equipment, equipmentFacets] = await Promise.all([
    getPublicHorseSlugs(), getPublicSellerSlugs(), getBreeds(), getDisciplines(), getCountries(), getPublishedPosts(),
    getPublicEquipmentSlugs(), getEquipmentFacets(),
  ]);

  const staticPages = ["/", "/horses-for-sale", "/breeds", "/disciplines", "/stables", "/pricing", "/about", "/contact", "/blog"].map((p) => ({
    url: absoluteUrl(p),
    changeFrequency: p === "/" || p === "/horses-for-sale" ? ("daily" as const) : ("weekly" as const),
    priority: p === "/" ? 1 : p === "/horses-for-sale" ? 0.9 : 0.6,
  }));

  const facets = [
    ...breeds.filter((b) => b.listingCount > 0).map((b) => `/horses-for-sale/breed/${b.slug}`),
    ...disciplines.filter((d) => d.listingCount > 0).map((d) => `/horses-for-sale/discipline/${d.slug}`),
    ...countries.filter((c) => c.listingCount > 0).map((c) => `/horses-for-sale/country/${c.slug}`),
  ].map((p) => ({ url: absoluteUrl(p), changeFrequency: "daily" as const, priority: 0.7 }));

  // Same thresholds as the equipment page's noindex rules.
  const equipmentPages = equipmentFacets.total === 0 ? [] : [
    { url: absoluteUrl("/equipment"), changeFrequency: "daily" as const, priority: 0.7 },
    ...EQUIPMENT_CATEGORIES.filter((c) => (equipmentFacets.categories[c] ?? 0) >= 3).map((c) => ({
      url: absoluteUrl(`/equipment?category=${EQUIPMENT_CATEGORY_INFO[c].slug}`), changeFrequency: "daily" as const, priority: 0.6,
    })),
  ];

  return [
    ...staticPages,
    ...facets,
    ...horses.map((h) => ({ url: absoluteUrl(`/horses/${h.slug}`), lastModified: h.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...equipmentPages,
    ...equipment.map((e) => ({ url: absoluteUrl(`/equipment/${e.slug}`), lastModified: e.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...sellers.map((s) => ({ url: absoluteUrl(`/sellers/${s.slug}`), lastModified: s.updatedAt, priority: 0.5 })),
    ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: p.updatedAt, priority: 0.5 })),
  ];
}
