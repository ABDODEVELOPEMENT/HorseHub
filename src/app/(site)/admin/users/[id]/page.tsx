import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink, Flag } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { SellerVerification } from "@/components/admin/seller-verification";
import { UserActions } from "@/components/admin/user-actions";
import { getUserForAdmin, ROLE_LABEL, VERIFICATION_LABEL } from "@/lib/admin-users";
import { formatDate, formatDateTime, formatNumber } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { getPlan } from "@/lib/plans";
import { requireAdmin } from "@/lib/session";
import { ADMIN_ACTION_LABEL, REPORT_REASON_LABEL, REPORT_STATUS_LABEL } from "@/lib/validation/report";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Member" };

export default function AdminUserPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <Suspense fallback={<div className="h-[40rem] animate-pulse bg-ink-2" aria-busy="true" />}>
      <UserDetail params={params} />
    </Suspense>
  );
}

async function UserDetail({ params }: { params: PageProps<"/admin/users/[id]">["params"] }) {
  const { id } = await params;
  const admin = await requireAdmin(`/admin/users/${id}`);
  const user = await getUserForAdmin(id);
  if (!user) notFound();

  const sub = user.subscriptions[0];
  const isSeller = user.role !== "BUYER";

  return (
    <>
      <Link href="/admin/users" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-gold">
        <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden /> All members
      </Link>

      <header className="mt-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">{ROLE_LABEL[user.role]}{isSeller && ` · ${VERIFICATION_LABEL[user.verificationStatus]}`}</p>
          <h1 className="mt-4 break-words text-4xl uppercase leading-none text-bone md:text-5xl">{user.name ?? "Unnamed member"}</h1>
          <p className="mt-3 break-all text-sm text-mute-2">{user.email}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Pill className={cn(user.status === "SUSPENDED" && "border-red-400/50 text-red-200")}>{user.status === "ACTIVE" ? "Active" : "Suspended"}</Pill>
          {isSeller && user.slug && user.status === "ACTIVE" && (
            <Link href={`/sellers/${user.slug}`} className="inline-flex items-center gap-1.5 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">
              Public profile <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
      </header>

      {user.status === "SUSPENDED" && (
        <div className="mt-8 border border-red-400/40 bg-red-400/[0.04] p-5 text-sm text-red-100">
          Suspended {user.suspendedAt ? formatDateTime(user.suspendedAt) : ""}.{user.suspendedReason && <span className="mt-2 block text-mute-2">Reason: {user.suspendedReason}</span>}
        </div>
      )}

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-14">
          <dl className="grid grid-cols-2 gap-px border border-line bg-line md:grid-cols-4">
            {[
              ["Horses", user._count.horses],
              ["Equipment", user._count.equipment],
              ["Conversations", user._count.buyerConversations + user._count.sellerConversations],
              ["Messages sent", user._count.messages],
              ["Saved", user._count.favorites + user._count.equipmentFavorites],
              ["Reports filed", user._count.reportsFiled],
              ["Open reports against", user._count.reportsAgainst],
              ["Plan", sub && ["ACTIVE", "TRIALING", "PAST_DUE"].includes(sub.status) ? getPlan(sub.plan).name : "Free"],
            ].map(([label, value]) => (
              <div key={label} className="bg-ink p-5">
                <dt className="text-[0.64rem] uppercase tracking-[0.2em] text-mute">{label}</dt>
                <dd className={cn("mt-2 font-display text-2xl text-bone", label === "Open reports against" && Number(value) > 0 && "text-red-200")}>{typeof value === "number" ? formatNumber(value) : value}</dd>
              </div>
            ))}
          </dl>

          {(user.horses.length > 0 || user.equipment.length > 0) && (
            <section aria-labelledby="u-listings">
              <h2 id="u-listings" className="text-2xl uppercase text-bone">Listings</h2>
              <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
                {user.horses.map((h) => (
                  <li key={h.id} className="flex items-center justify-between gap-4 py-3">
                    <Link href={`/admin/listings/${h.id}`} className="min-w-0 truncate text-bone hover:text-gold">{h.name} <span className="text-mute">· Horse</span></Link>
                    <span className="shrink-0 text-xs text-mute">{LISTING_STATUS_LABEL[h.status]} · {formatDate(h.updatedAt, "short")}</span>
                  </li>
                ))}
                {user.equipment.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-4 py-3">
                    <Link href={`/admin/equipment/${e.id}`} className="min-w-0 truncate text-bone hover:text-gold">{e.title} <span className="text-mute">· Equipment</span></Link>
                    <span className="shrink-0 text-xs text-mute">{LISTING_STATUS_LABEL[e.status]} · {formatDate(e.updatedAt, "short")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="u-reports">
            <h2 id="u-reports" className="flex items-center gap-2 text-2xl uppercase text-bone"><Flag className="size-4 text-red-200" aria-hidden />Reports about this member</h2>
            {user.reportsAgainst.length === 0 ? (
              <p className="mt-4 text-sm text-mute-2">No reports.</p>
            ) : (
              <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
                {user.reportsAgainst.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                    <Link href={`/admin/reports/${r.id}`} className="min-w-0 truncate text-bone hover:text-gold">
                      {REPORT_REASON_LABEL[r.reason]} <span className="text-mute">· {r.horse?.name ?? r.equipment?.title ?? "Account"}</span>
                    </Link>
                    <span className="shrink-0 text-xs text-mute">{REPORT_STATUS_LABEL[r.status]} · {formatDate(r.createdAt, "short")}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="u-history">
            <h2 id="u-history" className="text-2xl uppercase text-bone">Staff history</h2>
            {user.adminActionsAbout.length === 0 ? (
              <p className="mt-4 text-sm text-mute-2">No staff actions recorded.</p>
            ) : (
              <ol className="mt-5 space-y-4 text-sm">
                {user.adminActionsAbout.map((a) => (
                  <li key={a.id} className="border-l border-line-strong pl-4">
                    <p className="text-bone">{ADMIN_ACTION_LABEL[a.type]}{a.note && <span className="text-mute-2"> — {a.note}</span>}</p>
                    <p className="mt-1 text-xs text-mute">{a.actor?.name ?? a.actor?.email ?? "Former staff member"} · {formatDateTime(a.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-8 lg:self-start" aria-label="Account actions">
          <div className="border border-line-strong bg-ink-2/60 p-6">
            <UserActions userId={user.id} role={user.role} status={user.status} isSelf={user.id === admin.id} email={user.email} />
          </div>
          {isSeller && (
            <div className="border border-line p-6">
              <h3 className="eyebrow">Seller verification</h3>
              <p className="mt-3 text-sm text-mute-2">
                {VERIFICATION_LABEL[user.verificationStatus]}{user.verifiedAt && ` since ${formatDate(user.verifiedAt, "short")}`}
              </p>
              <div className="mt-4"><SellerVerification userId={user.id} verified={user.verificationStatus === "VERIFIED"} /></div>
            </div>
          )}
          <dl className="space-y-3 border border-line p-6 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-mute">Joined</dt><dd className="text-bone">{formatDate(user.createdAt, "short")}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-mute">Email confirmed</dt><dd className="text-bone">{user.emailVerified ? formatDate(user.emailVerified, "short") : "No"}</dd></div>
            {user.country && <div className="flex justify-between gap-4"><dt className="text-mute">Country</dt><dd className="text-bone">{[user.city, user.country.name].filter(Boolean).join(", ")}</dd></div>}
            {user.phone && <div className="flex justify-between gap-4"><dt className="text-mute">Phone</dt><dd className="text-bone">{user.phone}</dd></div>}
            {user.website && <div className="flex justify-between gap-4"><dt className="text-mute">Website</dt><dd className="truncate text-bone">{user.website}</dd></div>}
            <div className="flex justify-between gap-4"><dt className="text-mute">Stripe customer</dt><dd className="text-bone">{user.stripeCustomerId ? "Linked" : "None"}</dd></div>
          </dl>
        </aside>
      </div>
    </>
  );
}
