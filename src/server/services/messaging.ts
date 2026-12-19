import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { absoluteUrl } from "@/lib/seo";
import { contract } from "../api/contract";
import type { Actor } from "../authz";
import { conflict, invalid, notFound, rateLimited } from "../errors";
import { publish } from "../realtime/bus";
import { idSchema, parse } from "../validate";
import { queueEmail } from "./mailer";

/**
 * Conversations between a buyer and a seller about one listing.
 *
 * Access rule: every query includes the two participants, so a conversation
 * can't be read, written or marked by anyone else, staff included.
 */
export const MESSAGE_MAX = 2000;
const HOUR_MS = 3_600_000;
const MAX_INQUIRIES_PER_HOUR = 10;
const MAX_REPLIES_PER_HOUR = 30;

export const inquiryBody = z.string().trim().min(20, "Please write at least 20 characters so the seller can help you.").max(MESSAGE_MAX, "Messages are limited to 2,000 characters.");

const sendMessageSchema = contract.sendMessage.body;

const participant = (userId: string): Prisma.ConversationWhereInput => ({ OR: [{ buyerId: userId }, { sellerId: userId }] });
/** Messages from the other side that the member has not opened. */
const unreadFor = (userId: string): Prisma.MessageWhereInput => ({ readAt: null, senderId: { not: userId }, conversation: participant(userId) });

const messageSelect = { id: true, body: true, senderId: true, clientId: true, createdAt: true, deliveredAt: true, readAt: true } satisfies Prisma.MessageSelect;
export type MessageRow = Prisma.MessageGetPayload<{ select: typeof messageSelect }>;

export type MessageStatus = "sent" | "delivered" | "read";

/** A message as the API and the thread show it. */
export function toMessageView(m: MessageRow, viewerId: string) {
  const status: MessageStatus = m.readAt ? "read" : m.deliveredAt ? "delivered" : "sent";
  return { id: m.id, body: m.body, mine: m.senderId === viewerId, clientId: m.senderId === viewerId ? m.clientId : null, createdAt: m.createdAt.toISOString(), status };
}
export type MessageView = ReturnType<typeof toMessageView>;

async function checkSendingLimit(userId: string, max: number) {
  const recent = await db.message.count({ where: { senderId: userId, createdAt: { gt: new Date(Date.now() - HOUR_MS) } } });
  if (recent >= max) throw rateLimited("You've sent a lot of messages recently. Please try again later.", HOUR_MS / 1000);
}

function todayUtc() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

/** First message to a seller. A second inquiry about the same listing continues the same conversation. */
export async function sendInquiry(actor: Actor, input: { kind: "horse" | "equipment"; listingId: string; body: string }) {
  const body = parse(inquiryBody, input.body);
  const gone = notFound(input.kind === "horse" ? "This horse is no longer available." : "This item is no longer available.");
  if (!idSchema.safeParse(input.listingId).success) throw gone;

  const available = { id: input.listingId, status: "ACTIVE" as const, seller: { status: "ACTIVE" as const } };
  const select = { id: true, slug: true, sellerId: true, seller: { select: { email: true, name: true } } } as const;
  const listing =
    input.kind === "horse"
      ? await db.horse.findFirst({ where: available, select: { ...select, name: true } }).then((h) => h && { ...h, title: h.name, path: `/horses/${h.slug}` })
      : await db.equipment.findFirst({ where: available, select: { ...select, title: true } }).then((e) => e && { ...e, path: `/equipment/${e.slug}` });
  if (!listing) throw gone;
  if (listing.sellerId === actor.id) throw invalid("You can't send an inquiry about your own listing.");
  await checkSendingLimit(actor.id, MAX_INQUIRIES_PER_HOUR);

  const now = new Date();
  const sellerId = listing.sellerId;
  const message = await db.$transaction(async (tx) => {
    const conversation =
      input.kind === "horse"
        ? await tx.conversation.upsert({
            where: { horseId_buyerId_sellerId: { horseId: listing.id, buyerId: actor.id, sellerId } },
            create: { horseId: listing.id, buyerId: actor.id, sellerId, lastMessageAt: now },
            update: { lastMessageAt: now },
          })
        : await tx.conversation.upsert({
            where: { equipmentId_buyerId_sellerId: { equipmentId: listing.id, buyerId: actor.id, sellerId } },
            create: { equipmentId: listing.id, buyerId: actor.id, sellerId, lastMessageAt: now },
            update: { lastMessageAt: now },
          });
    if (input.kind === "horse") {
      await tx.horseDailyStat.upsert({
        where: { horseId_date: { horseId: listing.id, date: todayUtc() } },
        create: { horseId: listing.id, date: todayUtc(), inquiries: 1 },
        update: { inquiries: { increment: 1 } },
      });
    }
    return tx.message.create({ data: { conversationId: conversation.id, senderId: actor.id, body }, select: { id: true, conversationId: true } });
  });

  const { conversationId } = message;
  await Promise.all([
    publish([sellerId, actor.id], { type: "message.created", conversationId, messageId: message.id, senderId: actor.id }),
    queueEmail({
      to: listing.seller.email,
      subject: `New inquiry about ${listing.title}`,
      text: `${actor.name ?? "A buyer"} sent you a message about ${listing.title}:\n\n${body}\n\nReply from your inbox: ${absoluteUrl(`/dashboard/messages/${conversationId}`)}\nThe listing: ${absoluteUrl(listing.path)}`,
    }),
  ]);
  return { conversationId, sellerName: listing.seller.name };
}

