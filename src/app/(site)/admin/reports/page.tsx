import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Flag } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { parseReportFilters, REPORT_TABS, REPORT_TYPES, reportCounts, reportQueue, reportSubject } from "@/lib/admin-reports";
import { formatDate, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { REPORT_REASON_LABEL, REPORT_STATUS_LABEL } from "@/lib/validation/report";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Reports" };

export default function AdminReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <Reports searchParams={searchParams} />
    </Suspense>
  );
}

function href(tab: string, type: string, page = 1) {
  const p = new URLSearchParams({ tab });
  if (type !== "all") p.set("type", type);
  if (page > 1) p.set("page", String(page));
  return `/admin/reports?${p}`;
}

async function Reports({ searchParams }: { searchParams: PageProps<"/admin/reports">["searchParams"] }) {
  await requireAdmin("/admin/reports");
  const { tab, type, page } = parseReportFilters(await searchParams);
  const [counts, { reports, total, pages }] = await Promise.all([reportCounts(), reportQueue(tab, type, page)]);

  return (
    <>
      <header>
        <h1 className="text-5xl uppercase leading-none text-bone">Reports</h1>
        <p className="mt-4 text-sm text-mute-2">
          {counts.open === 0 ? "No open reports." : `${counts.open} open ${counts.open === 1 ? "report" : "reports"}, oldest first.`} Reports come from members about listings or other members.
        </p>
      </header>

      <nav aria-label="Report status" className="mt-10 flex flex-wrap gap-x-8 gap-y-3 border-b border-line">
        {REPORT_TABS.map((t) => (
          <Link
            key={t.id}
            href={href(t.id, type)}
            aria-current={t.id === tab.id ? "page" : undefined}
            className={cn("-mb-px border-b pb-4 text-[0.72rem] uppercase tracking-[0.2em] transition-colors", t.id === tab.id ? "border-gold text-bone" : "border-transparent text-mute hover:text-bone")}
          >
            {t.label} <span className="text-mute">({counts[t.id]})</span>
          </Link>
        ))}
      </nav>
      <nav aria-label="Report subject" className="mt-6 flex flex-wrap gap-2">
        {REPORT_TYPES.map((t) => (
          <Link
            key={t.id}
            href={href(tab.id, t.id)}
            aria-current={t.id === type ? "page" : undefined}
            className={cn("border px-3 py-1.5 text-[0.64rem] uppercase tracking-[0.2em] transition-colors", t.id === type ? "border-gold text-gold" : "border-line-strong text-mute hover:text-bone")}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {reports.length === 0 ? (
        <p className="mt-10 border border-dashed border-line-strong px-6 py-16 text-center text-sm text-mute-2">{tab.id === "open" ? "All caught up — nothing to handle." : "No reports here."}</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {reports.map((r) => {
            const subject = reportSubject(r);
            return (
              <li key={r.id}>
                <Link href={`/admin/reports/${r.id}`} className="grid gap-2 py-5 transition-colors hover:bg-ink-2/60 md:grid-cols-[minmax(0,1fr)_12rem_8rem] md:items-center md:gap-6 md:px-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-bone">
                      <Flag className="size-3.5 shrink-0 text-red-200" aria-hidden />
                      <span className="truncate">{REPORT_REASON_LABEL[r.reason]} · {subject.kind}: {subject.title}</span>
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm text-mute-2">{r.details}</p>
                  </div>
                  <p className="text-xs text-mute">
                    By {r.reporter?.name ?? r.reporter?.email ?? "deleted account"}
                    {r.reportedUser && <span className="block">About {r.reportedUser.name ?? r.reportedUser.email}{r.reportedUser.status === "SUSPENDED" && " (suspended)"}</span>}
                  </p>
                  <div className="flex items-center justify-between gap-3 md:flex-col md:items-end">
                    <Pill className={cn(r.status === "OPEN" && "border-red-400/50 text-red-200", r.status === "REVIEWING" && "border-gold/60 text-gold")}>{REPORT_STATUS_LABEL[r.status]}</Pill>
                    <span className="text-xs text-mute">{formatDate(r.createdAt, "short")}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-between text-[0.7rem] uppercase tracking-[0.2em]">
          {page > 1 ? <Link href={href(tab.id, type, page - 1)} className="text-gold hover:text-gold-soft">Previous</Link> : <span />}
          <span className="text-mute">Page {page} of {pages} · {formatNumber(total)} reports</span>
          {page < pages ? <Link href={href(tab.id, type, page + 1)} className="text-gold hover:text-gold-soft">Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}
