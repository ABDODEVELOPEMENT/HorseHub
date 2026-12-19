import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { getDisciplines } from "@/lib/data/taxonomy";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/cn";
import { coverSizes } from "@/lib/image-sizes";

export const metadata: Metadata = pageMetadata({
  title: "Equestrian disciplines",
  description:
    "Dressage, show jumping, eventing, endurance, reining and more: what each discipline asks of a horse, and the horses for sale on HorseHub trained for it.",
  path: "/disciplines",
});

export default async function DisciplinesPage() {
  const disciplines = await getDisciplines();

  return (
    <>
      <PageHero
        eyebrow="Disciplines"
        title="Find a horse for your sport"
        description="Each discipline asks something different of a horse — power, rideability, stamina or cow sense. Start with what you want to do together."
        breadcrumbs={[{ name: "Disciplines", href: "/disciplines" }]}
        image="/images/horses/chestnut-canter-arena.jpg"
      />
      <div className="container-site py-16 md:py-24">
        <ul className="divide-y divide-line border-y border-line">
          {disciplines.map((d, i) => (
            <li key={d.id} id={d.slug} className="scroll-mt-28">
              <article className={cn("grid items-center gap-8 py-12 md:grid-cols-2 md:gap-16", i % 2 === 1 && "md:[&>div:first-child]:order-2")}>
                <div className="relative aspect-[16/10] overflow-hidden bg-ink-2">
                  {d.imageUrl && <Image src={d.imageUrl} alt={`${d.name} horse`} fill sizes={coverSizes("(min-width: 768px) 45vw, 100vw", 16 / 10)} quality={80} className="object-cover" />}
                </div>
                <div>
                  <p className="eyebrow">{d.listingCount > 0 ? `${d.listingCount} ${d.listingCount === 1 ? "horse" : "horses"} for sale` : "No horses listed right now"}</p>
                  <h2 className="mt-4 text-4xl uppercase leading-tight text-bone md:text-5xl">{d.name}</h2>
                  <p className="mt-5 max-w-xl text-base leading-relaxed text-mute-2">{d.description}</p>
                  {d.listingCount > 0 && (
                    <Link href={`/horses-for-sale/discipline/${d.slug}`} className="mt-8 inline-flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.22em] text-gold hover:text-gold-soft">
                      Browse {d.name.toLowerCase()} horses <ArrowUpRight className="size-4" strokeWidth={1.5} aria-hidden />
                    </Link>
                  )}
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
