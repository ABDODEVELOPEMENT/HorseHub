import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { buttonClasses } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { formatDateTime, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { describeDevice } from "@/lib/user-agent";
import { AUDIT_ACTIONS, listAuditEvents, type AuditAction } from "@/server/services/audit";
import { idSchema } from "@/server/validate";

export const metadata: Metadata = { title: "Audit log" };

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <Audit searchParams={searchParams} />
    </Suspense>
  );
}

const TARGET_PATH: Record<string, string> = { user: "/admin/users", horse: "/admin/listings", equipment: "/admin/equipment", report: "/admin/reports" };

async function Audit({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireAdmin("/admin/audit");
  const raw = await searchParams;
  const action = typeof raw.action === "string" && raw.action in AUDIT_ACTIONS ? (raw.action as AuditAction) : undefined;
  const accountId = idSchema.safeParse(raw.account).data;
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(raw.page)) || 1));
  const { events, total, pages } = await listAuditEvents({ action, accountId, page });
  const href = (n: number) => `/admin/audit?${new URLSearchParams({ ...(action ? { action } : {}), ...(accountId ? { account: accountId } : {}), page: String(n) })}`;

  return (
    <>
      <header>
        <h1 className="text-5xl uppercase leading-none text-bone">Audit log</h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mute-2">
          Sign-ins, staff decisions and other sensitive changes. Entries can&apos;t be edited, and are removed after one year. Addresses are stored only as a keyed hash.
        </p>
      </header>

      <form action="/admin/audit" className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-end">
        {accountId && <input type="hidden" name="account" value={accountId} />}
        <div className="sm:w-80">
          <label htmlFor="audit-action" className="eyebrow mb-2 block">Event</label>
          <select id="audit-action" name="action" defaultValue={action ?? ""} className={inputClass}>
            <option value="">All events</option>
            {Object.entries(AUDIT_ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <button type="submit" className={buttonClasses("outline", "md")}>Filter</button>
        {(action || accountId) && <Link href="/admin/audit" className="pb-3 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">Show everything</Link>}
      </form>

      {events.length === 0 ? (
        <p className="mt-10 border border-dashed border-line-strong px-6 py-16 text-center text-sm text-mute-2">No events match.</p>
      ) : (
        <div className="mt-8 overflow-x-auto border border-line" tabIndex={0} role="region" aria-label="Audit events">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="border-b border-line text-[0.66rem] uppercase tracking-[0.18em] text-mute">
              <tr>{["When", "Event", "By", "About", "Device", "Request"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {events.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3 text-mute-2"><time dateTime={e.createdAt.toISOString()}>{formatDateTime(e.createdAt)}</time></td>
                  <td className="px-4 py-3 text-bone">
                    {AUDIT_ACTIONS[e.action as AuditAction] ?? e.action}
                    {e.metadata && <span className="mt-1 block text-xs text-mute">{Object.entries(e.metadata as Record<string, unknown>).map(([k, v]) => `${k}: ${v}`).join(" · ")}</span>}
                  </td>
                  <td className="px-4 py-3 text-mute-2">
                    {e.actorId ? <Link href={`/admin/audit?account=${e.actorId}`} className="hover:text-gold">{e.actor?.name ?? e.actor?.email ?? "Deleted account"}</Link> : "Not signed in"}
                  </td>
                  <td className="px-4 py-3 text-mute-2">
                    {e.targetType && e.targetId ? (
                      <Link href={`${TARGET_PATH[e.targetType]}/${e.targetId}`} className="hover:text-gold">{e.targetUser?.name ?? e.targetUser?.email ?? `${e.targetType} …${e.targetId.slice(-6)}`}</Link>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-mute">{describeDevice(e.userAgent)}{e.ipHash && <span className="block">address {e.ipHash.slice(0, 6)}</span>}</td>
                  <td className="px-4 py-3 font-mono text-xs text-mute">{e.requestId?.slice(0, 8) ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-between text-[0.7rem] uppercase tracking-[0.2em]">
          {page > 1 ? <Link href={href(page - 1)} className="text-gold hover:text-gold-soft">Previous</Link> : <span />}
          <span className="text-mute">Page {page} of {pages} · {formatNumber(total)} events</span>
          {page < pages ? <Link href={href(page + 1)} className="text-gold hover:text-gold-soft">Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}
