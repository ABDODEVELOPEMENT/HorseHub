import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Eye, Inbox, Store } from "lucide-react";
import { ConversationList } from "@/components/messages/conversation-list";
import { FormMessage } from "@/components/forms/field";
import { ButtonLink } from "@/components/ui/button";
import { Pill } from "@/components/ui/badges";
import { db } from "@/lib/db";
import { listConversations, unreadMessageCount } from "@/lib/messages";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";
import { getPlan } from "@/lib/plans";
import { requireAccount } from "@/lib/session";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Your account", robots: { index: false, follow: false } };

const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft", PENDING_REVIEW: "In review", ACTIVE: "Live", REJECTED: "Changes needed", SOLD: "Sold", ARCHIVED: "Archived",
};

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const account = await requireAccount("/dashboard");
  const userId = account.id;
  const { checkout } = await searchParams;

  const { user, conversations, listings, subscription, unread, saved, conversationCount } = await loadDashboard(userId);
  if (!user) redirect("/login");

  const isSeller = user.role === "SELLER" || user.role === "ADMIN";
  const plan = getPlan(subscription?.plan ?? "FREE");

  return (
    <>
      <header className="flex flex-col gap-6 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow">{isSeller ? "Seller account" : "Buyer account"}</p>
          <h1 className="mt-4 text-5xl uppercase leading-none text-bone md:text-6xl">Hello, {user.name?.split(" ")[0] ?? "there"}</h1>
          <p className="mt-4 text-sm text-mute-2">{user.email} · Member since {formatDate(user.createdAt, "short")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {isSeller && user.slug && <ButtonLink href={`/sellers/${user.slug}`} variant="outline" size="sm">Public profile</ButtonLink>}
          <ButtonLink href="/horses-for-sale" size="sm">Browse horses</ButtonLink>
        </div>
      </header>

      {checkout === "processing" && (
        <FormMessage kind="success" className="mt-8">
          Thank you. Stripe is confirming your payment — your plan updates here as soon as the confirmation arrives.
        </FormMessage>
      )}

      <dl className="mt-10 grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        <Stat label="Conversations" value={formatNumber(conversationCount)} href="/dashboard/messages" />
        <Stat label="Unread messages" value={formatNumber(unread)} href="/dashboard/messages?filter=unread" />
        <Stat label="Saved listings" value={formatNumber(saved)} href="/dashboard/favorites" />
        <Stat label="Plan" value={plan.name} href="#plan" />
      </dl>

      {isSeller && (
        <section id="listings" aria-labelledby="listings-title" className="mt-20 scroll-mt-28">
          <div className="flex items-end justify-between gap-6">
            <h2 id="listings-title" className="text-3xl uppercase text-bone">Your listings</h2>
            <Link href="/dashboard/listings" className="text-[0.72rem] uppercase tracking-[0.22em] text-gold hover:text-gold-soft">Manage listings</Link>
          </div>
          {listings.length === 0 ? (
            <div className="mt-8 flex items-start gap-4 border border-dashed border-line-strong p-8 text-sm text-mute-2">
              <Store className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.25} aria-hidden />
              <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><p>You have no listings yet. Create your first listing — it stays a private draft until you submit it.</p><ButtonLink href="/dashboard/listings/new" size="sm">Create a listing</ButtonLink></div>
            </div>
          ) : (
            <div className="mt-8 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-[0.68rem] uppercase tracking-[0.2em] text-mute">
                  <tr><th className="py-3 font-normal">Horse</th><th className="font-normal">Status</th><th className="font-normal">Price</th><th className="text-right font-normal">Views (14 d)</th><th className="text-right font-normal">Inquiries (14 d)</th><th className="text-right font-normal">All-time views</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {listings.map((h) => {
                    const views = h.dailyStats.reduce((a, s) => a + s.views, 0);
                    const inquiries = h.dailyStats.reduce((a, s) => a + s.inquiries, 0);
                    return (
                      <tr key={h.id}>
                        <td className="py-4 text-bone">
                          <Link href={`/dashboard/listings/${h.id}/edit`} className="hover:text-gold">{h.name}</Link>
                        </td>
                        <td><Pill className={cn(h.status === "ACTIVE" && "border-gold/60 text-gold")}>{STATUS_LABEL[h.status]}</Pill></td>
                        <td className="text-mute-2">{formatPrice(h.priceAmount, h.currency, { onRequest: h.priceOnRequest })}</td>
                        <td className="text-right text-bone">{formatNumber(views)}</td>
                        <td className="text-right text-bone">{formatNumber(inquiries)}</td>
                        <td className="text-right text-mute-2"><span className="inline-flex items-center gap-1.5"><Eye className="size-3.5" strokeWidth={1.5} aria-hidden />{formatNumber(h.viewCount)}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section id="messages" aria-labelledby="messages-title" className="mt-20 scroll-mt-28">
        <div className="flex items-end justify-between gap-6">
          <h2 id="messages-title" className="text-3xl uppercase text-bone">Recent messages</h2>
          {conversations.length > 0 && <Link href="/dashboard/messages" className="text-[0.72rem] uppercase tracking-[0.22em] text-gold hover:text-gold-soft">Open inbox</Link>}
        </div>
        {conversations.length === 0 ? (
          <div className="mt-8 flex items-start gap-4 border border-dashed border-line-strong p-8 text-sm text-mute-2">
            <Inbox className="mt-0.5 size-5 shrink-0 text-gold" strokeWidth={1.25} aria-hidden />
            <p>No conversations yet. {isSeller ? "Buyer inquiries about your horses and equipment will appear here." : <>Find a horse you like and use <em>Contact seller</em> — the conversation will appear here.</>}</p>
          </div>
        ) : (
          <div className="mt-8"><ConversationList conversations={conversations.slice(0, 5)} userId={userId} /></div>
        )}
      </section>

      <section id="plan" aria-labelledby="plan-title" className="mt-20 scroll-mt-28 border border-line p-8">
        <h2 id="plan-title" className="eyebrow">Membership</h2>
        <p className="mt-4 text-2xl uppercase text-bone">{plan.name}</p>
        <p className="mt-2 text-sm text-mute-2">
          {subscription
            ? `${subscription.cancelAtPeriodEnd ? "Ends" : "Renews"} on ${formatDate(subscription.currentPeriodEnd)}.${subscription.status === "PAST_DUE" ? " Your last payment failed — please update your payment method." : ""}`
            : "You are on the free Basic plan."}
        </p>
        {!subscription && isSeller && <ButtonLink href="/pricing" variant="outline" size="sm" className="mt-6">Compare plans</ButtonLink>}
      </section>
    </>
  );
}

/** Data for the account page; kept outside the component so the time window is not computed during render. */
async function loadDashboard(userId: string) {
  const since = new Date(Date.now() - 14 * 86_400_000);
  const [user, conversations, listings, subscription, unread, savedHorses, savedItems, conversationCount] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true, email: true, role: true, slug: true, verificationStatus: true, createdAt: true } }),
    listConversations(userId, "all", 5),
    db.horse.findMany({
      where: { sellerId: userId },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, name: true, slug: true, status: true, priceAmount: true, currency: true, priceOnRequest: true, viewCount: true, featuredUntil: true,
        dailyStats: { where: { date: { gte: since } }, select: { views: true, inquiries: true } },
      },
    }),
    db.subscription.findFirst({ where: { userId, status: { in: ["ACTIVE", "TRIALING", "PAST_DUE"] } }, orderBy: { currentPeriodEnd: "desc" } }),
    unreadMessageCount(userId),
    db.favorite.count({ where: { userId } }),
    db.equipmentFavorite.count({ where: { userId } }),
    db.conversation.count({ where: { OR: [{ buyerId: userId }, { sellerId: userId }] } }),
  ]);
  return { user, conversations, listings, subscription, unread, saved: savedHorses + savedItems, conversationCount };
}

function Stat({ label, value, href }: { label: string; value: string; href: string }) {
  return (
    <div className="relative bg-ink p-6 transition-colors hover:bg-ink-2">
      <dt className="text-[0.68rem] uppercase tracking-[0.2em] text-mute">
        <Link href={href} className="after:absolute after:inset-0">{label}</Link>
      </dt>
      <dd className="mt-2 font-display text-3xl text-bone">{value}</dd>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse space-y-8" aria-busy="true" aria-label="Loading your account">
      <div className="h-3 w-32 bg-ink-3" />
      <div className="h-14 w-72 bg-ink-2" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 bg-ink-2" />)}</div>
      <div className="h-64 bg-ink-2" />
    </div>
  );
}
