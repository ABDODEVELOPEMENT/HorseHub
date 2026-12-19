"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { changeUserRoleAction, reactivateUserAction, sendPasswordResetAction, suspendUserAction } from "@/app/(site)/admin/users/actions";
import type { AdminResult } from "@/app/(site)/admin/listings/actions";
import { cn } from "@/lib/cn";

type Role = "BUYER" | "SELLER" | "ADMIN";
type Props = { userId: string; role: Role; status: "ACTIVE" | "SUSPENDED"; isSelf: boolean; email: string };

const ROLE_HELP: Record<Role, string> = {
  BUYER: "Can browse, save and message sellers. Cannot list.",
  SELLER: "Can list horses and equipment and has a public profile.",
  ADMIN: "Full staff access: review queues, reports and accounts.",
};

function Result({ result }: { result: AdminResult | null }) {
  if (!result) return null;
  return <p role="status" className={cn("text-xs leading-relaxed", result.ok ? "text-gold" : "text-red-300")}>{result.ok ? result.message : result.error}</p>;
}

export function UserActions({ userId, role, status, isSelf, email }: Props) {
  const router = useRouter();
  const uid = useId();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<AdminResult | null>(null);
  const [nextRole, setNextRole] = useState<Role>(role);
  const [confirmRole, setConfirmRole] = useState(false);
  const [suspending, setSuspending] = useState(false);
  const [reason, setReason] = useState("");

  const run = (fn: () => Promise<AdminResult>, after?: () => void) =>
    startTransition(async () => {
      setResult(null);
      const res = await fn();
      setResult(res);
      if (res.ok) {
        after?.();
        router.refresh();
      }
    });

  if (isSelf) {
    return <p className="text-sm text-mute-2">This is your own account. Another staff member has to change its role or status.</p>;
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby={`${uid}-role`} className="space-y-3">
        <h3 id={`${uid}-role`} className="eyebrow">Role</h3>
        <label htmlFor={`${uid}-role-select`} className="sr-only">Role</label>
        <select
          id={`${uid}-role-select`}
          value={nextRole}
          onChange={(e) => { setNextRole(e.target.value as Role); setConfirmRole(false); setResult(null); }}
          className={inputClass}
          disabled={pending}
        >
          <option value="BUYER">Buyer</option>
          <option value="SELLER">Seller</option>
          <option value="ADMIN">Staff (admin)</option>
        </select>
        <p className="text-xs text-mute">{ROLE_HELP[nextRole]}</p>
        {nextRole !== role &&
          (confirmRole ? (
            <div className="space-y-2 border border-gold/40 p-4">
              <p className="text-xs leading-relaxed text-mute-2">
                {nextRole === "ADMIN" ? "Give this account full staff access? Only do this for HorseHub employees." : `Change this account from ${role.toLowerCase()} to ${nextRole.toLowerCase()}?`}
              </p>
              <div className="flex gap-2">
                <Button size="sm" disabled={pending} onClick={() => run(() => changeUserRoleAction({ userId, role: nextRole }), () => setConfirmRole(false))}>Confirm</Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => { setConfirmRole(false); setNextRole(role); }}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" disabled={pending} onClick={() => setConfirmRole(true)}>Change role…</Button>
          ))}
      </section>

      <section aria-labelledby={`${uid}-status`} className="space-y-3 border-t border-line pt-6">
        <h3 id={`${uid}-status`} className="eyebrow">Account status</h3>
        {status === "ACTIVE" ? (
          suspending ? (
            <div className="space-y-3">
              <label htmlFor={`${uid}-reason`} className="block text-xs text-mute-2">Reason (sent to {email})</label>
              <textarea id={`${uid}-reason`} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} className={inputClass} maxLength={1000} />
              <p className="text-xs leading-relaxed text-mute">Suspending signs the member out, blocks sign-in and messaging, and hides their listings. Nothing is deleted.</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="border-red-400/60 text-red-200 hover:border-red-300 hover:text-red-100" disabled={pending || reason.trim().length < 10} onClick={() => run(() => suspendUserAction({ userId, reason }), () => { setSuspending(false); setReason(""); })}>
                  Suspend account
                </Button>
                <Button size="sm" variant="ghost" disabled={pending} onClick={() => setSuspending(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <Button size="sm" variant="outline" disabled={pending || role === "ADMIN"} onClick={() => { setResult(null); setSuspending(true); }}>Suspend…</Button>
          )
        ) : (
          <Button size="sm" disabled={pending} onClick={() => run(() => reactivateUserAction({ userId }))}>Reactivate account</Button>
        )}
        {role === "ADMIN" && status === "ACTIVE" && <p className="text-xs text-mute">Staff accounts can&apos;t be suspended. Change the role first.</p>}
      </section>

      <section aria-labelledby={`${uid}-password`} className="space-y-3 border-t border-line pt-6">
        <h3 id={`${uid}-password`} className="eyebrow">Password</h3>
        <p className="text-xs leading-relaxed text-mute">Sends the member a one-hour link to choose a new password. Staff never see or set passwords.</p>
        <Button size="sm" variant="outline" disabled={pending || status !== "ACTIVE"} onClick={() => run(() => sendPasswordResetAction(userId))}>Send reset link</Button>
      </section>

      <Result result={result} />
    </div>
  );
}
