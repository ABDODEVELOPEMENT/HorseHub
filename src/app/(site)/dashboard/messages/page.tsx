import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Inbox } from "lucide-react";
import { ConversationList } from "@/components/messages/conversation-list";
import { RefreshOn } from "@/components/member/unread";
import { EmptyState } from "@/components/ui/empty-state";
import { INBOX_FILTERS, inboxFilter, listConversations, unreadMessageCount } from "@/lib/messages";
import { requireAccount } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Messages", robots: { index: false, follow: false } };

export default function MessagesPage({ searchParams }: PageProps<"/dashboard/messages">) {
  return (
    <Suspense fallback={<InboxSkeleton />}>
      <Messages searchParams={searchParams} />
    </Suspense>
  );
}

async function Messages({ searchParams }: { searchParams: PageProps<"/dashboard/messages">["searchParams"] }) {
  const user = await requireAccount("/dashboard/messages");
  const filter = inboxFilter((await searchParams).filter);
  const [conversations, unread] = await Promise.all([listConversations(user.id, filter), unreadMessageCount(user.id)]);

  return (
    <>
      <RefreshOn events={["message.created", "message.receipt"]} />
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">Inbox</p>
          <h1 className="mt-4 text-5xl uppercase leading-none text-bone">Messages</h1>
          <p className="mt-4 text-sm text-mute-2">
            {unread === 0 ? "You're all caught up." : `${unread} unread message${unread === 1 ? "" : "s"}.`} Conversations about horses and equipment, kept in one place.
          </p>
        </div>
      </header>

      <nav aria-label="Filter conversations" className="mt-10 flex flex-wrap gap-2">
        {INBOX_FILTERS.filter((f) => user.isSeller || f.id !== "selling").map((f) => (
          <Link
            key={f.id}
            href={f.id === "all" ? "/dashboard/messages" : `/dashboard/messages?filter=${f.id}`}
            aria-current={f.id === filter ? "page" : undefined}
            className={cn(
              "border px-4 py-2 text-[0.68rem] uppercase tracking-[0.2em] transition-colors",
              f.id === filter ? "border-gold text-gold" : "border-line-strong text-mute hover:border-bone/40 hover:text-bone",
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <div className="mt-6">
        {conversations.length === 0 ? (
          filter === "all" ? (
            <EmptyState
              icon={Inbox}
              title="No conversations yet"
              description={user.isSeller ? "Buyer inquiries about your horses and equipment will appear here." : "Find a horse or an item you like and use Contact seller — the conversation will appear here."}
              action={{ href: "/horses-for-sale", label: "Browse horses" }}
            />
          ) : (
            <p className="border border-line p-8 text-sm text-mute-2">No conversations match this filter. <Link href="/dashboard/messages" className="text-gold hover:underline">Show all</Link></p>
          )
        ) : (
          <ConversationList conversations={conversations} userId={user.id} />
        )}
      </div>
    </>
  );
}

function InboxSkeleton() {
  return (
    <div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading messages">
      <div className="h-14 w-64 bg-ink-2" />
      {[0, 1, 2, 3].map((i) => <div key={i} className="h-20 bg-ink-2" />)}
    </div>
  );
}
