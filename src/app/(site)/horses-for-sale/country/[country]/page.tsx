import type { Metadata } from "next";
import { FacetLandingPage, facetMetadata } from "@/components/marketplace/facet-landing";

export async function generateMetadata({ params }: PageProps<"/horses-for-sale/country/[country]">): Promise<Metadata> {
  return facetMetadata("country", (await params).country);
}

export default function Page({ params, searchParams }: PageProps<"/horses-for-sale/country/[country]">) {
  return <FacetLandingPage facet="country" params={params} searchParams={searchParams} />;
}
