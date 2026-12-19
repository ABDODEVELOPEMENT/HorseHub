import type { Metadata } from "next";
import { FacetLandingPage, facetMetadata } from "@/components/marketplace/facet-landing";

export async function generateMetadata({ params }: PageProps<"/horses-for-sale/breed/[breed]">): Promise<Metadata> {
  return facetMetadata("breed", (await params).breed);
}

export default function Page({ params, searchParams }: PageProps<"/horses-for-sale/breed/[breed]">) {
  return <FacetLandingPage facet="breed" params={params} searchParams={searchParams} />;
}
