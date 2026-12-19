import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import { NotificationList } from "@/components/member/notification-list";
import { RefreshOn } from "@/components/member/unread";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAccount } from "@/lib/session";
import { listNotifications } from "@/server/services/notifications";
import { idSchema } from "@/server/validate";
import { markAllNotificationsReadAction } from "./actions";

export const metadata: Metadata = { title: "Notifications", robots: { index: false, follow: false } };

export default function NotificationsPage({ searchParams }: PageProps<"/dashboard/notifications">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading notifications" />}>
      <Notifications searchParams={searchParams} />
    </Suspense>
  );
}

async function Notifications({ searchParams }: { searchParams: PageProps<"/dashboard/notifications">["searchParams"] }) {
  const user = await requireAccount("/dashboard/notifications");
  const cursor = idSchema.safeParse((await searchParams).after).data;
  const { items, nextCursor } = await listNotifications(user, { cursor, limit: 20 });

  return (
    <>
      <RefreshOn events={["notification.created"]} />
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Account</p>
          <h1 className="mt-4 text-5xl uppercase leading-none text-bone">Notifications</h1>
          <p className="mt-4 text-sm text-mute-2">Decisions about your listings, your account and your reports.</p>
        </div>
        {items.some((n) => !n.readAt) && (
          <form action={markAllNotificationsReadAction}>
            <Button type="submit" variant="outline" size="sm">Mark all as read</Button>
          </form>
        )}
      </header>
      <div className="mt-10">
        {items.length === 0 ? (
          <EmptyState icon={Bell} title="Nothing yet" description="When our team reviews a listing or something changes on your account, you'll see it here." action={{ href: "/dashboard", label: "Back to overview" }} />
        ) : (
          <NotificationList items={items.map((n) => ({ ...n, createdAt: n.createdAt.toISOString(), read: !!n.readAt }))} />
        )}
      </div>
      {nextCursor && (
        <p className="mt-8 text-center">
          <Link href={`/dashboard/notifications?after=${nextCursor}`} className="text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">Earlier notifications</Link>
        </p>
      )}
    </>
  );
}
