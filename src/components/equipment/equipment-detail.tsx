import Link from "next/link";
import { Suspense } from "react";
import { BadgeCheck, CalendarDays, Globe2, Info, MapPin } from "lucide-react";
import { PhotoGallery, type GalleryPhoto } from "@/components/horse/gallery";
import { ContactSellerFallback } from "@/components/horse/contact-seller";
import { FavoriteButton } from "@/components/favorites/favorites";
import { ViewTracker } from "@/components/horse/view-tracker";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { Pill, VerifiedSellerBadge } from "@/components/ui/badges";
import { JsonLd } from "@/components/seo/json-ld";
import { EquipmentCard } from "./equipment-card";
import { EquipmentContact } from "./equipment-contact";
import { getRelatedEquipment, type EquipmentDetail } from "@/lib/data/equipment";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS, SELLER_TYPE_LABELS } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";
import { absoluteUrl, siteConfig } from "@/lib/seo";
import { photoCredit } from "@/lib/photo-credits";

const CONDITION_SCHEMA: Record<string, string> = {
  NEW: "https://schema.org/NewCondition",
  LIKE_NEW: "https://schema.org/UsedCondition",
  GOOD: "https://schema.org/UsedCondition",
  FAIR: "https://schema.org/UsedCondition",
};

export async function EquipmentDetailView({ item }: { item: EquipmentDetail }) {
  const sold = item.status === "SOLD";
  const info = EQUIPMENT_CATEGORY_INFO[item.category];
  const related = await getRelatedEquipment({ id: item.id, category: item.category });
  const location = [item.city, item.country.name].filter(Boolean).join(", ");
  const crumbs = [
    { name: "Equipment", href: "/equipment" },
    { name: info.label, href: `/equipment?category=${info.slug}` },
    { name: item.title, href: `/equipment/${item.slug}` },
  ];
  const gallery: GalleryPhoto[] = item.media
    .filter((m) => m.width && m.height)
    .map((m) => {
      const fallback = m.url.startsWith("/images/") ? photoCredit(m.url.split("/").pop()!.replace(/\.\w+$/, "")) : null;
      return {
        id: m.id, url: m.url, alt: m.alt ?? item.title, width: m.width!, height: m.height!,
        credit: m.credit ?? fallback?.credit ?? null, creditUrl: m.creditUrl ?? fallback?.url ?? null,
      };
    });
  const facts: [string, string][] = [
    ["Category", info.label],
    ["Condition", ITEM_CONDITION_LABELS[item.condition]],
    ...(item.brand ? [["Brand", item.brand] as [string, string]] : []),
    ...(item.size ? [["Size", item.size] as [string, string]] : []),
    ...(item.disciplines.length ? [["Suited to", item.disciplines.map((d) => d.name).join(", ")] as [string, string]] : []),
    ["Location", location],
    ["Listed", formatDate(item.publishedAt ?? item.createdAt, "short")],
  ];

  return (
    <article>
      {!sold && <ViewTracker kind="equipment" horseId={item.id} />}
      <ProductJsonLd item={item} />

      <div className="container-site pb-20 pt-32 md:pt-40">
        <Breadcrumbs items={crumbs} />
        <header className="mt-8 max-w-4xl">
          <p className="eyebrow flex items-center gap-4"><span className="gold-rule" aria-hidden />{info.label}</p>
          <h1 className="mt-5 text-4xl uppercase leading-[1.05] text-bone md:text-6xl">{item.title}</h1>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Pill>{ITEM_CONDITION_LABELS[item.condition]}</Pill>
            {sold && <Pill className="border-gold/60 text-gold">Sold</Pill>}
            <span className="flex items-center gap-2 text-sm text-mute-2"><MapPin className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{location}</span>
          </div>
        </header>

        <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-16">
            {gallery.length > 0 && <PhotoGallery photos={gallery} horseName={item.title} />}

            <section aria-labelledby="eq-about">
              <h2 id="eq-about" className="text-3xl uppercase text-bone">About this item</h2>
              <div className="mt-6 max-w-3xl space-y-4 text-[0.95rem] leading-relaxed text-bone/80">
                {item.description.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
              </div>
            </section>

            <section aria-labelledby="eq-facts">
              <h2 id="eq-facts" className="text-3xl uppercase text-bone">Details</h2>
              <dl className="mt-6 grid gap-px border border-line bg-line sm:grid-cols-2">
                {facts.map(([k, v]) => (
                  <div key={k} className="bg-ink px-5 py-4">
                    <dt className="text-[0.66rem] uppercase tracking-[0.22em] text-mute">{k}</dt>
                    <dd className="mt-1.5 text-bone">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-mute">
                <Info className="mt-0.5 size-3.5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
                All details are declared by the seller. HorseHub does not inspect equipment — check the item, its size and any safety labels before you pay.
              </p>
            </section>
          </div>

          <aside className="space-y-8 lg:sticky lg:top-28 lg:self-start" aria-label="Price and seller">
            <div id="contact" className="scroll-mt-28 border border-line-strong bg-ink-2/60 p-6 md:p-8">
              <p className="eyebrow">{sold ? "Status" : "Asking price"}</p>
              <p className="mt-3 font-display text-4xl tracking-wide text-bone">{sold ? "Sold" : formatPrice(item.priceAmount, item.currency)}</p>
              {!sold && item.currency !== "EUR" && (
                <p className="mt-2 text-xs text-mute">≈ {formatPrice(item.priceEur, "EUR")} at indicative rates. The seller&apos;s price in {item.currency} applies.</p>
              )}
              {!sold && <FavoriteButton kind="equipment" id={item.id} label={item.title} variant="full" className="mt-6" />}
              <div className="mt-8 border-t border-line pt-8">
                {sold ? (
                  <p className="text-sm leading-relaxed text-mute-2">
                    This item has been sold. <Link href={`/equipment?category=${info.slug}`} className="text-gold hover:underline">See other {info.label.toLowerCase()}</Link>.
                  </p>
                ) : (
                  <Suspense fallback={<ContactSellerFallback />}>
                    <EquipmentContact item={{ id: item.id, slug: item.slug, title: item.title, sellerId: item.seller.id, sellerName: item.seller.name ?? "the seller" }} />
                  </Suspense>
                )}
              </div>
            </div>

            <section aria-labelledby="eq-seller" className="border border-line p-6 md:p-8">
              <p className="eyebrow">Offered by</p>
              <h2 id="eq-seller" className="mt-4 truncate text-xl uppercase tracking-wide text-bone">{item.seller.name}</h2>
              <p className="text-xs text-mute">{item.seller.sellerType ? SELLER_TYPE_LABELS[item.seller.sellerType] : "Seller"}</p>
              <VerifiedSellerBadge status={item.seller.verificationStatus} className="mt-5" />
              <ul className="mt-6 space-y-3 text-sm text-mute-2">
                {(item.seller.city || item.seller.country) && (
                  <li className="flex items-center gap-3"><Globe2 className="size-4 text-gold" strokeWidth={1.5} aria-hidden />{[item.seller.city, item.seller.country?.name].filter(Boolean).join(", ")}</li>
                )}
                <li className="flex items-center gap-3"><CalendarDays className="size-4 text-gold" strokeWidth={1.5} aria-hidden />On HorseHub since {item.seller.createdAt.getUTCFullYear()}</li>
              </ul>
              {item.seller.slug && (
                <ButtonLink href={`/sellers/${item.seller.slug}`} variant="outline" size="sm" className="mt-7 w-full">
                  <BadgeCheck className="size-4" strokeWidth={1.5} aria-hidden /> View seller profile
                </ButtonLink>
              )}
            </section>
          </aside>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="eq-related" className="border-t border-line py-20 lg:py-28">
          <div className="container-site">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <h2 id="eq-related" className="text-4xl uppercase leading-[1.05] text-bone md:text-5xl">More {info.label.toLowerCase()}</h2>
              <Link href={`/equipment?category=${info.slug}`} className="text-[0.72rem] uppercase tracking-[0.22em] text-bone/80 hover:text-gold">See all</Link>
            </div>
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => <EquipmentCard key={r.id} item={r} />)}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}

function ProductJsonLd({ item }: { item: EquipmentDetail }) {
  const url = absoluteUrl(`/equipment/${item.slug}`);
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: item.title,
    description: item.description.slice(0, 300),
    image: item.media.map((m) => absoluteUrl(m.url)),
    category: EQUIPMENT_CATEGORY_INFO[item.category].label,
    ...(item.brand ? { brand: { "@type": "Brand", name: item.brand } } : {}),
    url,
    offers: {
      "@type": "Offer",
      price: (item.priceAmount / 100).toFixed(0),
      priceCurrency: item.currency,
      availability: item.status === "SOLD" ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
      itemCondition: CONDITION_SCHEMA[item.condition],
      url,
      seller: { "@type": "Organization", name: item.seller.name ?? siteConfig.name },
      areaServed: item.country.name,
    },
  };
  return <JsonLd data={data} />;
}

export function EquipmentDetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading item" className="container-site animate-pulse pb-20 pt-32 md:pt-40">
      <div className="h-4 w-60 bg-ink-2" />
      <div className="mt-8 h-16 w-3/4 bg-ink-2" />
      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="aspect-[4/3] bg-ink-2" />
        <div className="h-96 bg-ink-2" />
      </div>
    </div>
  );
}
