"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { NotificationType } from "@prisma/client";
import { BadgeCheck, CircleAlert, CircleCheck, Flag, ShieldAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";

type Item = { id: string; type: NotificationType; title: string; body: string; href: string | null; createdAt: string; read: boolean };

const ICON: Record<NotificationType, LucideIcon> = {
  LISTING_APPROVED: CircleCheck,
  LISTING_CHANGES_REQUESTED: CircleAlert,
  LISTING_UNPUBLISHED: CircleAlert,
  SELLER_VERIFIED: BadgeCheck,
  SELLER_UNVERIFIED: CircleAlert,
  REPORT_REVIEWED: Flag,
  SECURITY: ShieldAlert,
};

const markRead = (id: string) =>
  fetch("/api/v1/notifications/read", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: [id] }) });

export function NotificationList({ items }: { items: Item[] }) {
  const router = useRouter();
  // Read here already, before the server's copy of the page says so.
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());

  const open = (item: Item) => {
    if (item.read || opened.has(item.id)) return;
    setOpened((s) => new Set(s).add(item.id));
    markRead(item.id).then(() => router.refresh(), () => {});
  };

  return (
    <ul className="divide-y divide-line border border-line">
      {items.map((n) => {
        const Icon = ICON[n.type];
        const read = n.read || opened.has(n.id);
        const content = (
          <>
            <Icon className={cn("mt-0.5 size-5 shrink-0", read ? "text-mute" : "text-gold")} strokeWidth={1.5} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className={cn("block text-sm", read ? "text-bone/85" : "font-medium text-bone")}>
                {n.title}
                {!read && <span className="sr-only"> (new)</span>}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-mute-2">{n.body}</span>
              <time dateTime={n.createdAt} className="mt-2 block text-xs text-mute">{formatDateTime(n.createdAt)}</time>
            </span>
            {!read && <span className="mt-2 size-2 shrink-0 rounded-full bg-gold" aria-hidden />}
          </>
        );
        const row = "flex w-full items-start gap-4 p-5 text-left transition-colors hover:bg-ink-2";
        return (
          <li key={n.id}>
            {n.href ? (
              <Link href={n.href} onClick={() => open(n)} className={row}>{content}</Link>
            ) : (
              <button type="button" onClick={() => open(n)} className={row}>{content}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
