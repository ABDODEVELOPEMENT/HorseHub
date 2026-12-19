import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, Check, Circle, Sparkles } from "lucide-react";
import { ListingForm } from "@/components/listings/listing-form";
import { ListingStatusActions } from "@/components/listings/listing-status-actions";
import { MediaManager } from "@/components/listings/media-manager";
import { HotspotEditor } from "@/components/listings/hotspot-editor";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { FormMessage } from "@/components/forms/field";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/badges";
import { isFeatured } from "@/lib/data/horses";
import { checkoutAvailable } from "@/lib/integrations/stripe";
import { storageProvider } from "@/lib/integrations/media-storage";
import { formatDate, formatNumber } from "@/lib/format";
import { getListingForEdit, getListingFormOptions, LISTING_STATUS_LABEL, sellerPlan } from "@/lib/listings";
import { requireAccount } from "@/lib/session";
import type { ListingInput } from "@/lib/validation/listing";
import { cn } from "@/lib/cn";
import { startFeaturedCheckoutAction } from "../../actions";

export const metadata: Metadata = { title: "Edit listing", robots: { index: false, follow: false } };

type Params = PageProps<"/dashboard/listings/[id]/edit">;

export default function EditListingPage({ params, searchParams }: Params) {
  return (
    <Suspense fallback={<div className="h-[70rem] animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading listing" />}>
      <EditListing params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const STATUS_GUIDANCE: Record<string, string> = {
  DRAFT: "Private draft. Add at least one photo, then submit it.",
  PENDING_REVIEW: "Waiting for review by our team, usually within one working day. You can keep editing meanwhile.",
  ACTIVE: "Live on HorseHub. Changes appear on the public page as soon as you save.",
  REJECTED: "Our team asked for changes before this listing can go live.",
  SOLD: "Marked as sold. The page stays reachable for old links but is hidden from search.",
  ARCHIVED: "Archived and hidden from the public. Restore it as a draft to edit or republish.",
};

async function EditListing({ params, searchParams }: Pick<Params, "params" | "searchParams">) {
  const { id } = await params;
  const user = await requireAccount(`/dashboard/listings/${id}/edit`);
  if (!user.isSeller) return <BecomeSellerCard />;

  const [horse, options, plan, sp] = await Promise.all([getListingForEdit(id, user.id), getListingFormOptions(user.id), sellerPlan(user.id), searchParams]);
  if (!horse) notFound();

  const photos = horse.media.filter((m) => m.type === "IMAGE");
  const cover = photos[0];
  const views = horse.dailyStats.reduce((a, s) => a + s.views, 0);
  const inquiries = horse.dailyStats.reduce((a, s) => a + s.inquiries, 0);
  const isPublic = horse.status === "ACTIVE" || horse.status === "SOLD";
  const featured = horse.status === "ACTIVE" && isFeatured(horse);

  const defaults: ListingInput = {
    name: horse.name,
    headline: horse.headline ?? "",
    description: horse.description,
    breedId: horse.breedId,
    gender: horse.gender,
    birthDate: horse.birthDate.toISOString().slice(0, 10),
    heightCm: String(horse.heightCm),
    color: horse.color ?? "",
    trainingLevel: horse.trainingLevel,
    disciplineIds: horse.disciplines.map((d) => d.id),
    priceOnRequest: horse.priceOnRequest,
    price: horse.priceAmount === null ? "" : String(Math.round(horse.priceAmount / 100)),
    currency: horse.currency,
    countryId: horse.countryId,
    city: horse.city ?? "",
    stableId: horse.stableId ?? "",
    sire: horse.sire ?? "",
    dam: horse.dam ?? "",
    damSire: horse.damSire ?? "",
    studbook: horse.studbook ?? "",
    ueln: horse.ueln ?? "",
    microchip: horse.microchip ?? "",
    passportNumber: horse.passportNumber ?? "",
  };

  const checklist = [
    { done: true, label: "Details and description" },
    { done: photos.length > 0, label: photos.length > 0 ? `${photos.length} ${photos.length === 1 ? "photo" : "photos"}` : "At least one photo" },
    { done: horse.hotspots.length > 0, label: "Photo highlights (optional)" },
    { done: horse.media.some((m) => m.type === "VIDEO"), label: "A video (optional)" },
  ];

  return (
    <>
      <Link href="/dashboard/listings" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />All listings
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <h1 className="text-5xl uppercase leading-none text-bone">{horse.name}</h1>
        <Pill className={cn(horse.status === "ACTIVE" && "border-gold/60 text-gold", horse.status === "REJECTED" && "border-red-400/60 text-red-200")}>
          {LISTING_STATUS_LABEL[horse.status]}
        </Pill>
        {isPublic && (
          <Link href={`/horses/${horse.slug}`} className="inline-flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
            View public page <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <p className="mt-4 text-sm text-mute-2">{STATUS_GUIDANCE[horse.status]}</p>

      <div className="mt-6 space-y-3">
        {sp.created === "1" && <FormMessage kind="success">Draft saved. Now add photos — the first one becomes the cover.</FormMessage>}
        {sp.checkout === "unavailable" && <FormMessage kind="error">Online payment isn&apos;t enabled yet, so listings can&apos;t be featured today.</FormMessage>}
        {sp.checkout === "error" && <FormMessage kind="error">We couldn&apos;t start the payment. Please try again in a moment.</FormMessage>}
        {horse.status === "REJECTED" && horse.rejectionReason && <FormMessage kind="error">Reviewer note: {horse.rejectionReason}</FormMessage>}
      </div>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-20">
          <section id="media" aria-labelledby="media-title" className="scroll-mt-28">
            <h2 id="media-title" className="text-3xl uppercase text-bone">Photos & videos</h2>
            <div className="mt-8">
              <MediaManager
                ownerId={horse.id}
                storage={storageProvider()}
                limits={{ photos: plan.limits.photosPerListing, videos: plan.limits.videosPerListing, planName: plan.name }}
                media={horse.media.map((m) => ({ id: m.id, type: m.type, url: m.url, alt: m.alt, width: m.width, height: m.height, posterUrl: m.posterUrl, durationSec: m.durationSec }))}
              />
            </div>
          </section>

          <section id="highlights" aria-labelledby="highlights-title" className="scroll-mt-28">
            <h2 id="highlights-title" className="text-3xl uppercase text-bone">Photo highlights</h2>
            <div className="mt-8">
              <HotspotEditor
                key={cover?.id ?? "none"}
                horseId={horse.id}
                cover={cover?.width && cover.height ? { url: cover.url, width: cover.width, height: cover.height, alt: cover.alt ?? horse.name } : null}
                initial={horse.hotspots.map((h) => ({ x: h.x, y: h.y, label: h.label, detail: h.detail }))}
              />
            </div>
          </section>

          <section id="details" aria-labelledby="details-title" className="scroll-mt-28">
            <h2 id="details-title" className="text-3xl uppercase text-bone">Details</h2>
            <div className="mt-8">
              <ListingForm mode="edit" horseId={horse.id} defaults={defaults} options={options} disabled={horse.status === "ARCHIVED"} />
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start" aria-label="Publishing">
          <div className="border border-line-strong bg-ink-2/60 p-6">
            <h2 className="eyebrow">Publishing</h2>
            <ul className="mt-5 space-y-2.5 text-sm">
              {checklist.map((c) => (
                <li key={c.label} className={cn("flex items-center gap-2.5", c.done ? "text-bone" : "text-mute-2")}>
                  {c.done ? <Check className="size-4 text-gold" aria-hidden /> : <Circle className="size-4 text-mute" strokeWidth={1.5} aria-hidden />}
                  {c.label}
                </li>
              ))}
            </ul>
            <div className="mt-6 border-t border-line pt-6">
              <ListingStatusActions
                horseId={horse.id}
                status={horse.status}
                publishesImmediately={user.verificationStatus === "VERIFIED"}
                canSubmit={photos.length > 0}
              />
            </div>
            {(horse.status === "DRAFT" || horse.status === "REJECTED") && user.verificationStatus !== "VERIFIED" && (
              <p className="mt-4 text-xs leading-relaxed text-mute">New sellers&apos; listings are reviewed before going live. Verified sellers publish instantly.</p>
            )}
          </div>

          {horse.status === "ACTIVE" && (
            <div className="border border-line p-6">
              <h2 className="eyebrow flex items-center gap-2"><Sparkles className="size-3.5" aria-hidden />Featured</h2>
              {featured ? (
                <p className="mt-4 text-sm text-bone">Featured until {formatDate(horse.featuredUntil!, "short")}.</p>
              ) : checkoutAvailable("FEATURED") ? (
                <form action={startFeaturedCheckoutAction} className="mt-4 space-y-3">
                  <input type="hidden" name="horseId" value={horse.id} />
                  <p className="text-sm text-mute-2">Top of search, on the homepage and a featured badge for 30 days.</p>
                  <Button type="submit" size="sm" className="w-full">Feature for $19</Button>
                </form>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-mute-2">Featuring a listing ($19 for 30 days) becomes available once online payment is enabled.</p>
              )}
            </div>
          )}

          <dl className="grid grid-cols-3 gap-px border border-line bg-line text-center">
            {[["Views", views], ["Inquiries", inquiries], ["Chats", horse._count.conversations]].map(([label, value]) => (
              <div key={label} className="bg-ink px-2 py-4">
                <dt className="text-[0.6rem] uppercase tracking-[0.2em] text-mute">{label}</dt>
                <dd className="mt-1 font-display text-2xl text-bone">{formatNumber(Number(value))}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-mute">Views and inquiries over the last 30 days.</p>
        </aside>
      </div>
    </>
  );
}
