import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Eye, ImageOff, Heart, MessageSquare, Plus } from "lucide-react";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { FormMessage } from "@/components/forms/field";
import { ButtonLink } from "@/components/ui/button";
import { Pill } from "@/components/ui/badges";
import { db } from "@/lib/db";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS } from "@/lib/domain";
import { equipmentSlotQuota } from "@/lib/equipment";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAccount } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Your equipment", robots: { index: false, follow: false } };

export default function EquipmentListPage({ searchParams }: PageProps<"/dashboard/equipment">) {
  return (
    <Suspense fallback={<div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading equipment"><div className="h-12 w-72 bg-ink-2" />{[0, 1, 2].map((i) => <div key={i} className="h-24 bg-ink-2" />)}</div>}>
      <EquipmentList searchParams={searchParams} />
    </Suspense>
  );
}

async function EquipmentList({ searchParams }: { searchParams: PageProps<"/dashboard/equipment">["searchParams"] }) {
  const user = await requireAccount("/dashboard/equipment");
  const { deleted } = await searchParams;

  if (!user.isSeller) {
    return (
      <>
        <h1 className="text-5xl uppercase leading-none text-bone">Sell equipment</h1>
        <BecomeSellerCard />
      </>
    );
  }

  const [items, slots] = await Promise.all([
    db.equipment.findMany({
      where: { sellerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, title: true, slug: true, status: true, category: true, condition: true, priceAmount: true, currency: true,
        updatedAt: true, viewCount: true, rejectionReason: true,
        media: { orderBy: { position: "asc" }, take: 1, select: { url: true } },
        _count: { select: { conversations: true, favorites: true } },
      },
    }),
    equipmentSlotQuota(user.id),
  ]);

  return (
    <>
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-5xl uppercase leading-none text-bone">Your equipment</h1>
          <p className="mt-4 text-sm text-mute-2">
            {slots.limit === null
              ? `${slots.used} live or in review · unlimited on the ${slots.plan.name} plan`
              : `${slots.used} of ${slots.limit} live or in-review items on the ${slots.plan.name} plan`}
            {" · "}Saddles, bridles, rugs, rider wear, trailers and more.
          </p>
        </div>
        <ButtonLink href="/dashboard/equipment/new"><Plus className="size-4" strokeWidth={1.75} aria-hidden />New item</ButtonLink>
      </header>

      {deleted === "1" && <FormMessage kind="success" className="mt-8">The item was deleted.</FormMessage>}

      {items.length === 0 ? (
        <div className="mt-12 flex flex-col items-center border border-dashed border-line-strong px-6 py-20 text-center">
          <ImageOff className="size-8 text-gold" strokeWidth={1.25} aria-hidden />
          <h2 className="mt-6 text-2xl uppercase text-bone">No equipment yet</h2>
          <p className="mt-3 max-w-md text-sm text-mute-2">Describe the item, then add photos. It stays a private draft until you submit it.</p>
          <ButtonLink href="/dashboard/equipment/new" variant="outline" className="mt-8">List your first item</ButtonLink>
        </div>
      ) : (
        <ul className="mt-12 divide-y divide-line border-y border-line">
          {items.map((it) => (
            <li key={it.id} className="grid grid-cols-[5.5rem_1fr] gap-5 py-5 sm:grid-cols-[7rem_1fr_auto] sm:items-center">
              <Link href={`/dashboard/equipment/${it.id}/edit`} className="relative block aspect-[4/3] overflow-hidden bg-ink-2" tabIndex={-1} aria-hidden>
                {it.media[0] ? <Image src={it.media[0].url} alt="" fill sizes="112px" quality={70} className="object-cover" /> : <ImageOff className="absolute inset-0 m-auto size-5 text-mute" strokeWidth={1.25} />}
              </Link>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="truncate text-xl uppercase tracking-wide text-bone">
                    <Link href={`/dashboard/equipment/${it.id}/edit`} className="hover:text-gold">{it.title}</Link>
                  </h2>
                  <Pill className={cn(it.status === "ACTIVE" && "border-gold/60 text-gold", it.status === "REJECTED" && "border-red-400/60 text-red-200")}>{LISTING_STATUS_LABEL[it.status]}</Pill>
                </div>
                <p className="mt-1.5 text-sm text-mute-2">
                  {EQUIPMENT_CATEGORY_INFO[it.category].label} · {ITEM_CONDITION_LABELS[it.condition]} · {formatPrice(it.priceAmount, it.currency)} · Updated {formatDate(it.updatedAt, "short")}
                </p>
                {it.status === "REJECTED" && it.rejectionReason && <p className="mt-2 text-xs text-red-200">{it.rejectionReason}</p>}
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-mute">
                  <span className="inline-flex items-center gap-1.5"><Eye className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(it.viewCount)} {it.viewCount === 1 ? "view" : "views"}</span>
                  <span className="inline-flex items-center gap-1.5"><MessageSquare className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(it._count.conversations)} {it._count.conversations === 1 ? "conversation" : "conversations"}</span>
                  <span className="inline-flex items-center gap-1.5"><Heart className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(it._count.favorites)} saved</span>
                </p>
              </div>
              <div className="col-span-2 flex gap-3 sm:col-span-1">
                <ButtonLink href={`/dashboard/equipment/${it.id}/edit`} variant="outline" size="sm">Edit</ButtonLink>
                {(it.status === "ACTIVE" || it.status === "SOLD") && <ButtonLink href={`/equipment/${it.slug}`} variant="ghost" size="sm">View</ButtonLink>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
