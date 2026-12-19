import Link from "next/link";
import { connection } from "next/server";
import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import { currentActor } from "@/server/actor";
import { signOutAction } from "@/app/(auth)/actions";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { AccountUnread, MessageCount } from "@/components/member/unread";
import { unreadMessageCount } from "@/lib/messages";
import { unreadNotificationCount } from "@/server/services/notifications";

/** Desktop account area. Reads the session, so it must render inside <Suspense>. */
export async function AccountNav() {
  await connection(); // request-time: Auth.js reads cookies and uses crypto
  const user = await currentActor();
  if (!user) {
    return (
      <>
        <Link href="/login" className="whitespace-nowrap text-[0.7rem] font-medium uppercase tracking-[0.26em] text-bone/80 transition-colors hover:text-gold">
          Sign in
        </Link>
        <ButtonLink href="/pricing" size="sm">Sell your horse</ButtonLink>
      </>
    );
  }
  const [messages, notifications] = await Promise.all([unreadMessageCount(user.id), unreadNotificationCount(user.id)]);
  return (
    <>
      {user.role === "ADMIN" && (
        <Link href="/admin/listings" className="inline-flex items-center gap-2 text-[0.7rem] font-medium uppercase tracking-[0.22em] text-gold transition-colors hover:text-gold-soft">
          <ShieldCheck className="size-4" strokeWidth={1.5} aria-hidden />
          Admin
        </Link>
      )}
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-2 text-[0.7rem] font-medium uppercase tracking-[0.22em] text-bone/80 transition-colors hover:text-gold"
      >
        <span className="relative">
          <UserRound className="size-4" strokeWidth={1.5} aria-hidden />
          <AccountUnread initial={{ messages, notifications }} />
        </span>
        {user.name?.split(" ")[0] ?? "Account"}
      </Link>
      <form action={signOutAction}>
        <button type="submit" className="inline-flex items-center text-bone/60 transition-colors hover:text-gold" aria-label="Sign out">
          <LogOut className="size-4" strokeWidth={1.5} />
        </button>
      </form>
      <ButtonLink href="/pricing" size="sm">Sell your horse</ButtonLink>
    </>
  );
}

export async function MobileAccountNav() {
  await connection(); // request-time: Auth.js reads cookies and uses crypto
  const user = await currentActor();
  if (!user) {
    return (
      <>
        <ButtonLink href="/pricing" size="lg">Sell your horse</ButtonLink>
        <ButtonLink href="/login" variant="outline" size="lg">Sign in</ButtonLink>
      </>
    );
  }
  const unread = await unreadMessageCount(user.id);
  return (
    <>
      {user.role === "ADMIN" && <ButtonLink href="/admin/listings" variant="outline" size="lg">Admin</ButtonLink>}
      <ButtonLink href="/dashboard" size="lg">My account</ButtonLink>
      <ButtonLink href="/dashboard/messages" variant="outline" size="lg">Messages<MessageCount initial={unread} /></ButtonLink>
      <form action={signOutAction}>
        <button type="submit" className={buttonClasses("outline", "lg", "w-full")}>Sign out</button>
      </form>
    </>
  );
}

export function AccountNavFallback() {
  return <span className="block h-9 w-56" aria-hidden />;
}
