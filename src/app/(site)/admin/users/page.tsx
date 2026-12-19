import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Flag, Search } from "lucide-react";
import { Pill } from "@/components/ui/badges";
import { inputClass } from "@/components/forms/field";
import { parseUserFilters, ROLE_LABEL, searchUsers, userCounts, userFilterQuery, VERIFICATION_LABEL } from "@/lib/admin-users";
import { formatDate, formatNumber } from "@/lib/format";
import { requireAdmin } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Members" };

export default function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}

const selectClass = cn(inputClass, "py-2.5");

async function Users({ searchParams }: { searchParams: PageProps<"/admin/users">["searchParams"] }) {
  await requireAdmin("/admin/users");
  const f = parseUserFilters(await searchParams);
  const [counts, { users, total, pages }] = await Promise.all([userCounts(), searchUsers(f)]);
  const filtered = !!(f.q || f.role || f.status || f.verification);

  return (
    <>
      <header>
        <h1 className="text-5xl uppercase leading-none text-bone">Members</h1>
        <p className="mt-4 text-sm text-mute-2">
          {formatNumber(counts.buyers)} buyers · {formatNumber(counts.sellers)} sellers · {formatNumber(counts.admins)} staff
          {counts.suspended > 0 && <> · <Link href="/admin/users?status=SUSPENDED" className="text-red-200 hover:underline">{counts.suspended} suspended</Link></>}
          {counts.pendingVerification > 0 && <> · <Link href="/admin/users?verification=PENDING" className="text-gold hover:underline">{counts.pendingVerification} awaiting verification</Link></>}
        </p>
      </header>

      <form role="search" className="mt-10 grid gap-3 md:grid-cols-[minmax(0,1fr)_10rem_10rem_12rem_auto]">
        <div className="relative">
          <label htmlFor="users-q" className="sr-only">Search by name, email or profile address</label>
          <input id="users-q" name="q" defaultValue={f.q} placeholder="Name, email or profile address" className={cn(inputClass, "py-2.5 pr-10")} />
          <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden />
        </div>
        <label className="sr-only" htmlFor="users-role">Role</label>
        <select id="users-role" name="role" defaultValue={f.role ?? ""} className={selectClass}>
          <option value="">Any role</option>
          <option value="BUYER">Buyers</option>
          <option value="SELLER">Sellers</option>
          <option value="ADMIN">Staff</option>
        </select>
        <label className="sr-only" htmlFor="users-status">Status</label>
        <select id="users-status" name="status" defaultValue={f.status ?? ""} className={selectClass}>
          <option value="">Any status</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
        </select>
        <label className="sr-only" htmlFor="users-verification">Verification</label>
        <select id="users-verification" name="verification" defaultValue={f.verification ?? ""} className={selectClass}>
          <option value="">Any verification</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending</option>
          <option value="UNVERIFIED">Not verified</option>
          <option value="REJECTED">Declined</option>
        </select>
        <div className="flex gap-3">
          <button type="submit" className="border border-gold px-5 text-[0.7rem] uppercase tracking-[0.2em] text-gold transition-colors hover:bg-gold hover:text-ink">Filter</button>
          {filtered && <Link href="/admin/users" className="self-center text-[0.68rem] uppercase tracking-[0.2em] text-mute hover:text-bone">Clear</Link>}
        </div>
      </form>

      <p className="mt-8 text-xs text-mute">{formatNumber(total)} {total === 1 ? "account" : "accounts"}{filtered ? " match" : ""}</p>

      {users.length === 0 ? (
        <p className="mt-4 border border-dashed border-line-strong px-6 py-16 text-center text-sm text-mute-2">No accounts match these filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-[0.68rem] uppercase tracking-[0.2em] text-mute">
              <tr>
                <th className="py-3 font-normal">Member</th>
                <th className="font-normal">Role</th>
                <th className="font-normal">Status</th>
                <th className="text-right font-normal">Horses</th>
                <th className="text-right font-normal">Equipment</th>
                <th className="text-right font-normal">Open reports</th>
                <th className="text-right font-normal">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-4 pr-4">
                    <Link href={`/admin/users/${u.id}`} className="text-bone hover:text-gold">{u.name ?? "—"}</Link>
                    <p className="text-xs text-mute">{u.email}</p>
                  </td>
                  <td>
                    <span className="text-mute-2">{ROLE_LABEL[u.role]}</span>
                    {u.role !== "BUYER" && <p className={cn("text-xs", u.verificationStatus === "VERIFIED" ? "text-gold" : "text-mute")}>{VERIFICATION_LABEL[u.verificationStatus]}</p>}
                  </td>
                  <td><Pill className={cn(u.status === "SUSPENDED" && "border-red-400/50 text-red-200")}>{u.status === "ACTIVE" ? "Active" : "Suspended"}</Pill></td>
                  <td className="text-right text-mute-2">{formatNumber(u._count.horses)}</td>
                  <td className="text-right text-mute-2">{formatNumber(u._count.equipment)}</td>
                  <td className="text-right">
                    {u._count.reportsAgainst > 0 ? (
                      <span className="inline-flex items-center gap-1 text-red-200"><Flag className="size-3" aria-hidden />{u._count.reportsAgainst}</span>
                    ) : <span className="text-mute">0</span>}
                  </td>
                  <td className="text-right text-xs text-mute">{formatDate(u.createdAt, "short")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-10 flex items-center justify-between text-[0.7rem] uppercase tracking-[0.2em]">
          {f.page > 1 ? <Link href={`/admin/users${userFilterQuery(f, { page: f.page - 1 })}`} className="text-gold hover:text-gold-soft">Previous</Link> : <span />}
          <span className="text-mute">Page {f.page} of {pages}</span>
          {f.page < pages ? <Link href={`/admin/users${userFilterQuery(f, { page: f.page + 1 })}`} className="text-gold hover:text-gold-soft">Next</Link> : <span />}
        </nav>
      )}
    </>
  );
}
