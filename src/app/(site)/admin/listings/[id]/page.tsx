import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, Flag } from "lucide-react";
import { HotspotImage } from "@/components/horse/hotspot-image";
import { ReviewDecision } from "@/components/admin/review-decision";
import { SellerVerification } from "@/components/admin/seller-verification";
import { Pill } from "@/components/ui/badges";
import { getListingForReview } from "@/lib/admin";
import { GENDER_LABELS, SELLER_TYPE_LABELS, TRAINING_LEVEL_LABELS } from "@/lib/domain";
import { cmToHands, formatDate, formatPrice } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Review listing" };

type Params = PageProps<"/admin/listings/[id]">;

export default function ReviewListingPage({ params }: Params) {
  return (
    <Suspense fallback={<div className="h-[60rem] animate-pulse bg-ink-2" aria-busy="true" />}>
      <Review params={params} />
    </Suspense>
  );
}

const DECISION_LABEL = { APPROVED: "Approved", CHANGES_REQUESTED: "Changes requested", UNPUBLISHED: "Taken offline" } as const;

async function Review({ params }: Pick<Params, "params">) {
  const { id } = await params;
  await requireAdmin(`/admin/listings/${id}`);
  const horse = await getListingForReview(id);
  if (!horse) notFound();

  const photos = horse.media.filter((m) => m.type === "IMAGE");
  const videos = horse.media.filter((m) => m.type === "VIDEO");
  const cover = photos[0];
  const seller = horse.seller;
  const isPublic = horse.status === "ACTIVE" || horse.status === "SOLD";

  const facts: [string, string | null][] = [
    ["Breed", horse.breed.name],
    ["Gender", GENDER_LABELS[horse.gender]],
    ["Born", formatDate(horse.birthDate)],
    ["Height", `${horse.heightCm} cm · ${cmToHands(horse.heightCm)}`],
    ["Colour", horse.color],
    ["Training", TRAINING_LEVEL_LABELS[horse.trainingLevel]],
    ["Disciplines", horse.disciplines.map((d) => d.name).join(", ") || null],
    ["Price", formatPrice(horse.priceAmount, horse.currency, { onRequest: horse.priceOnRequest })],
    ["Location", [horse.city, horse.country.name].filter(Boolean).join(", ")],
    ["Stable", horse.stable?.name ?? null],
    ["Sire", horse.sire],
    ["Dam", horse.dam],
    ["Dam sire", horse.damSire],
    ["Studbook", horse.studbook],
    // Staff see identification numbers in full to check them; the public page masks them.
    ["UELN", horse.ueln],
    ["Microchip", horse.microchip],
    ["Passport no.", horse.passportNumber],
  ];

  return (
    <>
      <Link href="/admin/listings" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />Review queue
      </Link>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <h1 className="text-5xl uppercase leading-none text-bone">{horse.name}</h1>
        <Pill className={cn(horse.status === "PENDING_REVIEW" && "border-gold/60 text-gold", horse.status === "REJECTED" && "border-red-400/60 text-red-200")}>
          {LISTING_STATUS_LABEL[horse.status]}
        </Pill>
        {isPublic && (
          <Link href={`/horses/${horse.slug}`} className="inline-flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
            Public page <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
      {horse.headline && <p className="mt-3 text-lg text-bone/80">{horse.headline}</p>}
      <p className="mt-2 text-xs text-mute">Created {formatDate(horse.createdAt, "short")} · last updated {formatDate(horse.updatedAt, "short")}</p>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-14 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-14">
          <section aria-labelledby="photos-title">
            <h2 id="photos-title" className="eyebrow">Cover & highlights</h2>
            {cover?.width && cover.height ? (
              <div className="mt-4">
                <HotspotImage
                  src={cover.url}
                  alt={cover.alt ?? horse.name}
                  width={cover.width}
                  height={cover.height}
                  sizes="(min-width: 1024px) 60vw, 100vw"
                  className="relative w-full"
                  imageClassName="object-cover"
                  hotspots={horse.hotspots.map((h) => ({ id: h.id, x: h.x, y: h.y, label: h.label, detail: h.detail }))}
                >
                  <div style={{ aspectRatio: `${cover.width} / ${cover.height}` }} />
                </HotspotImage>
                {horse.hotspots.length > 0 && (
                  <ol className="mt-4 space-y-2 text-sm">
                    {horse.hotspots.map((h, i) => (
                      <li key={h.id}><span className="text-gold">{i + 1}. {h.label}</span> <span className="text-mute-2">— {h.detail}</span></li>
                    ))}
                  </ol>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-red-200">No photos uploaded.</p>
            )}
          </section>

          {(photos.length > 1 || videos.length > 0) && (
            <section aria-labelledby="media-title">
              <h2 id="media-title" className="eyebrow">All media ({photos.length} photos, {videos.length} videos)</h2>
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((m) => (
                  <li key={m.id}>
                    <a href={m.url} target="_blank" rel="noreferrer" className="relative block aspect-[4/3] overflow-hidden bg-ink-2">
                      <Image src={m.url} alt={m.alt ?? ""} fill sizes="240px" quality={70} className="object-cover" />
                    </a>
                    <p className="mt-1 truncate text-xs text-mute" title={m.alt ?? ""}>{m.alt}</p>
                  </li>
                ))}
                {videos.map((m) => (
                  <li key={m.id}>
                    <video src={m.url} poster={m.posterUrl ?? undefined} controls preload="metadata" className="aspect-[4/3] w-full bg-ink-2 object-cover" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="desc-title">
            <h2 id="desc-title" className="eyebrow">Description</h2>
            <div className="mt-4 space-y-4 text-sm leading-relaxed text-bone/85">
              {horse.description.split(/\n{2,}/).map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)}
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

          {horse.reports.length > 0 && (
            <section aria-labelledby="reports-title">
              <h2 id="reports-title" className="eyebrow flex items-center gap-2 text-red-200"><Flag className="size-3.5" aria-hidden />Reports from buyers</h2>
              <ul className="mt-4 space-y-3">
                {horse.reports.map((r) => (
                  <li key={r.id} className="border border-line p-4 text-sm">
                    <p className="text-xs uppercase tracking-[0.16em] text-mute">{r.reason.replaceAll("_", " ").toLowerCase()} · {r.status.toLowerCase()} · {formatDate(r.createdAt, "short")}</p>
                    <p className="mt-2 text-bone/85">{r.details}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-28 lg:self-start" aria-label="Review">
          <div className="border border-line-strong bg-ink-2/60 p-6">
            <h2 className="eyebrow">Decision</h2>
            {horse.status === "REJECTED" && horse.rejectionReason && (
              <p className="mt-4 whitespace-pre-line border-l border-red-400/60 pl-3 text-xs text-red-200">{horse.rejectionReason}</p>
            )}
            <div className="mt-5">
              <ReviewDecision horseId={horse.id} status={horse.status} photoCount={photos.length} />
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
              <div className="flex justify-between gap-4"><dt className="text-mute">Listings</dt><dd className="text-bone/85">{seller._count.horses}</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-mute">Open reports</dt><dd className={seller._count.reportsAgainst ? "text-red-200" : "text-bone/85"}>{seller._count.reportsAgainst}</dd></div>
              {seller.status !== "ACTIVE" && <div className="flex justify-between gap-4"><dt className="text-mute">Account</dt><dd className="text-red-200">{seller.status.toLowerCase()}</dd></div>}
            </dl>
            {seller.slug && (
              <Link href={`/sellers/${seller.slug}`} className="mt-4 inline-flex items-center gap-1 text-[0.68rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
                Public profile <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            )}
            <div className="mt-5 border-t border-line pt-4">
              <SellerVerification userId={seller.id} verified={seller.verificationStatus === "VERIFIED"} />
            </div>
          </div>

          <div className="border border-line p-6">
            <h2 className="eyebrow">History</h2>
            {horse.moderation.length === 0 ? (
              <p className="mt-4 text-xs text-mute-2">No review decisions yet.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {horse.moderation.map((m) => (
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
