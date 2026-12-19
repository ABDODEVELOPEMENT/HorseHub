import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHero } from "@/components/layout/page-hero";
import { MarketplaceSkeleton, MarketplaceView } from "@/components/marketplace/marketplace-view";
import { pageMetadata } from "@/lib/seo";

/** Doesn't read the query, so it is part of the static page head. src/proxy.ts keeps filtered views out of search results. */
export const metadata: Metadata = pageMetadata({
  title: "Horses for Sale — Sport, Breeding & Leisure Horses",
  description: "Browse horses for sale from verified breeders and professional sellers. Filter by breed, discipline, country, age, height, training level and price.",
  path: "/horses-for-sale",
});

export default function HorsesForSalePage({ searchParams }: PageProps<"/horses-for-sale">) {
  return (
    <>
      <PageHero
        eyebrow="The marketplace"
        title="Horses for sale"
        description="Dressage, show jumping, eventing, endurance and breeding prospects from breeders and professionals across Europe, the Gulf and North America."
        breadcrumbs={[{ name: "Horses for sale", href: "/horses-for-sale" }]}
      />
      <div className="container-site py-12 md:py-16">
        <Suspense fallback={<MarketplaceSkeleton />}>
          <MarketplaceView basePath="/horses-for-sale" searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}
