import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarDays, Globe2, Languages, Star, Store } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { HorseCard, HorseCardSkeleton } from "@/components/horse/horse-card";
import { VerifiedSellerBadge } from "@/components/ui/badges";
import { EmptyState } from "@/components/ui/empty-state";
import { JsonLd } from "@/components/seo/json-ld";
import { SellerReport } from "@/components/reports/seller-report";
import { getSellerBySlug } from "@/lib/data/sellers";
import { referenceNow } from "@/lib/data/time";
import { SELLER_TYPE_LABELS } from "@/lib/domain";
import { formatDate } from "@/lib/format";
import { absoluteUrl, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/sellers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const seller = await getSellerBySlug(slug);
  if (!seller) return { title: "Seller not found", robots: { index: false, follow: true } };
  const type = seller.sellerType ? SELLER_TYPE_LABELS[seller.sellerType] : "Seller";
  const place = [seller.city, seller.country?.name].filter(Boolean).join(", ");
  return pageMetadata({
    title: `${seller.name} — ${type}${place ? ` in ${place}` : ""}`,
    description: `${seller.horses.length} ${seller.horses.length === 1 ? "horse" : "horses"} for sale from ${seller.name}. ${seller.bio ?? ""}`.slice(0, 300),
    path: `/sellers/${seller.slug}`,
    image: seller.coverImage ?? seller.horses[0]?.media[0]?.url,
    // A profile with no listings and no bio would be a thin page.
    noIndex: seller.horses.length === 0 && !seller.bio,
  });
}

export default function SellerPage({ params }: PageProps<"/sellers/[slug]">) {
  return (
    <Suspense fallback={<SellerFallback />}>
      <SellerContent params={params} />
    </Suspense>
  );
}

async function SellerContent({ params }: { params: PageProps<"/sellers/[slug]">["params"] }) {
  const { slug } = await params;
  const [seller, now] = await Promise.all([getSellerBySlug(slug), referenceNow()]);
  if (!seller) notFound();

  const type = seller.sellerType ? SELLER_TYPE_LABELS[seller.sellerType] : "Seller";
  const place = [seller.city, seller.country?.name].filter(Boolean).join(", ");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: seller.name,
          url: absoluteUrl(`/sellers/${seller.slug}`),
          ...(seller.website ? { sameAs: [seller.website] } : {}),
          ...(place ? { address: { "@type": "PostalAddress", addressLocality: seller.city, addressCountry: seller.country?.name } } : {}),
          ...(seller.avgRating && seller.reviewsReceived.length
            ? { aggregateRating: { "@type": "AggregateRating", ratingValue: seller.avgRating.toFixed(1), reviewCount: seller.reviewsReceived.length } }
            : {}),
        }}
      />
      <PageHero
        eyebrow={type}
        title={seller.name ?? "Seller"}
        description={seller.bio ?? undefined}
        image={seller.coverImage ?? seller.horses[0]?.media[0]?.url}
        breadcrumbs={[
          { name: "Horses for sale", href: "/horses-for-sale" },
          { name: seller.name ?? "Seller", href: `/sellers/${seller.slug}` },
        ]}
      >
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-mute-2">
          <VerifiedSellerBadge status={seller.verificationStatus} />
          {place && <span className="flex items-center gap-2"><Globe2 className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{place}</span>}
          {seller.languages.length > 0 && <span className="flex items-center gap-2"><Languages className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{seller.languages.join(", ")}</span>}
          <span className="flex items-center gap-2"><CalendarDays className="size-4 text-gold" strokeWidth={1.5} aria-hidden />Member since {seller.createdAt.getUTCFullYear()}</span>
          {seller.avgRating !== null && (
            <span className="flex items-center gap-2"><Star className="size-4 fill-gold text-gold" strokeWidth={1.5} aria-hidden />{seller.avgRating.toFixed(1)} ({seller.reviewsReceived.length})</span>
          )}
        </div>
      </PageHero>

      <div className="container-site space-y-24 py-16 md:py-24">
        <section aria-labelledby="listings-title">
          <h2 id="listings-title" className="text-3xl uppercase text-bone md:text-4xl">
            Horses for sale <span className="text-mute">({seller.horses.length})</span>
          </h2>
          <div className="mt-10">
            {seller.horses.length > 0 ? (
              <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
                {seller.horses.map((h) => <HorseCard key={h.id} horse={h} now={now} />)}
              </div>
            ) : (
              <EmptyState icon={Store} title="No horses listed right now" description={`${seller.name} has no horses for sale at the moment.`} action={{ href: "/horses-for-sale", label: "Browse all horses" }} />
            )}
          </div>
        </section>

        {seller.stables.length > 0 && (
          <section aria-labelledby="stables-title">
            <h2 id="stables-title" className="eyebrow">Stables</h2>
            <ul className="mt-5 flex flex-wrap gap-3">
              {seller.stables.map((s) => (
                <li key={s.slug}>
                  <Link href={`/stables#${s.slug}`} className="inline-flex flex-col border border-line-strong px-5 py-4 hover:border-gold">
                    <span className="text-bone">{s.name}</span>
                    {s.tagline && <span className="mt-1 text-xs text-mute">{s.tagline}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="reviews-title">
          <h2 id="reviews-title" className="text-3xl uppercase text-bone md:text-4xl">Buyer reviews</h2>
          {seller.reviewsReceived.length > 0 ? (
            <ul className="mt-10 grid gap-6 md:grid-cols-2">
              {seller.reviewsReceived.map((r) => (
                <li key={r.id} className="border border-line p-7">
                  <p className="flex gap-1" aria-label={`${r.rating} out of 5`}>
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star key={i} className={i < r.rating ? "size-4 fill-gold text-gold" : "size-4 text-line-strong"} strokeWidth={1.5} aria-hidden />
                    ))}
                  </p>
                  <h3 className="mt-4 text-lg text-bone">{r.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-mute-2">{r.body}</p>
                  <p className="mt-5 text-xs text-mute">{r.author.name} · {formatDate(r.createdAt, "short")}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-sm text-mute-2">No reviews yet.</p>
          )}
          <p className="mt-6 text-xs text-mute">Reviews are checked by HorseHub staff before they appear. They reflect personal experience, not a HorseHub endorsement.</p>
        </section>

        <Suspense fallback={null}>
          <SellerReport sellerId={seller.id} sellerName={seller.name ?? "this seller"} />
        </Suspense>
      </div>
    </>
  );
}

function SellerFallback() {
  return (
    <>
      <div className="border-b border-line pb-14 pt-36 md:pt-44">
        <div className="container-site animate-pulse space-y-6">
          <div className="h-3 w-40 bg-ink-3" />
          <div className="h-14 w-2/3 bg-ink-2" />
          <div className="h-4 w-1/2 bg-ink-2" />
        </div>
      </div>
      <div className="container-site grid gap-6 py-16 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <HorseCardSkeleton key={i} />)}
      </div>
    </>
  );
}
