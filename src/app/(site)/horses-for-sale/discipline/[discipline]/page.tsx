import type { Metadata } from "next";
import { FacetLandingPage, facetMetadata } from "@/components/marketplace/facet-landing";

export async function generateMetadata({ params }: PageProps<"/horses-for-sale/discipline/[discipline]">): Promise<Metadata> {
  return facetMetadata("discipline", (await params).discipline);
}

export default function Page({ params, searchParams }: PageProps<"/horses-for-sale/discipline/[discipline]">) {
  return <FacetLandingPage facet="discipline" params={params} searchParams={searchParams} />;
}
