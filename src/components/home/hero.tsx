import Form from "next/form";
import Link from "next/link";
import { cacheLife, cacheTag } from "next/cache";
import { ArrowRight, Search } from "lucide-react";
import { HotspotImage } from "@/components/horse/hotspot-image";
import { ButtonLink } from "@/components/ui/button";
import { getFeaturedHorses, getHorseBySlug, getMarketStats, HORSES_TAG } from "@/lib/data/horses";
import { getFilterOptions } from "@/lib/data/taxonomy";
import { formatNumber } from "@/lib/format";

const FALLBACK = { src: "/images/horses/black-trot-dust.jpg", width: 2400, height: 1350, alt: "A black horse trotting through dust in a dark arena" };

export async function Hero() {
  "use cache";
  cacheLife("minutes");
  cacheTag(HORSES_TAG);

  const [featured, options, stats] = await Promise.all([getFeaturedHorses(1), getFilterOptions(), getMarketStats()]);
  const spotlight = featured[0] ? await getHorseBySlug(featured[0].slug) : null;
  // Hotspots are authored against the cover photo (first image); use it only when it suits a wide hero.
  const cover = spotlight?.media.find((m) => m.type === "IMAGE");
  const photo = cover?.width && cover.height && cover.width > cover.height ? cover : undefined;
  const image = photo
    ? { src: photo.url, width: photo.width!, height: photo.height!, alt: photo.alt ?? spotlight!.name }
    : FALLBACK;
  const hotspots = photo && spotlight ? spotlight.hotspots : [];

  return (
    <section aria-labelledby="hero-title" className="relative w-full">
      <HotspotImage
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        hotspots={hotspots}
        priority
        className="absolute inset-0"
        imageClassName="animate-slow-zoom"
        safeArea={{ top: 0.14, bottom: 0.38, left: 0.5 }}
      >
        <div className="cinema-overlay pointer-events-none absolute inset-0" />
        <div className="grain pointer-events-none !absolute inset-0" />
      </HotspotImage>

      <div className="pointer-events-none relative z-20 flex min-h-svh flex-col justify-end pb-10 pt-32 md:pb-14">
        <div className="container-site">
          <div className="max-w-3xl">
            <p className="eyebrow animate-fade-up flex items-center gap-4">
              <span className="gold-rule" aria-hidden />
              International horse marketplace
            </p>
            <h1
              id="hero-title"
              className="animate-fade-up mt-6 text-[3.25rem] uppercase leading-[0.95] tracking-[0.01em] text-bone sm:text-7xl lg:text-[6.5rem]"
              style={{ animationDelay: "120ms" }}
            >
              Discover <br className="hidden sm:block" />
              Exceptional <span className="text-gold">Horses.</span>
            </h1>
            <p className="animate-fade-up mt-6 max-w-xl text-base leading-relaxed text-bone/75 md:text-lg" style={{ animationDelay: "240ms" }}>
              Sport horses, breeding stock and trusted partners from verified breeders and professional sellers in
              Europe, the Gulf and North America.
            </p>
          </div>

          <Form
            action="/horses-for-sale"
            role="search"
            aria-label="Find a horse"
            className="pointer-events-auto animate-fade-up mt-10 grid max-w-4xl grid-cols-2 border border-line-strong bg-ink/55 backdrop-blur-xl md:grid-cols-[1fr_1fr_1fr_auto]"
            style={{ animationDelay: "360ms" }}
          >
            <HeroSelect name="breed" label="Breed" placeholder="Any breed" options={options.breeds} />
            <HeroSelect name="discipline" label="Discipline" placeholder="Any discipline" options={options.disciplines} />
            <HeroSelect name="country" label="Country" placeholder="Anywhere" options={options.countries} className="col-span-2 md:col-span-1" />
            <button
              type="submit"
              className="col-span-2 flex h-16 items-center justify-center gap-3 bg-gold px-8 text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-soft md:col-span-1 md:h-auto"
            >
              <Search className="size-4" strokeWidth={1.75} aria-hidden />
              Search
            </button>
          </Form>

          <div className="pointer-events-auto animate-fade-up mt-8 flex flex-wrap items-center gap-x-8 gap-y-4" style={{ animationDelay: "480ms" }}>
            <ButtonLink href="/horses-for-sale" variant="light">Explore horses</ButtonLink>
            <ButtonLink href="/pricing" variant="outline">Sell your horse</ButtonLink>
          </div>

          <div className="mt-12 flex flex-col gap-6 border-t border-line pt-6 md:flex-row md:items-end md:justify-between">
            <dl className="flex gap-10 md:gap-14">
              <Stat value={formatNumber(stats.horses)} label="Horses for sale" />
              <Stat value={formatNumber(stats.countries)} label="Countries" />
              <Stat value={formatNumber(stats.verifiedSellers)} label="Verified sellers" />
            </dl>
            {spotlight && (
              <Link
                href={`/horses/${spotlight.slug}`}
                className="pointer-events-auto group hidden items-center gap-4 text-right md:flex"
              >
                <span>
                  <span className="block text-[0.65rem] uppercase tracking-[0.28em] text-mute">In the spotlight</span>
                  <span className="mt-1 block font-display text-lg uppercase tracking-wider text-bone transition-colors group-hover:text-gold">
                    {spotlight.name} · {spotlight.breed.name}
                  </span>
                </span>
                <ArrowRight className="size-4 text-gold transition-transform duration-500 group-hover:translate-x-1" strokeWidth={1.5} />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dt className="sr-only">{label}</dt>
      <dd className="font-display text-3xl text-bone md:text-4xl">{value}</dd>
      <dd aria-hidden className="mt-1 text-[0.62rem] uppercase tracking-[0.26em] text-mute">{label}</dd>
    </div>
  );
}

type Option = { value: string; label: string; count: number };

function HeroSelect({ name, label, placeholder, options, className }: { name: string; label: string; placeholder: string; options: Option[]; className?: string }) {
  const id = `hero-${name}`;
  return (
    <div className={`relative border-b border-line md:border-b-0 md:border-r ${name === "breed" ? "border-r" : ""} ${className ?? ""}`}>
      <label htmlFor={id} className="absolute left-5 top-3 text-[0.6rem] uppercase tracking-[0.26em] text-gold">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue=""
        className="h-16 w-full cursor-pointer appearance-none bg-transparent px-5 pt-5 text-sm text-bone outline-none focus-visible:bg-ink/40"
      >
        <option value="">{placeholder}</option>
        {options.filter((o) => o.count > 0).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({o.count})
          </option>
        ))}
      </select>
    </div>
  );
}
