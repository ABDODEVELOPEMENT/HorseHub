import type { Metadata } from "next";
import { Suspense } from "react";
import { ChangePasswordForm, SignOutEverywhereForm } from "@/components/forms/security-forms";
import { formatDateTime } from "@/lib/format";
import { requireAccount } from "@/lib/session";
import { describeDevice } from "@/lib/user-agent";
import { AUDIT_ACTIONS, recentAccountActivity, type AuditAction } from "@/server/services/audit";

export const metadata: Metadata = { title: "Security", robots: { index: false, follow: false } };

export default function SecurityPage({ searchParams }: PageProps<"/dashboard/security">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading security settings" />}>
      <Security searchParams={searchParams} />
    </Suspense>
  );
}

async function Security({ searchParams }: Pick<PageProps<"/dashboard/security">, "searchParams">) {
  const user = await requireAccount("/dashboard/security");
  const [{ done }, activity] = await Promise.all([searchParams, recentAccountActivity(user.id)]);
  // Every change adds an entry, so this key empties both forms after each one.
  const latest = activity[0]?.id;
  return (
    <>
      <header>
        <p className="eyebrow">Account</p>
        <h1 className="mt-4 text-5xl uppercase leading-none text-bone">Security</h1>
        <p className="mt-4 text-sm text-mute-2">Signed in as {user.email}.</p>
      </header>
      <div className="mt-12 grid gap-12 lg:grid-cols-2 lg:gap-16">
        <section aria-labelledby="password-title">
          <h2 id="password-title" className="text-2xl uppercase text-bone">Change password</h2>
          <p className="mb-8 mt-3 text-sm leading-relaxed text-mute-2">Every other device is signed out when you change it.</p>
          <ChangePasswordForm key={latest} done={done === "password"} />
        </section>
        <section aria-labelledby="sessions-title">
          <h2 id="sessions-title" className="text-2xl uppercase text-bone">Sign out other devices</h2>
          <p className="mb-8 mt-3 text-sm leading-relaxed text-mute-2">Use this if you signed in on a shared computer or lost a device. You stay signed in here.</p>
          <SignOutEverywhereForm key={latest} done={done === "sessions"} />
        </section>
      </div>
      <section aria-labelledby="activity-title" className="mt-16">
        <h2 id="activity-title" className="text-2xl uppercase text-bone">Recent activity</h2>
        {activity.length === 0 ? (
          <p className="mt-6 text-sm text-mute-2">No sign-ins have been recorded yet.</p>
        ) : (
          <ul className="mt-6 divide-y divide-line border border-line text-sm">
            {activity.map((a) => (
              <li key={a.id} className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <span className={a.action === "auth.login.failed" || a.action === "auth.login.blocked" ? "text-red-200" : "text-bone"}>{AUDIT_ACTIONS[a.action as AuditAction] ?? a.action}</span>
                <span className="text-xs text-mute">{describeDevice(a.userAgent)} · <time dateTime={a.createdAt.toISOString()}>{formatDateTime(a.createdAt)}</time></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
