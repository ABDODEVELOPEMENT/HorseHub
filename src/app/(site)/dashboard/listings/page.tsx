import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Eye, ImageOff, Heart, MessageSquare, Plus, Sparkles } from "lucide-react";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { FormMessage } from "@/components/forms/field";
import { ButtonLink } from "@/components/ui/button";
import { Pill } from "@/components/ui/badges";
import { db } from "@/lib/db";
import { isFeatured } from "@/lib/data/horses";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL, listingSlotQuota } from "@/lib/listings";
import { requireAccount } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Your listings", robots: { index: false, follow: false } };

export default function ListingsPage({ searchParams }: PageProps<"/dashboard/listings">) {
  return (
    <Suspense fallback={<ListingsSkeleton />}>
      <Listings searchParams={searchParams} />
    </Suspense>
  );
}

async function Listings({ searchParams }: { searchParams: PageProps<"/dashboard/listings">["searchParams"] }) {
  const user = await requireAccount("/dashboard/listings");
  const { deleted } = await searchParams;

  if (!user.isSeller) {
    return (
      <>
        <h1 className="text-5xl uppercase leading-none text-bone">Sell a horse</h1>
        <BecomeSellerCard />
      </>
    );
  }

  const [listings, slots] = await Promise.all([
    db.horse.findMany({
      where: { sellerId: user.id },
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true, name: true, slug: true, status: true, priceAmount: true, currency: true, priceOnRequest: true, updatedAt: true,
        viewCount: true, featuredUntil: true, rejectionReason: true,
        breed: { select: { name: true } },
        media: { where: { type: "IMAGE" }, orderBy: { position: "asc" }, take: 1, select: { url: true } },
        _count: { select: { conversations: true, favorites: true } },
      },
    }),
    listingSlotQuota(user.id),
  ]);

  return (
    <>
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-5xl uppercase leading-none text-bone">Your listings</h1>
          <p className="mt-4 text-sm text-mute-2">
            {slots.limit === null
              ? `${slots.used} live or in review · unlimited on the ${slots.plan.name} plan`
              : `${slots.used} of ${slots.limit} live or in-review ${slots.limit === 1 ? "listing" : "listings"} on the ${slots.plan.name} plan`}
            {slots.plan.id === "FREE" && <> · <Link href="/pricing" className="text-bone underline decoration-line-strong underline-offset-4 hover:text-gold">Compare plans</Link></>}
          </p>
        </div>
        <ButtonLink href="/dashboard/listings/new"><Plus className="size-4" strokeWidth={1.75} aria-hidden />New listing</ButtonLink>
      </header>

      {deleted === "1" && <FormMessage kind="success" className="mt-8">The listing was deleted.</FormMessage>}

      {listings.length === 0 ? (
        <div className="mt-12 flex flex-col items-center border border-dashed border-line-strong px-6 py-20 text-center">
          <ImageOff className="size-8 text-gold" strokeWidth={1.25} aria-hidden />
          <h2 className="mt-6 text-2xl uppercase text-bone">No listings yet</h2>
          <p className="mt-3 max-w-md text-sm text-mute-2">Start with the details, then add photos. Your listing stays a private draft until you submit it.</p>
          <ButtonLink href="/dashboard/listings/new" variant="outline" className="mt-8">Create your first listing</ButtonLink>
        </div>
      ) : (
        <ul className="mt-12 divide-y divide-line border-y border-line">
          {listings.map((h) => {
            const featured = h.status === "ACTIVE" && isFeatured(h);
            return (
              <li key={h.id} className="grid grid-cols-[5.5rem_1fr] gap-5 py-5 sm:grid-cols-[7rem_1fr_auto] sm:items-center">
                <Link href={`/dashboard/listings/${h.id}/edit`} className="relative block aspect-[4/3] overflow-hidden bg-ink-2" tabIndex={-1} aria-hidden>
                  {h.media[0] ? <Image src={h.media[0].url} alt="" fill sizes="112px" quality={70} className="object-cover" /> : <ImageOff className="absolute inset-0 m-auto size-5 text-mute" strokeWidth={1.25} />}
                </Link>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="truncate text-xl uppercase tracking-wide text-bone">
                      <Link href={`/dashboard/listings/${h.id}/edit`} className="hover:text-gold">{h.name}</Link>
                    </h2>
                    <Pill className={cn(h.status === "ACTIVE" && "border-gold/60 text-gold", h.status === "REJECTED" && "border-red-400/60 text-red-200")}>{LISTING_STATUS_LABEL[h.status]}</Pill>
                    {featured && <span className="inline-flex items-center gap-1 text-[0.62rem] uppercase tracking-[0.2em] text-gold"><Sparkles className="size-3" aria-hidden />Featured</span>}
                  </div>
                  <p className="mt-1.5 text-sm text-mute-2">
                    {h.breed.name} · {formatPrice(h.priceAmount, h.currency, { onRequest: h.priceOnRequest })} · Updated {formatDate(h.updatedAt, "short")}
                  </p>
                  {h.status === "REJECTED" && h.rejectionReason && <p className="mt-2 text-xs text-red-200">{h.rejectionReason}</p>}
                  <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute">
                    <span className="inline-flex items-center gap-1.5"><Eye className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(h.viewCount)} {h.viewCount === 1 ? "view" : "views"}</span>
                    <span className="inline-flex items-center gap-1.5"><MessageSquare className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(h._count.conversations)} {h._count.conversations === 1 ? "conversation" : "conversations"}</span>
                    <span className="inline-flex items-center gap-1.5"><Heart className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(h._count.favorites)} saved</span>
                  </p>
                </div>
                <div className="col-span-2 flex gap-3 sm:col-span-1">
                  <ButtonLink href={`/dashboard/listings/${h.id}/edit`} variant="outline" size="sm">Edit</ButtonLink>
                  {(h.status === "ACTIVE" || h.status === "SOLD") && <ButtonLink href={`/horses/${h.slug}`} variant="ghost" size="sm">View</ButtonLink>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ListingsSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading listings">
      <div className="h-12 w-72 bg-ink-2" />
      {[0, 1, 2].map((i) => <div key={i} className="h-24 bg-ink-2" />)}
    </div>
  );
}
