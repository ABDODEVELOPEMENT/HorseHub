import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getConversation, listConversations, unreadMessageCount } from "@/lib/messages";
import type { Actor } from "@/server/authz";
import { subscribe } from "@/server/realtime/bus";
import type { RealtimeEvent } from "@/server/realtime/events";
import { listMessages, markDelivered, markRead, sendInquiry, sendMessage } from "@/server/services/messaging";
import { failure, makeEquipment, makeHorse, makeUser, SUSPENDED } from "../support/factory";

const HELLO = "Hello, is this horse still available for a visit?";
let buyer: Actor, seller: Actor, outsider: Actor, horseId: string, conversationId: string;

beforeEach(async () => {
  [buyer, seller, outsider] = await Promise.all([makeUser("BUYER"), makeUser("SELLER"), makeUser("SELLER")]);
  horseId = (await makeHorse(seller.id)).id;
  ({ conversationId } = await sendInquiry(buyer, { kind: "horse", listingId: horseId, body: HELLO }));
});

const reply = (actor: Actor, body = "Yes, you are welcome any day.", clientId?: string) => sendMessage(actor, conversationId, { body, clientId });

describe("inquiries", () => {
  it("continue the same conversation and count towards the listing's statistics", async () => {
    const again = await sendInquiry(buyer, { kind: "horse", listingId: horseId, body: `${HELLO} Second message.` });
    expect(again.conversationId).toBe(conversationId);
    expect((await db.horseDailyStat.findFirstOrThrow({ where: { horseId } })).inquiries).toBe(2);
  });

  it("are refused for the seller's own, hidden, unknown and malformed listings", async () => {
    const draft = await makeHorse(seller.id, { status: "DRAFT" });
    const ofSuspended = await makeHorse((await makeUser("SELLER", SUSPENDED)).id);
    const send = (actor: Actor, listingId: unknown) => failure(sendInquiry(actor, { kind: "horse", listingId: listingId as string, body: HELLO }));
    expect(await send(seller, horseId)).toBe("VALIDATION");
    expect(await Promise.all([draft.id, ofSuspended.id, "c000000000000000000000000", { contains: "" }, undefined].map((id) => send(buyer, id)))).toEqual(Array(5).fill("NOT_FOUND"));
  });

  it("work for equipment too", async () => {
    const item = await makeEquipment(seller.id);
    const { conversationId: id } = await sendInquiry(buyer, { kind: "equipment", listingId: item.id, body: HELLO });
    expect((await getConversation(seller.id, id))!.equipment!.id).toBe(item.id);
  });
});

describe("access", () => {
  it("is limited to the two participants, staff included", async () => {
    const staff = await makeUser("ADMIN");
    for (const actor of [outsider, staff]) {
      expect(await failure(listMessages(actor, conversationId, { limit: 50 }))).toBe("NOT_FOUND");
      expect(await failure(reply(actor))).toBe("NOT_FOUND");
      expect(await markRead(actor, conversationId)).toEqual({ updated: 0 });
      expect(await getConversation(actor.id, conversationId)).toBeNull();
      expect(await listConversations(actor.id, "all")).toEqual([]);
    }
    expect(await unreadMessageCount(seller.id)).toBe(1);
  });

  it("closes when the other member is suspended", async () => {
    await db.user.update({ where: { id: seller.id }, data: SUSPENDED });
    expect(await failure(reply(buyer))).toBe("CONFLICT");
  });
});

describe("sending", () => {
  it("stores a retried message once, also when the copies arrive together", async () => {
    const clientId = randomUUID();
    const results = await Promise.all([1, 2, 3, 4].map(() => reply(seller, "Sent once only.", clientId)));
    expect(new Set(results.map((m) => m.id)).size).toBe(1);
    expect(await db.message.count({ where: { clientId } })).toBe(1);
    expect((await reply(buyer, "Same id, other sender.", clientId)).mine).toBe(true);
  });

  it("emails the other side once per unread batch", async () => {
    const emails = () => db.job.count({ where: { type: "email.send", payload: { path: ["to"], equals: buyer.email } } });
    await reply(seller, "First reply.");
    await reply(seller, "Second reply.");
    expect(await emails()).toBe(1);
    await markRead(buyer, conversationId);
    await reply(seller, "Third reply, after the buyer read the others.");
    expect(await emails()).toBe(2);
  });

  it("is limited per hour", async () => {
    await db.message.createMany({ data: Array.from({ length: 30 }, () => ({ conversationId, senderId: seller.id, body: "x" })) });
    expect(await failure(reply(seller))).toBe("RATE_LIMITED");
  });
});

describe("status", () => {
  const statusFor = async (actor: Actor) => (await listMessages(actor, conversationId, { limit: 50 })).items[0].status;

  it("goes from sent to delivered to read, and replying counts as reading", async () => {
    expect(await statusFor(buyer)).toBe("sent");
    await markDelivered(seller.id);
    expect(await statusFor(buyer)).toBe("delivered");
    await reply(seller);
    expect(await statusFor(buyer)).toBe("read");
  });

  it("reading your own messages changes nothing", async () => {
    await markRead(buyer, conversationId);
    await markDelivered(buyer.id);
    expect(await statusFor(buyer)).toBe("sent");
  });
});

it("tells both participants, and nobody else, about new messages", async () => {
  const seen: Record<string, RealtimeEvent[]> = { buyer: [], seller: [], outsider: [] };
  const stops = await Promise.all([subscribe(buyer.id, (e) => seen.buyer.push(e)), subscribe(seller.id, (e) => seen.seller.push(e)), subscribe(outsider.id, (e) => seen.outsider.push(e))]);
  await reply(seller);
  stops.forEach((stop) => stop());
  await reply(seller, "After unsubscribing.");
  expect(seen.buyer.map((e) => e.type)).toEqual(["message.receipt", "message.created"]);
  expect(seen.seller).toEqual(seen.buyer);
  expect(seen.outsider).toEqual([]);
  expect(JSON.stringify(seen)).not.toContain("welcome any day"); // events never carry message text
});

it("pages through older messages without gaps or repeats", async () => {
  const at = new Date();
  // Same timestamp on purpose: the order must still be stable.
  await db.message.createMany({ data: Array.from({ length: 24 }, (_, i) => ({ conversationId, senderId: seller.id, body: `m${i}`, createdAt: at })) });
  const seen: string[] = [];
  let before: string | undefined;
  do {
    const page = await listMessages(buyer, conversationId, { before, limit: 7 });
    seen.unshift(...page.items.map((m) => m.id));
    before = page.nextCursor ?? undefined;
  } while (before);
  expect(seen).toHaveLength(25);
  expect(new Set(seen).size).toBe(25);
  const other = await sendInquiry(buyer, { kind: "horse", listingId: (await makeHorse(seller.id)).id, body: HELLO });
  expect(await failure(listMessages(buyer, other.conversationId, { before: seen[0], limit: 7 }))).toBe("VALIDATION");
});
