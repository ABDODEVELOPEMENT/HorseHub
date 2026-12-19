import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { ReviewDecision } from "@/components/admin/review-decision";
import { SellerVerification } from "@/components/admin/seller-verification";
import { Pill } from "@/components/ui/badges";
import { getEquipmentForReview } from "@/lib/admin";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS, SELLER_TYPE_LABELS } from "@/lib/domain";
import { formatDate, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Review equipment" };

type Params = PageProps<"/admin/equipment/[id]">;

export default function ReviewEquipmentPage({ params }: Params) {
  return (
    <Suspense fallback={<div className="h-[50rem] animate-pulse bg-ink-2" aria-busy="true" />}>
      <Review params={params} />
    </Suspense>
  );
}

const DECISION_LABEL = { APPROVED: "Approved", CHANGES_REQUESTED: "Changes requested", UNPUBLISHED: "Taken offline" } as const;

async function Review({ params }: Pick<Params, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/equipment/${id}`);
  const item = await getEquipmentForReview(id);
  if (!item) notFound();

  const seller = item.seller;
  const isPublic = item.status === "ACTIVE" || item.status === "SOLD";
  const facts: [string, string | null][] = [
    ["Category", EQUIPMENT_CATEGORY_INFO[item.category].label],
    ["Condition", ITEM_CONDITION_LABELS[item.condition]],
    ["Brand", item.brand],
    ["Size", item.size],
    ["Suited to", item.disciplines.map((d) => d.name).join(", ") || null],
    ["Price", formatPrice(item.priceAmount, item.currency)],
    ["Location", [item.city, item.country.name].filter(Boolean).join(", ")],
  ];

  return (
    <>
      <Link href="/admin/equipment" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />Equipment queue
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <h1 className="text-4xl uppercase leading-none text-bone md:text-5xl">{item.title}</h1>
        <Pill className={cn(item.status === "PENDING_REVIEW" && "border-gold/60 text-gold", item.status === "REJECTED" && "border-red-400/60 text-red-200")}>
          {LISTING_STATUS_LABEL[item.status]}
        </Pill>
        {isPublic && (
          <Link href={`/equipment/${item.slug}`} className="inline-flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
            Public page <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      <p className="mt-2 text-xs text-mute">Created {formatDate(item.createdAt, "short")} · last updated {formatDate(item.updatedAt, "short")}</p>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="photos-title">
            <h2 id="photos-title" className="eyebrow">Photos ({item.media.length})</h2>
            {item.media.length === 0 ? (
              <p className="mt-4 text-sm text-red-200">No photos uploaded.</p>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {item.media.map((m, i) => (
                  <li key={m.id} className={cn(i === 0 && "col-span-2 row-span-2")}>
                    <a href={m.url} target="_blank" rel="noreferrer" className="relative block aspect-[4/3] overflow-hidden bg-ink-2">
                      <Image src={m.url} alt={m.alt ?? ""} fill sizes={i === 0 ? "40vw" : "240px"} quality={70} className="object-cover" />
                    </a>
                    <p className="mt-1 truncate text-xs text-mute" title={m.alt ?? ""}>{m.alt}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="desc-title">
            <h2 id="desc-title" className="eyebrow">Description</h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-bone/85">
              {item.description.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
            </div>
          </section>

          <section aria-labelledby="facts-title">
            <h2 id="facts-title" className="eyebrow">Details declared by the seller</h2>
            <dl className="mt-4 grid gap-x-10 border-t border-line sm:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-6 border-b border-line py-3 text-sm">
                  <dt className="text-mute">{label}</dt>
                  <dd className={cn("text-right", value ? "text-bone" : "text-mute")}>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start" aria-label="Review">
          <div className="border border-line-strong bg-ink-2/60 p-6">
            <h2 className="eyebrow">Decision</h2>
            {item.status === "REJECTED" && item.rejectionReason && (
              <p className="mt-4 whitespace-pre-line border-l border-red-400/60 pl-3 text-xs text-red-200">{item.rejectionReason}</p>
            )}
            <div className="mt-5">
              <ReviewDecision kind="equipment" horseId={item.id} status={item.status} photoCount={item.media.length} />
            </div>
          </div>

          <div className="border border-line p-6 text-sm">
            <h2 className="eyebrow">Seller</h2>
            <p className="mt-4 text-bone">{seller.name ?? "—"}</p>
            <p className="break-all text-xs text-mute-2">{seller.email}</p>
            <dl className="mt-4 space-y-1.5 text-xs">
              <div className="flex justify-between gap-4"><dt className="text-mute">Type</dt><dd className="text-bone/85">{seller.sellerType ? SELLER_TYPE_LABELS[seller.sellerType] : "—"}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-mute">Verification</dt><dd className={seller.verificationStatus === "VERIFIED" ? "text-gold" : "text-bone/85"}>{seller.verificationStatus.toLowerCase()}{seller.verifiedAt ? ` · ${formatDate(seller.verifiedAt, "short")}` : ""}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-mute">Member since</dt><dd className="text-bone/85">{formatDate(seller.createdAt, "short")}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-mute">Horses / items</dt><dd className="text-bone/85">{seller._count.horses} / {seller._count.equipment}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-mute">Open reports</dt><dd className={seller._count.reportsAgainst ? "text-red-200" : "text-bone/85"}>{seller._count.reportsAgainst}</dd></div>
              {seller.status !== "ACTIVE" && <div className="flex justify-between gap-4"><dt className="text-mute">Account</dt><dd className="text-red-200">{seller.status.toLowerCase()}</dd></div>}
            </dl>
            <div className="mt-5 border-t border-line pt-4">
              <SellerVerification userId={seller.id} verified={seller.verificationStatus === "VERIFIED"} />
            </div>
          </div>

          <div className="border border-line p-6">
            <h2 className="eyebrow">History</h2>
            {item.moderation.length === 0 ? (
              <p className="mt-4 text-xs text-mute-2">No review decisions yet.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {item.moderation.map((m) => (
                  <li key={m.id} className="text-xs">
                    <p className="text-bone/85">{DECISION_LABEL[m.decision]} <span className="text-mute">· {formatDate(m.createdAt, "short")} · {m.reviewer?.name ?? m.reviewer?.email ?? "former staff"}</span></p>
                    {m.reason && <p className="mt-1 whitespace-pre-line text-mute-2">{m.reason}</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
