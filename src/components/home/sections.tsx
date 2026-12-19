import Image from "next/image";
import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { ArrowUpRight, BadgeCheck, Check, MapPin, Star } from "lucide-react";
import { HorseCard } from "@/components/horse/horse-card";
import { SectionHeading } from "@/components/ui/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { getFeaturedHorses, HORSES_TAG } from "@/lib/data/horses";
import { getBreeds, getDisciplines } from "@/lib/data/taxonomy";
import { getTrustedSellers } from "@/lib/data/sellers";
import { getPublishedPosts, getStables } from "@/lib/data/content";
import { SELLER_TYPE_LABELS } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { PLANS } from "@/lib/plans";
import { coverSizes, FULL_BLEED_SIZES } from "@/lib/image-sizes";

export async function FeaturedHorses() {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);
  const horses = await getFeaturedHorses(6);
  const now = new Date();
  if (horses.length === 0) return null;
  return (
    <section aria-labelledby="featured-title" className="container-site py-28 md:py-36">
      <SectionHeading id="featured-title"
        eyebrow="Featured horses"
        title="Hand-picked for this week"
        description="Exceptional horses from breeders and professionals, presented with full details and verified documents wherever supplied."
        action={{ href: "/horses-for-sale", label: "View all horses" }}
      />
      <div className="mt-16 grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
        {horses.map((h) => (
          <HorseCard key={h.id} horse={h} now={now} />
        ))}
      </div>
    </section>
  );
}

export async function ExploreBreeds() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  const breeds = (await getBreeds()).filter((b) => b.listingCount > 0).sort((a, b) => b.listingCount - a.listingCount).slice(0, 5);
  if (breeds.length === 0) return null;
  const [lead, ...rest] = breeds;
  return (
    <section aria-labelledby="breeds-title" className="border-t border-line bg-ink-2/40 py-28 md:py-36">
      <div className="container-site">
        <SectionHeading id="breeds-title" eyebrow="Explore by breed" title="Bloodlines from every corner" action={{ href: "/breeds", label: "All breeds" }} />
        <div className="mt-16 grid gap-4 md:grid-cols-4 md:grid-rows-2 md:[height:44rem]">
          <BreedTile breed={lead} className="md:col-span-2 md:row-span-2" large />
          {rest.map((b) => (
            <BreedTile key={b.id} breed={b} />
          ))}
        </div>
      </div>
    </section>
  );
}

