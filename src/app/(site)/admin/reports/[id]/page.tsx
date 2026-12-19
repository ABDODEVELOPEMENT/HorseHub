import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { ReportDecision } from "@/components/admin/report-decision";
import { getReportForAdmin, reportSubject } from "@/lib/admin-reports";
import { ROLE_LABEL } from "@/lib/admin-users";
import { formatDate, formatDateTime } from "@/lib/format";
import { LISTING_STATUS_LABEL } from "@/lib/listings";
import { requireAdmin } from "@/lib/session";
import { ADMIN_ACTION_LABEL, REPORT_REASON_LABEL, REPORT_STATUS_LABEL } from "@/lib/validation/report";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Report" };

export default function AdminReportPage({ params }: PageProps<"/admin/reports/[id]">) {
  return (
    <Suspense fallback={<div className="h-[36rem] animate-pulse bg-ink-2" aria-busy="true" />}>
      <ReportDetail params={params} />
    </Suspense>
  );
}

async function ReportDetail({ params }: { params: PageProps<"/admin/reports/[id]">["params"] }) {
  const { id } = await params;
  await requireAdmin(`/admin/reports/${id}`);
  const report = await getReportForAdmin(id);
  if (!report) notFound();

  const subject = reportSubject(report);
  const listing = report.horse
    ? { title: report.horse.name, status: report.horse.status, photo: report.horse.media[0]?.url, review: `/admin/listings/${report.horse.id}`, public: `/horses/${report.horse.slug}` }
    : report.equipment
      ? { title: report.equipment.title, status: report.equipment.status, photo: report.equipment.media[0]?.url, review: `/admin/equipment/${report.equipment.id}`, public: `/equipment/${report.equipment.slug}` }
      : null;

  return (
    <>
      <Link href="/admin/reports" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-gold">
        <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden /> All reports
      </Link>

      <header className="mt-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">{subject.kind} report · {formatDateTime(report.createdAt)}</p>
          <h1 className="mt-4 text-4xl uppercase leading-none text-bone md:text-5xl">{REPORT_REASON_LABEL[report.reason]}</h1>
          <p className="mt-3 truncate text-sm text-mute-2">About {subject.title}</p>
        </div>
        <Pill className={cn(report.status === "OPEN" && "border-red-400/50 text-red-200", report.status === "REVIEWING" && "border-gold/60 text-gold")}>{REPORT_STATUS_LABEL[report.status]}</Pill>
      </header>

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="r-details" className="border border-line p-6">
            <h2 id="r-details" className="eyebrow">What the member wrote</h2>
            <p className="mt-4 whitespace-pre-line break-words text-sm leading-relaxed text-bone/90">{report.details}</p>
            <p className="mt-5 text-xs text-mute">
              Reported by{" "}
              {report.reporter ? (
                <Link href={`/admin/users/${report.reporter.id}`} className="text-bone/80 hover:text-gold">{report.reporter.name ?? report.reporter.email}</Link>
              ) : "a deleted account"}
              {report.reporter && ` · ${report.reporter._count.reportsFiled} report${report.reporter._count.reportsFiled === 1 ? "" : "s"} filed in total`}
            </p>
          </section>

          {report.resolution && (
            <section aria-labelledby="r-resolution" className="border border-gold/40 p-6">
              <h2 id="r-resolution" className="eyebrow">Staff decision</h2>
              <p className="mt-4 whitespace-pre-line text-sm text-bone/90">{report.resolution}</p>
              <p className="mt-3 text-xs text-mute">{report.resolvedBy?.name ?? report.resolvedBy?.email ?? "Staff"} · {report.resolvedAt && formatDateTime(report.resolvedAt)}</p>
            </section>
          )}

          {listing && (
            <section aria-labelledby="r-listing">
              <h2 id="r-listing" className="text-2xl uppercase text-bone">Reported listing</h2>
              <div className="mt-5 flex flex-col gap-5 border border-line p-5 sm:flex-row sm:items-center">
                {listing.photo && (
                  <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-ink-3 sm:w-32">
                    <Image src={listing.photo} alt="" fill sizes="(min-width: 640px) 256px, 100vw" quality={70} className="object-cover" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg text-bone">{listing.title}</p>
                  <p className="mt-1 text-xs text-mute">{LISTING_STATUS_LABEL[listing.status]}</p>
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[0.7rem] uppercase tracking-[0.2em]">
                    <Link href={listing.review} className="text-gold hover:text-gold-soft">Open in review queue</Link>
                    {(listing.status === "ACTIVE" || listing.status === "SOLD") && <Link href={listing.public} className="text-mute hover:text-bone">Public page</Link>}
                  </div>
                  <p className="mt-3 text-xs text-mute">To take the listing offline, open it in the review queue and use “Take offline”.</p>
                </div>
              </div>
            </section>
          )}

          {report.related.length > 0 && (
            <section aria-labelledby="r-related">
              <h2 id="r-related" className="text-2xl uppercase text-bone">Other reports about the same {listing ? "listing or seller" : "member"}</h2>
              <ul className="mt-5 divide-y divide-line border-y border-line text-sm">
                {report.related.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                    <Link href={`/admin/reports/${r.id}`} className="min-w-0 truncate text-bone hover:text-gold">
                      {REPORT_REASON_LABEL[r.reason]} <span className="text-mute">· {r.horse?.name ?? r.equipment?.title ?? "Account"}</span>
                    </Link>
                    <span className="shrink-0 text-xs text-mute">{REPORT_STATUS_LABEL[r.status]} · {formatDate(r.createdAt, "short")}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="r-history">
            <h2 id="r-history" className="text-2xl uppercase text-bone">History</h2>
            <ol className="mt-5 space-y-4 text-sm">
              {report.actions.map((a) => (
                <li key={a.id} className="border-l border-line-strong pl-4">
                  <p className="text-bone">{ADMIN_ACTION_LABEL[a.type]}{a.note && <span className="text-mute-2"> — {a.note}</span>}</p>
                  <p className="mt-1 text-xs text-mute">{a.actor?.name ?? a.actor?.email ?? "Former staff member"} · {formatDateTime(a.createdAt)}</p>
                </li>
              ))}
              <li className="border-l border-line-strong pl-4">
                <p className="text-bone">Report received</p>
                <p className="mt-1 text-xs text-mute">{formatDateTime(report.createdAt)}</p>
              </li>
            </ol>
          </section>
        </div>

        <aside className="space-y-8 lg:self-start" aria-label="Decision">
          <div className="border border-line-strong bg-ink-2/60 p-6">
            <h2 className="eyebrow mb-5">Decision</h2>
            <ReportDecision reportId={report.id} status={report.status} />
          </div>
          {report.reportedUser && (
            <div className="border border-line p-6 text-sm">
              <h2 className="eyebrow">{listing ? "Seller" : "Reported member"}</h2>
              <p className="mt-4 text-bone">{report.reportedUser.name ?? "Unnamed member"}</p>
              <p className="break-all text-xs text-mute">{report.reportedUser.email}</p>
              <dl className="mt-4 space-y-2 text-xs">
                <div className="flex justify-between gap-4"><dt className="text-mute">Role</dt><dd className="text-bone">{ROLE_LABEL[report.reportedUser.role]}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Status</dt><dd className={report.reportedUser.status === "SUSPENDED" ? "text-red-200" : "text-bone"}>{report.reportedUser.status === "ACTIVE" ? "Active" : "Suspended"}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Reports in total</dt><dd className="text-bone">{report.reportedUser._count.reportsAgainst}</dd></div>
                <div className="flex justify-between gap-4"><dt className="text-mute">Member since</dt><dd className="text-bone">{formatDate(report.reportedUser.createdAt, "short")}</dd></div>
              </dl>
              <Link href={`/admin/users/${report.reportedUser.id}`} className="mt-5 inline-block text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">Manage account</Link>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
