import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, BadgeCheck, CalendarDays, FileText, Globe2, Images, Languages, MapPin, MessageSquare, Ruler, ShieldCheck, ShieldQuestion, Video } from "lucide-react";
import { HotspotImage } from "./hotspot-image";
import { PhotoGallery, type GalleryPhoto } from "./gallery";
import { HorseCard } from "./horse-card";
import { ContactSeller, ContactSellerFallback } from "./contact-seller";
import { FavoriteButton } from "@/components/favorites/favorites";
import { ViewTracker } from "./view-tracker";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { FeaturedBadge, Pill, VerifiedSellerBadge } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { getSimilarHorses, isFeatured, type HorseDetail as HorseDetailData } from "@/lib/data/horses";
import { referenceNow } from "@/lib/data/time";
import { DOCUMENT_TYPE_LABELS, GENDER_LABELS, SELLER_TYPE_LABELS, TRAINING_LEVEL_LABELS, VERIFICATION_FIELD_LABELS } from "@/lib/domain";
import { cmToHands, formatAge, formatDate, formatPrice } from "@/lib/format";
import { absoluteUrl, siteConfig } from "@/lib/seo";
import { cn } from "@/lib/cn";

type VerificationKey = keyof typeof VERIFICATION_FIELD_LABELS;

const FALLBACK_PHOTO = { url: "/images/horses/black-silhouette-smoke.jpg", width: 2400, height: 1350 };

/** Show only the last characters of an identifier that could be misused if published in full. */
function mask(value: string, visible = 4) {
  if (value.length <= visible) return value;
  return `${"•".repeat(Math.min(8, value.length - visible))}${value.slice(-visible)}`;
}

