import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { ConversationList } from "@/components/messages/conversation-list";
import { Thread } from "@/components/messages/thread";
import { RefreshOn } from "@/components/member/unread";
import { ReportForm } from "@/components/reports/report-form";
import { VerifiedSellerBadge } from "@/components/ui/badges";
import { formatPrice } from "@/lib/format";
import { getConversation, isPublicListing, listConversations } from "@/lib/messages";
import { requireAccount } from "@/lib/session";
import { listMessages } from "@/server/services/messaging";

export const metadata: Metadata = { title: "Conversation", robots: { index: false, follow: false } };

export default function ConversationPage({ params }: PageProps<"/dashboard/messages/[id]">) {
  return (
    <Suspense fallback={<div className="h-[36rem] animate-pulse bg-ink-2" aria-busy="true" aria-label="Loading conversation" />}>
      <Conversation params={params} />
    </Suspense>
  );
}

async function Conversation({ params }: { params: PageProps<"/dashboard/messages/[id]">["params"] }) {
  const { id } = await params;
  const user = await requireAccount(`/dashboard/messages/${id}`);
  const [convo, others] = await Promise.all([getConversation(user.id, id), listConversations(user.id, "all", 30)]);
  if (!convo) notFound();
  const { items, nextCursor } = await listMessages(user, convo.id, { limit: 50 });

  const iAmBuyer = convo.buyerId === user.id;
  const other = iAmBuyer ? { id: convo.seller.id, name: convo.seller.name, status: convo.seller.status } : { id: convo.buyer.id, name: convo.buyer.name, status: convo.buyer.status };
  const otherName = other.name ?? "Member";
  const listing = convo.horse
    ? { title: convo.horse.name, href: `/horses/${convo.horse.slug}`, status: convo.horse.status, photo: convo.horse.media[0]?.url, price: formatPrice(convo.horse.priceAmount, convo.horse.currency, { onRequest: convo.horse.priceOnRequest }) }
    : convo.equipment
      ? { title: convo.equipment.title, href: `/equipment/${convo.equipment.slug}`, status: convo.equipment.status, photo: convo.equipment.media[0]?.url, price: formatPrice(convo.equipment.priceAmount, convo.equipment.currency) }
      : null;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <RefreshOn events={["message.created"]} />
      <aside aria-label="Your conversations" className="hidden lg:block">
        <ConversationList conversations={others} userId={user.id} activeId={convo.id} compact />
      </aside>

      <section aria-labelledby="thread-title" className="min-w-0">
        <Link href="/dashboard/messages" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-gold lg:hidden">
          <ArrowLeft className="size-3.5" strokeWidth={1.5} aria-hidden /> All messages
        </Link>

        <header className="mt-6 flex flex-col gap-5 border border-line p-5 sm:flex-row sm:items-center lg:mt-0">
          {listing?.photo && (
            <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden bg-ink-3 sm:w-28">
              <Image src={listing.photo} alt="" fill sizes="(min-width: 640px) 224px, 100vw" quality={70} className="object-cover" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="eyebrow">{iAmBuyer ? "You're buying" : "You're selling"}</p>
            <h1 id="thread-title" className="mt-2 truncate text-2xl uppercase tracking-wide text-bone">{listing?.title ?? "Listing removed"}</h1>
            <p className="mt-1 text-sm text-mute-2">
              With {otherName}
              {listing && <> · {listing.status === "SOLD" ? "Sold" : listing.price}</>}
            </p>
            {iAmBuyer && <VerifiedSellerBadge status={convo.seller.verificationStatus} compact className="mt-2" />}
          </div>
          {listing && isPublicListing(listing.status) && (
            <Link href={listing.href} className="shrink-0 text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft">View listing</Link>
          )}
        </header>

        <Thread key={convo.id} conversationId={convo.id} otherName={otherName} canReply={other.status === "ACTIVE"} initial={{ items, nextCursor }} />

        <div>
          <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-mute">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
            Never send a deposit or bank details before you have seen the horse or item in person. HorseHub staff will never ask for payment in a message.
          </p>
          <div className="mt-6">
            <ReportForm target={{ type: "user", id: other.id }} label={`Report ${otherName}`} />
          </div>
        </div>
      </section>
    </div>
  );
}
