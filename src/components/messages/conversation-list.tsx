import Image from "next/image";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { formatDate } from "@/lib/format";
import type { ConversationSummary } from "@/lib/messages";
import { cn } from "@/lib/cn";

export function ConversationList({ conversations, userId, activeId, compact }: { conversations: ConversationSummary[]; userId: string; activeId?: string; compact?: boolean }) {
  return (
    <ul className="divide-y divide-line border border-line">
      {conversations.map((c) => {
        const iAmBuyer = c.buyerId === userId;
        const other = (iAmBuyer ? c.seller.name : c.buyer.name) ?? "Member";
        const subject = c.horse?.name ?? c.equipment?.title ?? "Listing removed";
        const thumb = c.horse?.media[0]?.url ?? c.equipment?.media[0]?.url;
        const last = c.messages[0];
        const unread = c._count.messages;
        const active = c.id === activeId;
        return (
          <li key={c.id}>
            <Link
              href={`/dashboard/messages/${c.id}`}
              aria-current={active ? "page" : undefined}
              className={cn("flex items-start gap-4 p-4 transition-colors hover:bg-ink-2 md:p-5", active && "bg-ink-2")}
            >
              <span className="relative size-12 shrink-0 overflow-hidden bg-ink-3">
                {thumb ? (
                  <Image src={thumb} alt="" fill sizes="96px" quality={70} className="object-cover" />
                ) : (
                  <MessageSquare className="absolute inset-0 m-auto size-4 text-mute" strokeWidth={1.5} aria-hidden />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn("truncate text-sm", unread ? "font-medium text-bone" : "text-bone/85")}>{other}</span>
                  <time dateTime={c.lastMessageAt.toISOString()} className="shrink-0 text-[0.68rem] text-mute">{formatDate(c.lastMessageAt, "short")}</time>
                </span>
                <span className="mt-0.5 block truncate text-[0.68rem] uppercase tracking-[0.16em] text-gold/80">
                  {iAmBuyer ? "Buying" : "Selling"} · {subject}
                </span>
                {!compact && last && (
                  <span className={cn("mt-1.5 block truncate text-sm", unread ? "text-bone" : "text-mute-2")}>
                    {last.senderId === userId ? "You: " : ""}{last.body}
                  </span>
                )}
              </span>
              {unread > 0 && (
                <span className="mt-1 shrink-0 bg-gold px-2 py-0.5 text-[0.62rem] font-medium text-ink" aria-label={`${unread} unread`}>{unread}</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
