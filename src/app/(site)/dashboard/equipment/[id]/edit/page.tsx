import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, Check, Circle } from "lucide-react";
import { EquipmentForm } from "@/components/equipment/equipment-form";
import { ListingStatusActions } from "@/components/listings/listing-status-actions";
import { MediaManager } from "@/components/listings/media-manager";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { FormMessage } from "@/components/forms/field";
import { Pill } from "@/components/ui/badges";
import { getEquipmentForEdit, getEquipmentFormOptions } from "@/lib/equipment";
import { storageProvider } from "@/lib/integrations/media-storage";
import { formatNumber } from "@/lib/format";
import { LISTING_STATUS_LABEL, sellerPlan } from "@/lib/listings";
import { requireAccount } from "@/lib/session";
import type { EquipmentInput } from "@/lib/validation/equipment";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Edit equipment item", robots: { index: false, follow: false } };

type Params = PageProps<"/dashboard/equipment/[id]/edit">;

export default function EditEquipmentPage({ params, searchParams }: Params) {
  return (
    <Suspense fallback={<div className="h-[60rem] animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading item" />}>
      <EditEquipment params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const STATUS_GUIDANCE: Record<string, string> = {
  DRAFT: "Private draft. Add at least one photo, then submit it.",
  PENDING_REVIEW: "Waiting for review by our team, usually within one working day. You can keep editing meanwhile.",
  ACTIVE: "Live on HorseHub. Changes appear on the public page as soon as you save.",
  REJECTED: "Our team asked for changes before this item can go live.",
  SOLD: "Marked as sold. The page stays reachable for old links but is hidden from search.",
  ARCHIVED: "Archived and hidden from the public. Restore it as a draft to edit or republish.",
};

async function EditEquipment({ params, searchParams }: Pick<Params, "params" | "searchParams">) {
  const { id } = await params;
  const user = await requireAccount(`/dashboard/equipment/${id}/edit`);
  if (!user.isSeller) return <BecomeSellerCard />;

  const [item, options, plan, sp] = await Promise.all([getEquipmentForEdit(id, user.id), getEquipmentFormOptions(), sellerPlan(user.id), searchParams]);
  if (!item) notFound();

  const isPublic = item.status === "ACTIVE" || item.status === "SOLD";
  const defaults: EquipmentInput = {
    title: item.title,
    description: item.description,
    category: item.category,
    condition: item.condition,
    brand: item.brand ?? "",
    size: item.size ?? "",
    disciplineIds: item.disciplines.map((d) => d.id),
    price: String(Math.round(item.priceAmount / 100)),
    currency: item.currency,
    countryId: item.countryId,
    city: item.city ?? "",
  };
  const checklist = [
    { done: true, label: "Details and description" },
    { done: item.media.length > 0, label: item.media.length > 0 ? `${item.media.length} ${item.media.length === 1 ? "photo" : "photos"}` : "At least one photo" },
    { done: item.media.length >= 3, label: "Three or more photos (recommended)" },
  ];

  return (
    <>
      <Link href="/dashboard/equipment" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />All equipment
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <h1 className="text-4xl uppercase leading-none text-bone md:text-5xl">{item.title}</h1>
        <Pill className={cn(item.status === "ACTIVE" && "border-gold/60 text-gold", item.status === "REJECTED" && "border-red-400/60 text-red-200")}>
          {LISTING_STATUS_LABEL[item.status]}
        </Pill>
        {isPublic && (
          <Link href={`/equipment/${item.slug}`} className="inline-flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
            View public page <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <p className="mt-4 text-sm text-mute-2">{STATUS_GUIDANCE[item.status]}</p>

      <div className="mt-6 space-y-3">
        {sp.created === "1" && <FormMessage kind="success">Draft saved. Now add photos — the first one becomes the cover.</FormMessage>}
        {item.status === "REJECTED" && item.rejectionReason && <FormMessage kind="error">Reviewer note: {item.rejectionReason}</FormMessage>}
      </div>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-20">
          <section id="media" aria-labelledby="media-title" className="scroll-mt-28">
            <h2 id="media-title" className="text-3xl uppercase text-bone">Photos</h2>
            <div className="mt-8">
              <MediaManager
                ownerId={item.id}
                scope="equipment"
                storage={storageProvider()}
                limits={{ photos: plan.limits.photosPerListing, videos: 0, planName: plan.name }}
                media={item.media.map((m) => ({ id: m.id, type: "IMAGE" as const, url: m.url, alt: m.alt, width: m.width, height: m.height, posterUrl: null, durationSec: null }))}
              />
            </div>
          </section>

          <section id="details" aria-labelledby="details-title" className="scroll-mt-28">
            <h2 id="details-title" className="text-3xl uppercase text-bone">Details</h2>
            <div className="mt-8">
              <EquipmentForm mode="edit" equipmentId={item.id} defaults={defaults} options={options} disabled={item.status === "ARCHIVED"} />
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
                kind="equipment"
                horseId={item.id}
                status={item.status}
                publishesImmediately={user.verificationStatus === "VERIFIED"}
                canSubmit={item.media.length > 0}
              />
            </div>
            {(item.status === "DRAFT" || item.status === "REJECTED") && user.verificationStatus !== "VERIFIED" && (
              <p className="mt-4 text-xs leading-relaxed text-mute">New sellers&apos; items are reviewed before going live. Verified sellers publish instantly.</p>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-px border border-line bg-line text-center">
            {[["Views", item.viewCount], ["Chats", item._count.conversations]].map(([label, value]) => (
              <div key={label} className="bg-ink px-2 py-4">
                <dt className="text-[0.6rem] uppercase tracking-[0.2em] text-mute">{label}</dt>
                <dd className="mt-1 font-display text-2xl text-bone">{formatNumber(Number(value))}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </>
  );
}
