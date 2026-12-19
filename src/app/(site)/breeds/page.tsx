import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { getBreeds } from "@/lib/data/taxonomy";
import { cmToHands } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { coverSizes } from "@/lib/image-sizes";

export const metadata: Metadata = pageMetadata({
  title: "Horse breeds",
  description:
    "Explore horse breeds on HorseHub — from Hanoverians and KWPN warmbloods to Andalusians, Arabians and Quarter Horses — with origins, typical height, temperament and horses currently for sale.",
  path: "/breeds",
});

export default async function BreedsPage() {
  const breeds = (await getBreeds()).sort((a, b) => b.listingCount - a.listingCount || a.name.localeCompare(b.name));

  return (
    <>
      <PageHero
        eyebrow="Breed guide"
        title="Horse breeds"
        description="Every breed carries a history, a temperament and a purpose. Learn what sets each one apart, then browse the horses currently offered by breeders and owners."
        breadcrumbs={[{ name: "Breeds", href: "/breeds" }]}
        image="/images/horses/stable-trio.jpg"
      />
      <div className="container-site py-16 md:py-24">
        <ul className="grid gap-x-8 gap-y-16 md:grid-cols-2">
          {breeds.map((b) => {
            const href = `/horses-for-sale/breed/${b.slug}`;
            return (
              <li key={b.id} id={b.slug} className="group scroll-mt-28">
                <article className="flex h-full flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden bg-ink-2">
                    {b.imageUrl && (
                      <Image src={b.imageUrl} alt={`${b.name} horse`} fill sizes={coverSizes("(min-width: 768px) 45vw, 100vw", 16 / 10)} quality={80}
                        className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-[1.04]" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" />
                    <p className="absolute bottom-4 left-5 text-[0.68rem] uppercase tracking-[0.22em] text-bone/85">
                      {b.listingCount > 0 ? `${b.listingCount} for sale` : "None listed right now"}
                    </p>
                  </div>
                  <div className="flex flex-1 flex-col pt-7">
                    <h2 className="text-3xl uppercase tracking-wide text-bone">{b.name}</h2>
                    <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[0.7rem] uppercase tracking-[0.18em] text-mute">
                      {b.originCountry && <li>Origin · {b.originCountry.name}</li>}
                      {b.typicalHeightMinCm && b.typicalHeightMaxCm && (
                        <li>{cmToHands(b.typicalHeightMinCm)} – {cmToHands(b.typicalHeightMaxCm)}</li>
                      )}
                    </ul>
                    <p className="mt-5 text-sm leading-relaxed text-mute-2">{b.description}</p>
                    {b.temperament && <p className="mt-3 text-sm text-bone/80"><span className="text-mute">Temperament:</span> {b.temperament}</p>}
                    {b.listingCount > 0 && (
                      <Link href={href} className="mt-6 inline-flex items-center gap-2 self-start text-[0.72rem] uppercase tracking-[0.22em] text-gold transition-colors hover:text-gold-soft">
                        {b.name} horses for sale <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden />
                      </Link>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
