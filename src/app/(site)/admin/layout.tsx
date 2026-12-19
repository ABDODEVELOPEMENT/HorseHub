import type { Metadata } from "next";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { connection } from "next/server";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { db } from "@/lib/db";
import { currentActor } from "@/server/actor";
import { can } from "@/server/authz";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin | HorseHub" }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="container-site pb-24 pt-28 md:pt-36">
      <Suspense fallback={<div className="h-[40rem] animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading" />}>
        <AdminGate>{children}</AdminGate>
      </Suspense>
    </div>
  );
}

/**
 * Shows the staff header only to admins. It does not throw: each admin page calls
 * requireAdmin() itself and renders the 404 for everyone else.
 */
async function AdminGate({ children }: { children: React.ReactNode }) {
  await connection();
  const actor = await currentActor();
  if (!can(actor, "listing:moderate")) return children;
  const openReports = await db.report.count({ where: { status: "OPEN" } });
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <p className="eyebrow flex items-center gap-2 text-gold">
          <ShieldCheck className="size-4" strokeWidth={1.5} aria-hidden />
          HorseHub staff
        </p>
        <AdminTabs openReports={openReports} />
      </div>
      <div className="mt-10">{children}</div>
    </>
  );
}
