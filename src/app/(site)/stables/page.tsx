import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, Building2, MapPin } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { EmptyState } from "@/components/ui/empty-state";
import { VerifiedSellerBadge } from "@/components/ui/badges";
import { getStables } from "@/lib/data/content";
import { pageMetadata } from "@/lib/seo";
import { coverSizes } from "@/lib/image-sizes";

export const metadata: Metadata = pageMetadata({
  title: "Stables & studs directory",
  description:
    "Breeding farms, sales stables and training yards selling horses on HorseHub — in Germany, the United Kingdom, France, Spain, the Gulf and beyond.",
  path: "/stables",
});

export default async function StablesPage() {
  const stables = await getStables();

  return (
    <>
      <PageHero
        eyebrow="Directory"
        title="Stables & studs"
        description="Meet the breeders, sales stables and training yards behind the horses. Every stable is run by a seller with a public profile."
        breadcrumbs={[{ name: "Stables", href: "/stables" }]}
        image="/images/horses/friesian-stable.jpg"
      />
      <div className="container-site py-16 md:py-24">
        {stables.length === 0 ? (
          <EmptyState icon={Building2} title="No stables yet" description="Stables appear here once their owners publish a stable page." action={{ href: "/horses-for-sale", label: "Browse horses" }} />
        ) : (
          <ul className="space-y-6">
            {stables.map((s) => (
              <li key={s.id} id={s.slug} className="scroll-mt-28">
                <article className="grid border border-line transition-colors hover:border-line-strong md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  <div className="relative aspect-[16/10] bg-ink-2 md:aspect-auto md:min-h-80">
                    {s.coverImage && <Image src={s.coverImage} alt={`${s.name}`} fill sizes={coverSizes("(min-width: 768px) 40vw, 100vw", 1.2)} quality={80} className="object-cover" />}
                  </div>
                  <div className="flex flex-col p-7 md:p-10">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                      <p className="flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-mute">
                        <MapPin className="size-3.5 text-gold" strokeWidth={1.5} aria-hidden />
                        {s.city}, {s.country.name}
                      </p>
                      {s.foundedYear && <p className="text-[0.7rem] uppercase tracking-[0.2em] text-mute">Since {s.foundedYear}</p>}
                      <VerifiedSellerBadge status={s.verificationStatus} />
                    </div>
                    <h2 className="mt-4 text-3xl uppercase tracking-wide text-bone">{s.name}</h2>
                    {s.tagline && <p className="mt-2 text-sm text-gold/90">{s.tagline}</p>}
                    <p className="mt-5 text-sm leading-relaxed text-mute-2">{s.description}</p>
                    {s.disciplines.length > 0 && (
                      <ul className="mt-5 flex flex-wrap gap-2">
                        {s.disciplines.map((d) => (
                          <li key={d.slug}>
                            <Link href={`/disciplines#${d.slug}`} className="inline-flex border border-line-strong px-3 py-1 text-[0.68rem] uppercase tracking-[0.16em] text-bone/75 hover:border-gold hover:text-gold">
                              {d.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-auto flex flex-wrap items-center gap-x-8 gap-y-3 pt-8 text-[0.72rem] uppercase tracking-[0.2em]">
                      {s.owner.slug && (
                        <Link href={`/sellers/${s.owner.slug}`} className="inline-flex items-center gap-2 text-gold hover:text-gold-soft">
                          {s._count.horses > 0 ? `${s._count.horses} ${s._count.horses === 1 ? "horse" : "horses"} for sale` : "View profile"}
                          <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden />
                        </Link>
                      )}
                      {s.website && (
                        <a href={s.website} target="_blank" rel="noopener noreferrer nofollow" className="text-bone/60 hover:text-bone">Website</a>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