function BreedTile({ breed, className, large }: { breed: Awaited<ReturnType<typeof getBreeds>>[number]; className?: string; large?: boolean }) {
  return (
    <Link
      href={`/horses-for-sale/breed/${breed.slug}`}
      className={`group relative block min-h-72 overflow-hidden bg-ink-2 ${className ?? ""}`}
    >
      {breed.imageUrl && (
        <Image
          src={breed.imageUrl}
          alt=""
          fill
          sizes={large ? "(min-width: 768px) 99vw, 155vw" : "(min-width: 768px) 50vw, 155vw"}
          className="object-cover opacity-80 transition-all duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-105 group-hover:opacity-100"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-6 md:p-8">
        <div>
          <p className="text-[0.65rem] uppercase tracking-[0.26em] text-gold">
            {breed.listingCount} {breed.listingCount === 1 ? "horse" : "horses"} for sale
          </p>
          <h3 className={`mt-2 uppercase leading-none tracking-wide text-bone ${large ? "text-4xl md:text-5xl" : "text-2xl"}`}>{breed.name}</h3>
          {large && <p className="mt-4 max-w-md text-sm leading-relaxed text-bone/70">{breed.description}</p>}
        </div>
        <ArrowUpRight className="size-5 shrink-0 text-bone/60 transition-all duration-500 group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-gold" strokeWidth={1.25} />
      </div>
    </Link>
  );
}

export async function BrowseDisciplines() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  const disciplines = await getDisciplines();
  return (
    <section aria-labelledby="disciplines-title" className="container-site py-28 md:py-36">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading id="disciplines-title"
            eyebrow="Browse by discipline"
            title="Find the right partner"
            description="From young prospects to proven international horses, filtered by what you want to do together."
          />
          <ButtonLink href="/disciplines" variant="outline" className="mt-10">All disciplines</ButtonLink>
        </div>
        <ul className="border-t border-line lg:col-span-8">
          {disciplines.map((d, i) => (
            <li key={d.id} className="border-b border-line">
              <Link
                href={d.listingCount > 0 ? `/horses-for-sale/discipline/${d.slug}` : `/disciplines#${d.slug}`}
                className="group relative flex items-center justify-between gap-6 overflow-hidden py-6 md:py-7"
              >
                {d.imageUrl && (
                  <Image
                    src={d.imageUrl}
                    alt=""
                    width={320}
                    height={200}
                    className="pointer-events-none absolute right-24 top-1/2 hidden h-28 w-44 -translate-y-1/2 scale-90 object-cover opacity-0 transition-all duration-700 ease-[var(--ease-cinema)] group-hover:scale-100 group-hover:opacity-100 md:block"
                  />
                )}
                <span className="flex items-baseline gap-6">
                  <span className="font-display text-sm text-gold">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-3xl uppercase tracking-wide text-bone transition-all duration-500 group-hover:translate-x-2 group-hover:text-gold md:text-[2.6rem]">
                    {d.name}
                  </span>
                </span>
                <span className="relative shrink-0 text-[0.68rem] uppercase tracking-[0.22em] text-mute">
                  {d.listingCount} {d.listingCount === 1 ? "horse" : "horses"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export async function TrustedSellers() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  const sellers = await getTrustedSellers(4);
  if (sellers.length === 0) return null;
  return (
    <section aria-labelledby="sellers-title" className="border-t border-line py-28 md:py-36">
      <div className="container-site">
        <SectionHeading id="sellers-title"
          eyebrow="Trusted sellers"
          title="Breeders and professionals you can rely on"
          description="Verified sellers have had their identity and business checked by our team. Buyer reviews are only accepted from verified accounts."
        />
        <div className="mt-16 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {sellers.map((s) => (
            <Link key={s.slug} href={`/sellers/${s.slug}`} className="group flex flex-col bg-ink p-7 transition-colors duration-500 hover:bg-ink-2">
              <div className="relative size-16 overflow-hidden rounded-full border border-gold/40">
                {s.image && <Image src={s.image} alt="" fill sizes={coverSizes("64px", 1)} className="object-cover" />}
              </div>
              <p className="mt-6 inline-flex items-center gap-1.5 text-[0.62rem] uppercase tracking-[0.24em] text-gold">
                <BadgeCheck className="size-3.5" strokeWidth={1.75} aria-hidden /> Verified
              </p>
              <h3 className="mt-2 text-xl uppercase tracking-wide text-bone transition-colors group-hover:text-gold">{s.name}</h3>
              <p className="mt-1 text-xs text-mute">{s.sellerType ? SELLER_TYPE_LABELS[s.sellerType] : "Seller"}</p>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-mute-2">
                <MapPin className="size-3.5 text-gold/80" strokeWidth={1.5} aria-hidden /> {s.location}
              </p>
              <div className="mt-auto flex items-center justify-between border-t border-line pt-5 text-xs text-mute-2">
                <span>{s.listingCount} {s.listingCount === 1 ? "listing" : "listings"}</span>
                {s.avgRating ? (
                  <span className="inline-flex items-center gap-1">
                    <Star className="size-3.5 fill-gold text-gold" aria-hidden />
                    {s.avgRating.toFixed(1)} <span className="text-mute">({s.reviewCount})</span>
                  </span>
                ) : (
                  <span className="text-mute">No reviews yet</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function FeaturedStables() {
  "use cache";
  cacheLife("hours");
  cacheTag(HORSES_TAG);
  const stables = await getStables({ featuredOnly: true, limit: 4 });
  if (stables.length === 0) return null;
  return (
    <section aria-labelledby="stables-title" className="bg-ink-2/40 py-28 md:py-36">
      <div className="container-site">
        <SectionHeading id="stables-title" eyebrow="Featured stables" title="Inside the yards" action={{ href: "/stables", label: "Stables directory" }} />
        <div className="mt-16 grid gap-4 md:grid-cols-2">
          {stables.map((s) => (
            <Link
              key={s.id}
              href={s.owner.slug ? `/sellers/${s.owner.slug}` : "/stables"}
              className="group relative block aspect-[16/10] overflow-hidden bg-ink-2"
            >
              {s.coverImage && (
                <Image src={s.coverImage} alt="" fill sizes={coverSizes("(min-width: 768px) 50vw, 92vw", 16 / 10)} className="object-cover opacity-75 transition-all duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-105 group-hover:opacity-95" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-7 md:p-9">
                <p className="text-[0.65rem] uppercase tracking-[0.26em] text-gold">
                  {s.city}, {s.country.name}
                  {s.foundedYear ? ` · Est. ${s.foundedYear}` : ""}
                </p>
                <h3 className="mt-2 text-3xl uppercase tracking-wide text-bone">{s.name}</h3>
                {s.tagline && <p className="mt-2 text-sm text-bone/70">{s.tagline}</p>}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Search with precision", body: "Filter by breed, discipline, age, height, training level and price in your own currency." },
  { title: "Check what's verified", body: "Seller-declared details and HorseHub-verified facts are always shown separately, so you know exactly what has been checked." },
  { title: "Talk to the seller", body: "Message sellers directly, request videos and documents, and arrange your own independent vetting." },
  { title: "Buy with confidence", body: "Agree terms in writing, use your own vet and transporter, and never pay before verifying the seller." },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="relative overflow-hidden py-28 md:py-40">
      <Image src="/images/horses/black-mountain-mist.jpg" alt="" fill sizes={FULL_BLEED_SIZES} className="object-cover opacity-25" />
      <div className="absolute inset-0 bg-gradient-to-b from-ink via-ink/70 to-ink" />
      <div className="container-site relative">
        <SectionHeading id="how-title" eyebrow="How it works" title="From first search to safe arrival" align="center" />
        <ol className="mt-20 grid gap-12 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {STEPS.map((step, i) => (
            <li key={step.title} className="border-t border-gold/40 pt-8">
              <span className="font-display text-5xl font-light text-gold">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-6 text-xl uppercase tracking-wide text-bone">{step.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-mute-2">{step.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function MembershipTeaser() {
  const plans = PLANS.filter((p) => p.id !== "FEATURED");
  const featured = PLANS.find((p) => p.id === "FEATURED")!;
  return (
    <section aria-labelledby="membership-title" className="relative overflow-hidden border-y border-line">
      <div className="grid lg:grid-cols-2">
        <div className="relative min-h-[28rem]">
          <Image src="/images/horses/stable-trio.jpg" alt="A black, a grey and a chestnut horse standing together in a stable aisle" fill sizes="(min-width: 1024px) 100vw, (min-width: 640px) 125vw, 215vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/10 to-ink/80 lg:to-ink" />
        </div>
        <div className="flex flex-col justify-center px-6 py-20 md:px-16 lg:py-28">
          <p className="eyebrow flex items-center gap-4"><span className="gold-rule" aria-hidden />Premium membership</p>
          <h2 id="membership-title" className="mt-5 text-4xl uppercase leading-[1.05] text-bone md:text-5xl">Sell to buyers in more than a dozen countries</h2>
          <ul className="mt-10 divide-y divide-line border-y border-line">
            {plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-6 py-5">
                <div>
                  <p className="font-display text-lg uppercase tracking-wider text-bone">{p.name}</p>
                  <p className="mt-1 text-xs text-mute-2">{p.summary}</p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="font-display text-2xl text-gold">{p.priceLabel}</span>
                  <span className="block text-[0.62rem] uppercase tracking-[0.2em] text-mute">{p.intervalLabel}</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex items-center gap-2 text-sm text-mute-2">
            <Check className="size-4 text-gold" aria-hidden />
            Featured placement from {featured.priceLabel} {featured.intervalLabel}
          </p>
          <ButtonLink href="/pricing" className="mt-10 self-start">Compare plans</ButtonLink>
        </div>
      </div>
    </section>
  );
}

export async function JournalTeaser() {
  "use cache";
  cacheLife("hours");
  cacheTag("blog");
  const posts = await getPublishedPosts(3);
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="journal-title" className="container-site py-28 md:py-36">
      <SectionHeading id="journal-title" eyebrow="The journal" title="Knowledge for buyers and breeders" action={{ href: "/blog", label: "All articles" }} />
      <div className="mt-16 grid gap-10 md:grid-cols-3">
        {posts.map((p) => (
          <article key={p.slug} className="group">
            <Link href={`/blog/${p.slug}`} className="relative block aspect-[3/2] overflow-hidden bg-ink-2" tabIndex={-1} aria-hidden>
              <Image src={p.coverImage} alt="" fill sizes={coverSizes("(min-width: 768px) 33vw, 92vw", 3 / 2)} className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-105" />
            </Link>
            <p className="mt-6 text-[0.65rem] uppercase tracking-[0.24em] text-gold">
              {p.category} · {p.readingMinutes} min read
            </p>
            <h3 className="mt-3 text-2xl uppercase leading-tight tracking-wide text-bone">
              <Link href={`/blog/${p.slug}`} className="transition-colors hover:text-gold">{p.title}</Link>
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-mute-2">{p.excerpt}</p>
            {p.publishedAt && <p className="mt-4 text-xs text-mute">{formatDate(p.publishedAt)}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
