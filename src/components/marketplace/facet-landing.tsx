import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHero } from "@/components/layout/page-hero";
import { MarketplaceSkeleton, MarketplaceView } from "./marketplace-view";
import { countPublicHorses } from "@/lib/data/horses";
import { getBreedBySlug, getBreeds, getCountries, getCountryBySlug, getDisciplineBySlug, getDisciplines } from "@/lib/data/taxonomy";
import { pageMetadata } from "@/lib/seo";
import { cmToHands } from "@/lib/format";

export type Facet = "breed" | "country" | "discipline";

type FacetInfo = {
  slug: string;
  name: string;
  title: string;
  eyebrow: string;
  description: string;
  image: string | null;
  count: number;
  facts?: string[];
};

/** Resolves a facet slug to page copy and a live listing count (cached reads). */
export async function getFacetInfo(facet: Facet, slug: string): Promise<FacetInfo | null> {
  if (facet === "breed") {
    const breed = await getBreedBySlug(slug);
    if (!breed) return null;
    const count = await countPublicHorses({ breedId: breed.id });
    const facts = [
      breed.originCountry ? `Origin: ${breed.originCountry.name}` : null,
      breed.typicalHeightMinCm && breed.typicalHeightMaxCm
        ? `Typical height ${cmToHands(breed.typicalHeightMinCm)} – ${cmToHands(breed.typicalHeightMaxCm)}`
        : null,
      breed.temperament ? `Temperament: ${breed.temperament}` : null,
    ].filter(Boolean) as string[];
    return { slug, name: breed.name, title: `${breed.name} horses for sale`, eyebrow: "Horses by breed", description: breed.description, image: breed.imageUrl, count, facts };
  }
  if (facet === "discipline") {
    const d = await getDisciplineBySlug(slug);
    if (!d) return null;
    const count = await countPublicHorses({ disciplines: { some: { id: d.id } } });
    return { slug, name: d.name, title: `${d.name} horses for sale`, eyebrow: "Horses by discipline", description: d.description, image: d.imageUrl, count };
  }
  const c = await getCountryBySlug(slug);
  if (!c) return null;
  const count = await countPublicHorses({ countryId: c.id });
  return {
    slug,
    name: c.name,
    title: `Horses for sale in ${c.name}`,
    eyebrow: "Horses by country",
    description: `Sport horses, youngstock and leisure horses currently for sale in ${c.name}, listed by breeders, stables and private owners. Prices are shown in each seller's currency.`,
    image: null,
    count,
  };
}

export async function facetMetadata(facet: Facet, slug: string) {
  const info = await getFacetInfo(facet, slug);
  if (!info) return { title: "Not found" };
  return pageMetadata({
    title: info.title,
    description: `${info.count} ${info.name} ${info.count === 1 ? "horse" : "horses"} for sale on HorseHub. ${info.description}`.slice(0, 300),
    path: `/horses-for-sale/${facet}/${slug}`,
    image: info.image,
    // Avoid thin pages: facet pages without listings stay out of the index.
    noIndex: info.count === 0,
  });
}

/** Static shell + streamed content; the await on params happens inside Suspense. */
export function FacetLandingPage({ facet, params, searchParams }: {
  facet: Facet;
  params: Promise<Record<string, string>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<FacetFallback />}>
      <FacetContent facet={facet} params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function FacetContent({ facet, params, searchParams }: {
  facet: Facet;
  params: Promise<Record<string, string>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const slug = (await params)[facet];
  const info = await getFacetInfo(facet, slug);
  if (!info) notFound();
  const basePath = `/horses-for-sale/${facet}/${slug}`;
  const related = await relatedFacets(facet, slug);

  return (
    <>
      <PageHero
        eyebrow={info.eyebrow}
        title={info.title}
        description={info.description}
        image={info.image}
        breadcrumbs={[
          { name: "Horses for sale", href: "/horses-for-sale" },
          { name: info.name, href: basePath },
        ]}
      >
        {info.facts && info.facts.length > 0 && (
          <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2 text-[0.7rem] uppercase tracking-[0.2em] text-bone/70">
            {info.facts.map((f) => <li key={f}>{f}</li>)}
          </ul>
        )}
      </PageHero>
      <div className="container-site py-12 md:py-16">
        <Suspense fallback={<MarketplaceSkeleton />}>
          <MarketplaceView basePath={basePath} searchParams={searchParams} locked={{ [facet]: slug }} />
        </Suspense>

        {related.length > 0 && (
          <nav aria-labelledby="related-facets" className="mt-24 border-t border-line pt-12">
            <h2 id="related-facets" className="eyebrow">Explore more</h2>
            <ul className="mt-6 flex flex-wrap gap-3">
              {related.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="inline-flex border border-line-strong px-4 py-2 text-sm text-bone/80 transition-colors hover:border-gold hover:text-gold">
                    {r.label} <span className="ml-2 text-mute">({r.count})</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </>
  );
}

/** Internal links to sibling facet pages that actually have listings. */
async function relatedFacets(facet: Facet, current: string) {
  const list =
    facet === "breed"
      ? (await getBreeds()).map((b) => ({ slug: b.slug, label: `${b.name} for sale`, count: b.listingCount }))
      : facet === "discipline"
        ? (await getDisciplines()).map((d) => ({ slug: d.slug, label: `${d.name} horses`, count: d.listingCount }))
        : (await getCountries()).map((c) => ({ slug: c.slug, label: `Horses in ${c.name}`, count: c.listingCount }));
  return list
    .filter((x) => x.slug !== current && x.count > 0)
    .map((x) => ({ href: `/horses-for-sale/${facet}/${x.slug}`, label: x.label, count: x.count }));
}

function FacetFallback() {
  return (
    <>
      <div className="border-b border-line pb-14 pt-36 md:pt-44">
        <div className="container-site space-y-6">
          <div className="h-3 w-40 bg-ink-3" />
          <div className="h-14 w-2/3 bg-ink-2" />
          <div className="h-4 w-1/2 bg-ink-2" />
        </div>
      </div>
      <div className="container-site py-12 md:py-16"><MarketplaceSkeleton /></div>
    </>
  );
}
