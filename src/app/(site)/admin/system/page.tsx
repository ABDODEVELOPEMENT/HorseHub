import type { Metadata } from "next";
import { Suspense } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { checkReadiness, databaseOverview, integrations } from "@/server/health";

export const metadata: Metadata = { title: "System" };

export default function SystemPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <System />
    </Suspense>
  );
}

const size = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);

async function System() {
  await requireAdmin("/admin/system");
  const [readiness, database] = await Promise.all([checkReadiness(), databaseOverview()]);
  const figures = [
    { label: "Database", value: readiness.ready ? `Answers in ${readiness.databaseMs} ms` : "Not answering" },
    { label: "Version", value: `PostgreSQL ${database.version.split(" ")[0]}` },
    { label: "Size", value: size(database.bytes) },
    { label: "Connections", value: `${database.connections} of ${database.maxConnections}` },
    { label: "Jobs waiting", value: `${formatNumber(database.jobs.QUEUED ?? 0)}${database.oldestQueued ? `, oldest due ${formatDateTime(database.oldestQueued)}` : ""}` },
    { label: "Jobs failed", value: formatNumber(database.jobs.FAILED ?? 0) },
  ];
  return (
    <>
      <header>
        <h1 className="text-5xl uppercase leading-none text-bone">System</h1>
        <p className="mt-4 text-sm text-mute-2">State of this server at the moment the page was opened.</p>
      </header>
      <dl className="mt-10 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {figures.map((f) => (
          <div key={f.label} className="bg-ink p-5">
            <dt className="eyebrow">{f.label}</dt>
            <dd className="mt-2 text-bone">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-2">
        <section aria-labelledby="integrations-title">
          <h2 id="integrations-title" className="text-2xl uppercase text-bone">Integrations</h2>
          <dl className="mt-6 divide-y divide-line border border-line text-sm">
            {integrations().map((i) => (
              <div key={i.name} className="flex justify-between gap-6 px-5 py-3.5">
                <dt className="text-mute-2">{i.name}</dt>
                <dd className={i.value ? "text-right text-bone" : "text-right text-mute"}>{i.value ?? "Not configured"}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section aria-labelledby="tables-title">
          <h2 id="tables-title" className="text-2xl uppercase text-bone">Largest tables</h2>
          <div className="mt-6 overflow-x-auto border border-line" tabIndex={0} role="region" aria-labelledby="tables-title">
            <table className="w-full min-w-[26rem] text-left text-sm">
              <thead className="border-b border-line text-[0.66rem] uppercase tracking-[0.18em] text-mute">
                <tr>{["Table", "Rows", "Size", "Full scans", "Index scans"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-normal">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line text-mute-2">
                {database.tables.map((t) => (
                  <tr key={t.name}>
                    <th scope="row" className="px-4 py-2.5 text-left font-normal text-bone">{t.name}</th>
                    <td className="px-4 py-2.5">{formatNumber(t.rows)}</td>
                    <td className="px-4 py-2.5">{size(t.bytes)}</td>
                    <td className="px-4 py-2.5">{formatNumber(t.seqScans)}</td>
                    <td className="px-4 py-2.5">{formatNumber(t.indexScans)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-mute">Row counts are PostgreSQL&apos;s estimates.</p>
        </section>
      </div>
    </>
  );
}
