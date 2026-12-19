import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ImageOff, Search } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { inputClass } from "@/components/forms/field";
import { equipmentReviewCounts, equipmentReviewQueue, QUEUE_TABS, queueTab } from "@/lib/admin";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Equipment" };

export default function AdminEquipmentPage({ searchParams }: PageProps<"/admin/equipment">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}

async function Queue({ searchParams }: { searchParams: PageProps<"/admin/equipment">["searchParams"] }) {
  await requireAdmin("/admin/equipment");
  const sp = await searchParams;
  const tab = queueTab(sp.tab);
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const [counts, rows] = await Promise.all([equipmentReviewCounts(), equipmentReviewQueue(tab, q)]);

  return (
    <>
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-5xl uppercase leading-none text-bone">Equipment</h1>
          <p className="mt-4 text-sm text-mute-2">
            {counts.pending === 0 ? "Nothing is waiting for review." : `${counts.pending} ${counts.pending === 1 ? "item is" : "items are"} waiting for review, oldest first.`}
          </p>
        </div>
        <form className="relative w-full max-w-sm" role="search">
          <input type="hidden" name="tab" value={tab.id} />
          <label htmlFor="admin-eq-q" className="sr-only">Search by title, brand or seller</label>
          <input id="admin-eq-q" name="q" defaultValue={q} placeholder="Title, brand or seller email" className={cn(inputClass, "pr-10")} />
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />
        </form>
      </header>

      <nav aria-label="Item status" className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-b border-line">
        {QUEUE_TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/equipment?tab=${t.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            aria-current={t.id === tab.id ? "page" : undefined}
            className={cn(
              "-mb-px border-b pb-4 text-[0.72rem] uppercase tracking-[0.2em] transition-colors",
              t.id === tab.id ? "border-gold text-bone" : "border-transparent text-mute hover:text-bone",
            )}
          >
            {t.label} <span className="text-mute">({counts[t.id]})</span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="mt-12 border border-dashed border-line-strong px-6 py-16 text-center text-sm text-mute-2">
          {q ? `No items match “${q}”.` : tab.id === "pending" ? "All caught up — no items are waiting." : "No items here."}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line">
          {rows.map((it) => (
            <li key={it.id} className="grid grid-cols-[4.5rem_1fr] items-center gap-5 py-4 md:grid-cols-[5.5rem_1fr_14rem_8rem]">
              <div className="relative aspect-[4/3] overflow-hidden bg-ink-2" aria-hidden>
                {it.media[0] ? <Image src={it.media[0].url} alt="" fill sizes="88px" quality={70} className="object-cover" /> : <ImageOff className="absolute inset-0 m-auto size-5 text-mute" strokeWidth={1.25} />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/admin/equipment/${it.id}`} className="truncate text-lg uppercase tracking-wide text-bone hover:text-gold">{it.title}</Link>
                  {tab.id === "all" && <Pill>{LISTING_STATUS_LABEL[it.status]}</Pill>}
                </div>
                <p className="mt-1 truncate text-sm text-mute-2">
                  {EQUIPMENT_CATEGORY_INFO[it.category].label} · {ITEM_CONDITION_LABELS[it.condition]} · {it.country.name} · {formatPrice(it.priceAmount, it.currency)} · {it._count.media} {it._count.media === 1 ? "photo" : "photos"}
                </p>
              </div>
              <div className="col-span-2 min-w-0 text-sm md:col-span-1">
                <p className="truncate text-bone/85">{it.seller.name ?? "—"}</p>
                <p className="truncate text-xs text-mute">{it.seller.email}{it.seller.verificationStatus === "VERIFIED" && " · verified"}</p>
              </div>
              <div className="col-span-2 flex items-center justify-between gap-4 md:col-span-1 md:flex-col md:items-end">
                <span className="text-xs text-mute">Updated {formatDate(it.updatedAt, "short")}</span>
                <Link href={`/admin/equipment/${it.id}`} className="text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">Review</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
