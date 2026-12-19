import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export const INBOX_FILTERS = [
  { id: "all", label: "All" },
  { id: "unread", label: "Unread" },
  { id: "buying", label: "Buying" },
  { id: "selling", label: "Selling" },
] as const;

export type InboxFilter = (typeof INBOX_FILTERS)[number]["id"];

export function inboxFilter(value: string | string[] | undefined): InboxFilter {
  return INBOX_FILTERS.find((f) => f.id === value)?.id ?? "all";
}

const mine = (userId: string): Prisma.ConversationWhereInput => ({ OR: [{ buyerId: userId }, { sellerId: userId }] });
const unreadFor = (userId: string): Prisma.MessageWhereInput => ({ readAt: null, senderId: { not: userId } });

/** Messages from the other side that this member has not opened yet. */
export function unreadMessageCount(userId: string) {
  return db.message.count({ where: { ...unreadFor(userId), conversation: mine(userId) } });
}

const photo = { where: { type: "IMAGE" as const }, orderBy: { position: "asc" as const }, take: 1, select: { url: true } };

export async function listConversations(userId: string, filter: InboxFilter, take = 50) {
  const where: Prisma.ConversationWhereInput =
    filter === "buying" ? { buyerId: userId } : filter === "selling" ? { sellerId: userId } : mine(userId);
  if (filter === "unread") where.messages = { some: unreadFor(userId) };

  return db.conversation.findMany({
    where,
    orderBy: { lastMessageAt: "desc" },
    take,
    select: {
      id: true, buyerId: true, sellerId: true, lastMessageAt: true,
      horse: { select: { name: true, slug: true, status: true, media: photo } },
      equipment: { select: { title: true, slug: true, status: true, media: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      buyer: { select: { name: true } },
      seller: { select: { name: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { body: true, senderId: true } },
      _count: { select: { messages: { where: unreadFor(userId) } } },
    },
  });
}

export type ConversationSummary = Awaited<ReturnType<typeof listConversations>>[number];

/** A conversation the member takes part in, or null (also for someone else's thread). */
export async function getConversation(userId: string, id: string) {
  return db.conversation.findFirst({
    where: { id, ...mine(userId) },
    select: {
      id: true, buyerId: true, sellerId: true, createdAt: true,
      horse: { select: { id: true, name: true, slug: true, status: true, priceAmount: true, currency: true, priceOnRequest: true, media: photo } },
      equipment: { select: { id: true, title: true, slug: true, status: true, priceAmount: true, currency: true, media: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } },
      buyer: { select: { id: true, name: true, status: true } },
      seller: { select: { id: true, name: true, slug: true, status: true, verificationStatus: true } },
    },
  });
}

export type ConversationThread = NonNullable<Awaited<ReturnType<typeof getConversation>>>;

/** Only listings the public can open get a link from the inbox. */
export const isPublicListing = (status: string) => status === "ACTIVE" || status === "SOLD";
