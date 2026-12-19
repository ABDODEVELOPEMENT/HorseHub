import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Flag, ImageOff, Search } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { inputClass } from "@/components/forms/field";
import { QUEUE_TABS, queueTab, reviewCounts, reviewQueue } from "@/lib/admin";
import { formatDate, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Listings" };

export default function AdminListingsPage({ searchParams }: PageProps<"/admin/listings">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <Queue searchParams={searchParams} />
    </Suspense>
  );
}

async function Queue({ searchParams }: { searchParams: PageProps<"/admin/listings">["searchParams"] }) {
  await requireAdmin("/admin/listings");
  const sp = await searchParams;
  const tab = queueTab(sp.tab);
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const [counts, rows] = await Promise.all([reviewCounts(), reviewQueue(tab, q)]);

  return (
    <>
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-5xl uppercase leading-none text-bone">Listings</h1>
          <p className="mt-4 text-sm text-mute-2">
            {counts.pending === 0 ? "Nothing is waiting for review." : `${counts.pending} ${counts.pending === 1 ? "listing is" : "listings are"} waiting for review, oldest first.`}
          </p>
        </div>
        <form className="relative w-full max-w-sm" role="search">
          <input type="hidden" name="tab" value={tab.id} />
          <label htmlFor="admin-q" className="sr-only">Search by horse name or seller</label>
          <input id="admin-q" name="q" defaultValue={q} placeholder="Horse name or seller email" className={cn(inputClass, "pr-10")} />
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />
        </form>
      </header>

      <nav aria-label="Listing status" className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-b border-line">
        {QUEUE_TABS.map((t) => (
          <Link
            key={t.id}
            href={`/admin/listings?tab=${t.id}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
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
          {q ? `No listings match “${q}”.` : tab.id === "pending" ? "All caught up — no listings are waiting." : "No listings here."}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line">
          {rows.map((h) => (
            <li key={h.id} className="grid grid-cols-[4.5rem_1fr] items-center gap-5 py-4 md:grid-cols-[5.5rem_1fr_14rem_8rem]">
              <div className="relative aspect-[4/3] overflow-hidden bg-ink-2" aria-hidden>
                {h.media[0] ? <Image src={h.media[0].url} alt="" fill sizes="88px" quality={70} className="object-cover" /> : <ImageOff className="absolute inset-0 m-auto size-5 text-mute" strokeWidth={1.25} />}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <Link href={`/admin/listings/${h.id}`} className="truncate text-lg uppercase tracking-wide text-bone hover:text-gold">{h.name}</Link>
                  {tab.id === "all" && <Pill>{LISTING_STATUS_LABEL[h.status]}</Pill>}
                  {h._count.reports > 0 && (
                    <span className="inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-[0.18em] text-red-200"><Flag className="size-3" aria-hidden />{h._count.reports} open {h._count.reports === 1 ? "report" : "reports"}</span>
                  )}
                </div>
                <p className="mt-1 truncate text-sm text-mute-2">
                  {h.breed.name} · {h.country.name} · {formatPrice(h.priceAmount, h.currency, { onRequest: h.priceOnRequest })} · {h._count.media} media
                </p>
              </div>
              <div className="col-span-2 min-w-0 text-sm md:col-span-1">
                <p className="truncate text-bone/85">{h.seller.name ?? "—"}</p>
                <p className="truncate text-xs text-mute">{h.seller.email}{h.seller.verificationStatus === "VERIFIED" && " · verified"}</p>
              </div>
              <div className="col-span-2 flex items-center justify-between gap-4 md:col-span-1 md:flex-col md:items-end">
                <span className="text-xs text-mute">Updated {formatDate(h.updatedAt, "short")}</span>
                <Link href={`/admin/listings/${h.id}`} className="text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">Review</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