export async function HorseDetail({ horse }: { horse: HorseDetailData }) {
  const now = await referenceNow();
  const images = horse.media.filter((m) => m.type === "IMAGE");
  const videos = horse.media.filter((m) => m.type === "VIDEO");
  const cover = images[0];
  const heroPhoto = cover && cover.width && cover.height ? { url: cover.url, width: cover.width, height: cover.height } : FALLBACK_PHOTO;
  const sold = horse.status === "SOLD";
  const featured = !sold && isFeatured(horse, now);
  const price = formatPrice(horse.priceAmount, horse.currency, { onRequest: horse.priceOnRequest });
  const location = [horse.city, horse.country.name].filter(Boolean).join(", ");
  const verified = new Map(horse.verifications.map((v) => [v.field as VerificationKey, v]));
  const similar = await getSimilarHorses({ id: horse.id, breedId: horse.breedId, disciplineIds: horse.disciplines.map((d) => d.id) });

  const gallery: GalleryPhoto[] = images
    .filter((m) => m.width && m.height)
    .map((m) => ({ id: m.id, url: m.url, alt: m.alt ?? horse.name, width: m.width!, height: m.height!, credit: m.credit, creditUrl: m.creditUrl }));

  const facts: { label: string; value: React.ReactNode; icon?: React.ReactNode }[] = [
    { label: "Breed", value: <Link href={`/horses-for-sale/breed/${horse.breed.slug}`} className="hover:text-gold">{horse.breed.name}</Link> },
    { label: "Gender", value: GENDER_LABELS[horse.gender] },
    { label: "Age", value: formatAge(horse.birthDate, now) },
    { label: "Date of birth", value: formatDate(horse.birthDate) },
    { label: "Height", value: `${cmToHands(horse.heightCm)} (${horse.heightCm} cm)` },
    { label: "Colour", value: horse.color ?? "—" },
    { label: "Training level", value: TRAINING_LEVEL_LABELS[horse.trainingLevel] },
    {
      label: "Disciplines",
      value: horse.disciplines.length ? (
        <span className="flex flex-wrap gap-x-2">
          {horse.disciplines.map((d, i) => (
            <span key={d.id}>
              <Link href={`/horses-for-sale/discipline/${d.slug}`} className="hover:text-gold">{d.name}</Link>
              {i < horse.disciplines.length - 1 && ","}
            </span>
          ))}
        </span>
      ) : "—",
    },
    { label: "Location", value: <Link href={`/horses-for-sale/country/${horse.country.slug}`} className="hover:text-gold">{location}</Link> },
    ...(horse.stable ? [{ label: "Stable", value: <Link href={`/stables#${horse.stable.slug}`} className="hover:text-gold">{horse.stable.name}</Link> }] : []),
  ];

  return (
    <article>
      {!sold && <ViewTracker horseId={horse.id} />}
      <ProductJsonLd horse={horse} cover={heroPhoto.url} />

      {/* ── Cinematic hero ─────────────────────────────────────────────── */}
      <header className="relative w-full">
        <HotspotImage
          src={heroPhoto.url}
          alt={cover?.alt ?? `${horse.name}, ${horse.breed.name}`}
          width={heroPhoto.width}
          height={heroPhoto.height}
          hotspots={cover ? horse.hotspots : []}
          priority
          className="absolute inset-0"
          imageClassName="animate-slow-zoom"
          safeArea={{ top: 0.2, bottom: 0.48, left: 0.04, right: 0.04 }}
        >
          <div className="cinema-overlay pointer-events-none absolute inset-0" />
          <div className="grain pointer-events-none !absolute inset-0" />
        </HotspotImage>

        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 md:top-28">
          <div className="container-site">
            <Breadcrumbs
              className="pointer-events-auto"
              items={[
                { name: "Horses for sale", href: "/horses-for-sale" },
                { name: horse.breed.name, href: `/horses-for-sale/breed/${horse.breed.slug}` },
                { name: horse.name, href: `/horses/${horse.slug}` },
              ]}
            />
          </div>
        </div>

        <div className="pointer-events-none relative z-20 flex min-h-svh flex-col justify-end pb-10 pt-32 md:pb-14">
          <div className="container-site">
            <div className="flex flex-wrap items-center gap-3">
              {featured && <FeaturedBadge />}
              {sold && <Pill className="border-gold text-gold">Sold</Pill>}
              <p className="eyebrow flex items-center gap-4">
                <span className="gold-rule" aria-hidden />
                {horse.breed.name} · {GENDER_LABELS[horse.gender]}
              </p>
            </div>
            <h1 className="animate-fade-up mt-5 text-6xl uppercase leading-[0.92] text-bone sm:text-7xl lg:text-[7.5rem]">
              {horse.name}
            </h1>
            {horse.headline && (
              <p className="animate-fade-up mt-5 max-w-2xl text-base leading-relaxed text-bone/75 md:text-lg" style={{ animationDelay: "120ms" }}>
                {horse.headline}
              </p>
            )}

            <div className="animate-fade-up mt-10 flex flex-col gap-8 border-t border-bone/15 pt-8 lg:flex-row lg:items-end lg:justify-between" style={{ animationDelay: "240ms" }}>
              <dl className="grid grid-cols-2 gap-x-10 gap-y-5 sm:grid-cols-4">
                <HeroStat label="Age" value={formatAge(horse.birthDate, now)} />
                <HeroStat label="Born" value={formatDate(horse.birthDate, "short")} />
                <HeroStat label="Height" value={cmToHands(horse.heightCm)} />
                <HeroStat label="Location" value={location} />
              </dl>
              <div className="pointer-events-auto flex flex-col gap-5 sm:flex-row sm:items-end">
                <div>
                  <p className="eyebrow">{sold ? "Status" : "Price"}</p>
                  <p className="mt-2 font-display text-4xl tracking-wide text-bone">{sold ? "Sold" : price}</p>
                </div>
                {!sold && (
                  <ButtonLink href="#contact" size="lg">
                    <MessageSquare className="size-4" strokeWidth={1.75} aria-hidden /> Contact seller
                  </ButtonLink>
                )}
              </div>
            </div>
          </div>
        </div>
        <a href="#overview" className="absolute bottom-6 left-1/2 z-20 hidden -translate-x-1/2 text-bone/50 transition-colors hover:text-gold xl:block" aria-label="Scroll to details">
          <ArrowDown className="size-5 animate-bounce" strokeWidth={1.25} />
        </a>
      </header>

      {/* ── Body ───────────────────────────────────────────────────────── */}
      <div className="container-site grid grid-cols-[minmax(0,1fr)] gap-16 py-20 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-20 lg:py-28">
        <div className="min-w-0 space-y-24">
          <section id="overview" aria-labelledby="overview-title" className="scroll-mt-28">
            <SectionTitle id="overview-title" eyebrow="The horse">About {horse.name}</SectionTitle>
            <div className="prose-hh mt-8 max-w-3xl">
              {horse.description.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            <dl className="mt-12 grid border-t border-line sm:grid-cols-2">
              {facts.map((f) => (
                <div key={f.label} className="flex items-baseline justify-between gap-6 border-b border-line py-4 sm:odd:pr-8 sm:even:pl-8">
                  <dt className="text-[0.7rem] uppercase tracking-[0.2em] text-mute">{f.label}</dt>
                  <dd className="text-right text-sm text-bone">{f.value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-mute">
              Details above are provided by the seller. Independently checked items are listed under “Verified by HorseHub”.
            </p>
            {horse.hotspots.length > 0 && (
              <div className="mt-12">
                <h3 className="eyebrow">Highlights</h3>
                <ul className="mt-5 grid gap-px bg-line sm:grid-cols-2">
                  {horse.hotspots.map((h) => (
                    <li key={h.id} className="bg-ink px-0 py-5 sm:odd:pr-8 sm:even:pl-8">
                      <p className="text-sm uppercase tracking-[0.14em] text-bone">{h.label}</p>
                      <p className="mt-2 text-sm leading-relaxed text-mute-2">{h.detail}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section id="gallery" aria-labelledby="gallery-title" className="scroll-mt-28">
            <SectionTitle id="gallery-title" eyebrow={`${gallery.length} ${gallery.length === 1 ? "photo" : "photos"}`}>Gallery</SectionTitle>
            <div className="mt-8">
              {gallery.length > 0 ? (
                <PhotoGallery photos={gallery} horseName={horse.name} />
              ) : (
                <EmptyNote icon={<Images className="size-5" strokeWidth={1.25} />}>The seller has not uploaded photos yet.</EmptyNote>
              )}
            </div>
          </section>

          <section id="videos" aria-labelledby="videos-title" className="scroll-mt-28">
            <SectionTitle id="videos-title" eyebrow={videos.length ? `${videos.length} ${videos.length === 1 ? "video" : "videos"}` : "Video"}>Videos</SectionTitle>
            <div className="mt-8">
              {videos.length > 0 ? (
                <ul className="grid gap-6 md:grid-cols-2">
                  {videos.map((v) => (
                    <li key={v.id}>
                      <video controls preload="none" poster={v.posterUrl ?? undefined} className="aspect-video w-full bg-ink-2" aria-label={v.alt ?? `${horse.name} video`}>
                        <source src={v.url} />
                      </video>
                      {v.alt && <p className="mt-2 text-xs text-mute">{v.alt}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyNote icon={<Video className="size-5" strokeWidth={1.25} />}>
                  No video has been uploaded for this horse yet. {!sold && <>You can <a href="#contact" className="text-gold underline underline-offset-4 hover:text-gold-soft">ask the seller</a> for recent footage under saddle and on the lunge.</>}
                </EmptyNote>
              )}
            </div>
          </section>

          <section id="pedigree" aria-labelledby="pedigree-title" className="scroll-mt-28">
            <SectionTitle id="pedigree-title" eyebrow="Bloodlines">Pedigree</SectionTitle>
            <VerificationNote record={verified.get("PEDIGREE")} label="pedigree" />
            <Pedigree horse={horse} />
            {horse.studbook && <p className="mt-5 text-sm text-mute-2">Registered with <span className="text-bone">{horse.studbook}</span></p>}
          </section>

          <section id="identification" aria-labelledby="identification-title" className="scroll-mt-28">
            <SectionTitle id="identification-title" eyebrow="Passport & ID">Identification</SectionTitle>
            <VerificationNote record={verified.get("IDENTITY")} label="identification" />
            <dl className="mt-8 grid border-t border-line sm:grid-cols-2">
              <IdRow label="UELN" value={horse.ueln} hint="Universal Equine Life Number" />
              <IdRow label="Microchip" value={horse.microchip && mask(horse.microchip)} hint="Partially hidden for privacy" />
              <IdRow label="Passport no." value={horse.passportNumber && mask(horse.passportNumber)} hint="Partially hidden for privacy" />
              <IdRow label="Studbook" value={horse.studbook} />
            </dl>
            {horse.documents.length > 0 && (
              <ul className="mt-8 space-y-3">
                {horse.documents.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-4 border border-line px-5 py-4">
                    <span className="flex items-center gap-3 text-sm text-bone">
                      <FileText className="size-4 text-gold" strokeWidth={1.5} aria-hidden />
                      {d.title}
                      <span className="text-xs text-mute">{DOCUMENT_TYPE_LABELS[d.type]}{d.issuedAt && ` · ${formatDate(d.issuedAt, "short")}`}</span>
                    </span>
                    <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="text-[0.7rem] uppercase tracking-[0.2em] text-bone/70 hover:text-gold">View</a>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-6 text-xs leading-relaxed text-mute">
              Always compare the passport, markings and microchip with the horse in person, ideally with your own vet.{" "}
              <Link href="/blog/equine-passports-and-ueln" className="text-bone/70 underline decoration-line-strong underline-offset-4 hover:text-gold">How to check a passport</Link>
            </p>
          </section>

          <section id="verification" aria-labelledby="verification-title" className="scroll-mt-28">
            <SectionTitle id="verification-title" eyebrow="Trust">Verified by HorseHub</SectionTitle>
            <p className="mt-6 max-w-2xl text-sm leading-relaxed text-mute-2">
              We separate what the seller tells us from what our team has independently checked against documents.
              Anything not listed as verified is seller-declared.
            </p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {(Object.keys(VERIFICATION_FIELD_LABELS) as VerificationKey[]).map((field) => {
                const v = verified.get(field);
                return (
                  <li key={field} className={cn("border px-5 py-5", v ? "border-gold/40 bg-gold/[0.04]" : "border-line")}>
                    <p className={cn("flex items-center gap-2 text-[0.72rem] uppercase tracking-[0.2em]", v ? "text-gold" : "text-mute")}>
                      {v ? <ShieldCheck className="size-4" strokeWidth={1.5} aria-hidden /> : <ShieldQuestion className="size-4" strokeWidth={1.5} aria-hidden />}
                      {VERIFICATION_FIELD_LABELS[field]}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-bone/85">{v ? v.summary : "Seller-declared — not independently verified."}</p>
                    {v?.verifiedAt && <p className="mt-2 text-xs text-mute">Checked {formatDate(v.verifiedAt, "short")}</p>}
                  </li>
                );
              })}
            </ul>
            <p className="mt-5 text-xs text-mute">
              Verification is not a veterinary examination or a guarantee. <Link href="/about#verification" className="text-bone/70 underline decoration-line-strong underline-offset-4 hover:text-gold">What we check</Link>
            </p>
          </section>
        </div>

        {/* ── Sidebar ─────────────────────────────────────────────────── */}
        <aside className="min-w-0 space-y-8 lg:self-start lg:[@media(min-height:960px)]:sticky lg:[@media(min-height:960px)]:top-28" aria-label="Seller and contact">
          <div id="contact" className="scroll-mt-28 border border-line-strong bg-ink-2/60 p-6 md:p-8">
            <p className="eyebrow">{sold ? "Status" : "Asking price"}</p>
            <p className="mt-3 font-display text-4xl tracking-wide text-bone">{sold ? "Sold" : price}</p>
            {!sold && horse.currency !== "EUR" && horse.priceEur && !horse.priceOnRequest && (
              <p className="mt-2 text-xs text-mute">≈ {formatPrice(horse.priceEur, "EUR")} at indicative rates. The seller&apos;s price in {horse.currency} applies.</p>
            )}
            <p className="mt-4 flex items-center gap-2 text-sm text-mute-2">
              <MapPin className="size-4 text-gold" strokeWidth={1.5} aria-hidden /> {location}
            </p>
            {!sold && <FavoriteButton kind="horse" id={horse.id} label={horse.name} variant="full" className="mt-6" />}
            <div className="mt-8 border-t border-line pt-8">
              {sold ? (
                <p className="text-sm leading-relaxed text-mute-2">
                  This horse has been sold. <Link href={`/horses-for-sale/breed/${horse.breed.slug}`} className="text-gold hover:underline">See other {horse.breed.name} horses</Link>.
                </p>
              ) : (
                <Suspense fallback={<ContactSellerFallback />}>
                  <ContactSeller horse={{ id: horse.id, slug: horse.slug, name: horse.name, sellerId: horse.seller.id, sellerName: horse.seller.name ?? "the seller" }} />
                </Suspense>
              )}
            </div>
          </div>

          <SellerCard seller={horse.seller} />
        </aside>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="similar-title" className="border-t border-line py-20 lg:py-28">
          <div className="container-site">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="eyebrow mb-5 flex items-center gap-4"><span className="gold-rule" aria-hidden />You may also like</p>
                <h2 id="similar-title" className="text-4xl uppercase leading-[1.05] text-bone md:text-5xl">Similar horses</h2>
              </div>
              <Link href={`/horses-for-sale/breed/${horse.breed.slug}`} className="text-[0.72rem] uppercase tracking-[0.22em] text-bone/80 hover:text-gold">
                All {horse.breed.name} horses
              </Link>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {similar.map((h) => <HorseCard key={h.id} horse={h} now={now} />)}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[0.66rem] uppercase tracking-[0.24em] text-mute-2">{label}</dt>
      <dd className="mt-1.5 text-sm text-bone md:text-base">{value}</dd>
    </div>
  );
}

function SectionTitle({ id, eyebrow, children }: { id: string; eyebrow: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="eyebrow mb-4 flex items-center gap-4"><span className="gold-rule" aria-hidden />{eyebrow}</p>
      <h2 id={id} className="text-3xl uppercase leading-tight text-bone md:text-4xl">{children}</h2>
    </div>
  );
}

function EmptyNote({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-4 border border-dashed border-line-strong px-6 py-6 text-sm leading-relaxed text-mute-2">
      <span className="mt-0.5 text-gold" aria-hidden>{icon}</span>
      <span>{children}</span>
    </p>
  );
}

function VerificationNote({ record, label }: { record?: { summary: string }; label: string }) {
  return record ? (
    <p className="mt-6 inline-flex items-center gap-2 border border-gold/40 px-3 py-1.5 text-xs text-gold">
      <ShieldCheck className="size-3.5" strokeWidth={1.5} aria-hidden /> Verified by HorseHub — {record.summary}
    </p>
  ) : (
    <p className="mt-6 inline-flex items-center gap-2 border border-line-strong px-3 py-1.5 text-xs text-mute-2">
      <ShieldQuestion className="size-3.5" strokeWidth={1.5} aria-hidden /> Seller-declared {label} — not independently verified
    </p>
  );
}

function IdRow({ label, value, hint }: { label: string; value: string | null | undefined; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-4 sm:odd:pr-8 sm:even:pl-8">
      <dt className="text-[0.7rem] uppercase tracking-[0.2em] text-mute">
        {label}
        {hint && value && <span className="mt-1 block text-[0.62rem] normal-case tracking-normal text-mute">{hint}</span>}
      </dt>
      <dd className="font-mono text-sm text-bone">{value ?? <span className="font-sans text-mute">Not provided</span>}</dd>
    </div>
  );
}

function Pedigree({ horse }: { horse: HorseDetailData }) {
  if (!horse.sire && !horse.dam) {
    return <p className="mt-8 text-sm text-mute-2">The seller has not provided pedigree information.</p>;
  }
  const cell = "border border-line px-5 py-4";
  return (
    <div className="mt-8 grid gap-3 md:grid-cols-[1fr_1.2fr_1.2fr]" role="group" aria-label={`Pedigree of ${horse.name}`}>
      <div className={cn(cell, "flex flex-col justify-center border-gold/40 md:row-span-2")}>
        <p className="text-[0.66rem] uppercase tracking-[0.22em] text-gold">Horse</p>
        <p className="mt-1.5 font-display text-xl uppercase tracking-wide text-bone">{horse.name}</p>
      </div>
      <div className={cn(cell, "md:col-start-2")}>
        <p className="text-[0.66rem] uppercase tracking-[0.22em] text-mute">Sire</p>
        <p className="mt-1.5 text-bone">{horse.sire ?? "Unknown"}</p>
      </div>
      <div className={cn(cell, "border-dashed text-mute md:col-start-3")}>
        <p className="text-[0.66rem] uppercase tracking-[0.22em]">Sire line</p>
        <p className="mt-1.5 text-sm">Ask the seller for the full pedigree</p>
      </div>
      <div className={cn(cell, "md:col-start-2")}>
        <p className="text-[0.66rem] uppercase tracking-[0.22em] text-mute">Dam</p>
        <p className="mt-1.5 text-bone">{horse.dam ?? "Unknown"}</p>
      </div>
      <div className={cn(cell, "md:col-start-3")}>
        <p className="text-[0.66rem] uppercase tracking-[0.22em] text-mute">Dam sire</p>
        <p className="mt-1.5 text-bone">{horse.damSire ?? "Unknown"}</p>
      </div>
    </div>
  );
}

function SellerCard({ seller }: { seller: HorseDetailData["seller"] }) {
  const typeLabel = seller.sellerType ? SELLER_TYPE_LABELS[seller.sellerType] : "Seller";
  return (
    <section aria-labelledby="seller-title" className="border border-line p-6 md:p-8">
      <p className="eyebrow">Offered by</p>
      <div className="mt-5 flex items-center gap-4">
        <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden border border-line-strong bg-ink-3 font-display text-xl text-gold">
          {seller.image ? <Image src={seller.image} alt="" fill sizes="56px" className="object-cover" /> : (seller.name ?? "?").charAt(0)}
        </div>
        <div className="min-w-0">
          <h2 id="seller-title" className="truncate text-xl uppercase tracking-wide text-bone">{seller.name}</h2>
          <p className="text-xs text-mute">{typeLabel}</p>
        </div>
      </div>
      <VerifiedSellerBadge status={seller.verificationStatus} className="mt-5" />
      <ul className="mt-6 space-y-3 text-sm text-mute-2">
        {(seller.city || seller.country) && (
          <li className="flex items-center gap-3"><Globe2 className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{[seller.city, seller.country?.name].filter(Boolean).join(", ")}</li>
        )}
        {seller.languages.length > 0 && (
          <li className="flex items-center gap-3"><Languages className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{seller.languages.join(", ")}</li>
        )}
        <li className="flex items-center gap-3"><CalendarDays className="size-4 text-gold" strokeWidth={1.5} aria-hidden />On HorseHub since {seller.createdAt.getUTCFullYear()}</li>
        <li className="flex items-center gap-3"><Ruler className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{seller._count.horses} {seller._count.horses === 1 ? "horse" : "horses"} for sale</li>
      </ul>
      {seller.slug && (
        <ButtonLink href={`/sellers/${seller.slug}`} variant="outline" size="sm" className="mt-7 w-full">
          <BadgeCheck className="size-4" strokeWidth={1.5} aria-hidden /> View seller profile
        </ButtonLink>
      )}
    </section>
  );
}

function ProductJsonLd({ horse, cover }: { horse: HorseDetailData; cover: string }) {
  const images = horse.media.filter((m) => m.type === "IMAGE").map((m) => absoluteUrl(m.url));
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${horse.name} — ${horse.breed.name} ${GENDER_LABELS[horse.gender].toLowerCase()}`,
    description: horse.headline ?? horse.description.slice(0, 300),
    image: images.length ? images : [absoluteUrl(cover)],
    category: "Horses",
    brand: { "@type": "Brand", name: horse.breed.name },
    url: absoluteUrl(`/horses/${horse.slug}`),
    ...(horse.ueln ? { productID: `UELN:${horse.ueln}` } : {}),
  };
  if (!horse.priceOnRequest && horse.priceAmount != null) {
    data.offers = {
      "@type": "Offer",
      price: (horse.priceAmount / 100).toFixed(0),
      priceCurrency: horse.currency,
      availability: horse.status === "SOLD" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/UsedCondition",
      url: absoluteUrl(`/horses/${horse.slug}`),
      seller: { "@type": "Organization", name: horse.seller.name ?? siteConfig.name },
      areaServed: horse.country.name,
    };
  }
  return <JsonLd data={data} />;
}

export function HorseDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading horse">
      <div className="flex min-h-svh flex-col justify-end bg-ink-2 pb-14">
        <div className="container-site animate-pulse space-y-6">
          <div className="h-3 w-48 bg-ink-3" />
          <div className="h-24 w-2/3 bg-ink-3" />
          <div className="h-4 w-1/2 bg-ink-3" />
          <div className="h-16 w-full max-w-3xl bg-ink-3" />
        </div>
      </div>
    </div>
  );
}
