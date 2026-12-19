import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/layout/page-hero";
import { EquipmentBrowser, EquipmentBrowserSkeleton } from "@/components/equipment/equipment-browser";
import { getEquipmentFacets } from "@/lib/data/equipment";
import { EQUIPMENT_CATEGORY_INFO } from "@/lib/domain";
import { categoryFromSlug, parseEquipmentFilters } from "@/lib/equipment-filters";
import { pageMetadata } from "@/lib/seo";

const DESCRIPTION = "Pre-owned and new saddles, bridles, boots, rugs, rider wear, stable equipment and horseboxes from riders, yards and tack shops.";
/** A category page is only worth indexing once it lists a few items. */
const MIN_INDEXABLE = 3;

export async function generateMetadata({ searchParams }: PageProps<"/equipment">): Promise<Metadata> {
  const [filters, facets] = await Promise.all([searchParams.then(parseEquipmentFilters), getEquipmentFacets()]);
  const category = categoryFromSlug(filters.category);
  const otherFilters = Object.keys(filters).some((k) => k !== "category");

  if (category) {
    const info = EQUIPMENT_CATEGORY_INFO[category];
    return pageMetadata({
      title: `${info.label} for sale — Equestrian equipment`,
      description: `${info.description} Listed by riders, yards and tack shops on HorseHub.`,
      path: `/equipment?category=${info.slug}`,
      noIndex: otherFilters || (facets.categories[category] ?? 0) < MIN_INDEXABLE,
    });
  }
  return pageMetadata({
    title: "Equestrian equipment for sale — Saddles, tack & horseboxes",
    description: DESCRIPTION,
    path: "/equipment",
    // Filtered views and an empty marketplace stay out of search results.
    noIndex: otherFilters || facets.total === 0,
  });
}

export default function EquipmentPage({ searchParams }: PageProps<"/equipment">) {
  return (
    <>
      <PageHero
        eyebrow="Tack & equipment"
        title="Equipment for sale"
        description={DESCRIPTION}
        breadcrumbs={[{ name: "Equipment", href: "/equipment" }]}
        image="/images/equipment/tack-room.jpg"
      />
      <div className="container-site py-12 md:py-16">
        <Suspense fallback={<EquipmentBrowserSkeleton />}>
          <EquipmentBrowser searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
