import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import {
  BrowseDisciplines, ExploreBreeds, FeaturedHorses, FeaturedStables, HowItWorks, JournalTeaser, MembershipTeaser, TrustedSellers,
} from "@/components/home/sections";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationJsonLd, pageMetadata, siteConfig, websiteJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: `${siteConfig.name} — Discover Exceptional Horses`,
    description: siteConfig.description,
    path: "/",
  }),
  title: { absolute: `${siteConfig.name} — Discover Exceptional Horses` },
};

export default function HomePage() {
  return (
    <>
      <Hero />
      <FeaturedHorses />
      <ExploreBreeds />
      <BrowseDisciplines />
      <TrustedSellers />
      <FeaturedStables />
      <HowItWorks />
      <MembershipTeaser />
      <JournalTeaser />
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
    </>
  );
}