export async function sendMessage(actor: Actor, conversationId: string, input: z.input<typeof sendMessageSchema>): Promise<MessageView> {
  const { body, clientId } = parse(sendMessageSchema, input);
  const convo = await db.conversation.findFirst({
    where: { id: conversationId, ...participant(actor.id) },
    select: {
      id: true, buyerId: true,
      buyer: { select: { id: true, email: true, status: true } },
      seller: { select: { id: true, email: true, status: true } },
      horse: { select: { name: true } },
      equipment: { select: { title: true } },
    },
  });
  if (!convo) throw notFound("Conversation not found.");

  const findRetried = () => (clientId ? db.message.findUnique({ where: { senderId_clientId: { senderId: actor.id, clientId } }, select: { ...messageSelect, conversationId: true } }) : null);
  const retried = await findRetried();
  if (retried) {
    if (retried.conversationId !== convo.id) throw conflict("This message id was already used in another conversation.");
    return toMessageView(retried, actor.id);
  }

  const other = convo.buyerId === actor.id ? convo.seller : convo.buyer;
  if (other.status !== "ACTIVE") throw conflict("This member's account is no longer active, so they can't receive messages.");
  await checkSendingLimit(actor.id, MAX_REPLIES_PER_HOUR);

  const now = new Date();
  // Only the first unread message sends an email; the ones that follow belong to the same unread batch.
  const alreadyWaiting = await db.message.count({ where: { conversationId: convo.id, senderId: actor.id, readAt: null }, take: 1 });
  let message: MessageRow;
  try {
    [message] = await db.$transaction([
      db.message.create({ data: { conversationId: convo.id, senderId: actor.id, body, clientId }, select: messageSelect }),
      db.conversation.update({ where: { id: convo.id }, data: { lastMessageAt: now } }),
    ]);
  } catch (err) {
    // Two copies of the same request at the same moment: the other one won.
    const stored = (err as { code?: string }).code === "P2002" ? await findRetried() : null;
    if (!stored) throw err;
    return toMessageView(stored, actor.id);
  }
  // Replying means the other side's messages have been read.
  await markRead(actor, convo.id);

  const subject = convo.horse?.name ?? convo.equipment?.title;
  await Promise.all([
    publish([other.id, actor.id], { type: "message.created", conversationId: convo.id, messageId: message.id, senderId: actor.id }),
    alreadyWaiting === 0 &&
      queueEmail({
        to: other.email,
        subject: `New reply${subject ? ` about ${subject}` : ""}`,
        text: `${actor.name ?? "A HorseHub member"} replied:\n\n${body}\n\nOpen the conversation: ${absoluteUrl(`/dashboard/messages/${convo.id}`)}`,
      }),
  ]);
  return toMessageView(message, actor.id);
}

/** Newest first page; `before` continues with older messages. Items come back oldest first, ready to display. */
export async function listMessages(actor: Actor, conversationId: string, opts: { before?: string; limit: number }) {
  const convo = await db.conversation.findFirst({ where: { id: conversationId, ...participant(actor.id) }, select: { id: true } });
  if (!convo) throw notFound("Conversation not found.");
  const anchor = opts.before ? await db.message.findFirst({ where: { id: opts.before, conversationId: convo.id }, select: { id: true, createdAt: true } }) : null;
  if (opts.before && !anchor) throw invalid("Unknown cursor.");
  const rows = await db.message.findMany({
    where: { conversationId: convo.id, ...(anchor ? { OR: [{ createdAt: { lt: anchor.createdAt } }, { createdAt: anchor.createdAt, id: { lt: anchor.id } }] } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: opts.limit + 1,
    select: messageSelect,
  });
  const page = rows.slice(0, opts.limit);
  return { items: page.map((m) => toMessageView(m, actor.id)).reverse(), nextCursor: rows.length > opts.limit ? page.at(-1)!.id : null };
}

/** The member has the conversation open. Tells the sender, who sees "Read". */
export async function markRead(actor: Actor, conversationId: string) {
  const now = new Date();
  const where = { ...unreadFor(actor.id), conversationId };
  const [, read] = await db.$transaction([
    db.message.updateMany({ where: { ...where, deliveredAt: null }, data: { deliveredAt: now } }),
    db.message.updateMany({ where, data: { readAt: now } }),
  ]);
  if (read.count > 0) await announceReceipt(conversationId, actor.id, "read");
  return { updated: read.count };
}

/** The member's browser is connected, so everything addressed to them has now arrived. */
export async function markDelivered(userId: string, conversationId?: string) {
  const waiting = await db.message.findMany({
    where: { ...unreadFor(userId), deliveredAt: null, ...(conversationId ? { conversationId } : {}) },
    distinct: ["conversationId"],
    select: { conversationId: true },
  });
  if (waiting.length === 0) return;
  const ids = waiting.map((m) => m.conversationId);
  await db.message.updateMany({ where: { conversationId: { in: ids }, senderId: { not: userId }, readAt: null, deliveredAt: null }, data: { deliveredAt: new Date() } });
  await Promise.all(ids.map((id) => announceReceipt(id, userId, "delivered")));
}

async function announceReceipt(conversationId: string, readerId: string, kind: "delivered" | "read") {
  const convo = await db.conversation.findUnique({ where: { id: conversationId }, select: { buyerId: true, sellerId: true } });
  if (convo) await publish([convo.buyerId, convo.sellerId], { type: "message.receipt", conversationId, kind, readerId });
}
