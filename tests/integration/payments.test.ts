import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST } from "@/app/api/stripe/webhook/route";
import { makeHorse, makeUser } from "../support/factory";

/**
 * Only the part that needs no Stripe account: what the webhook does with a
 * correctly signed event. Nothing here contacts Stripe or proves a live payment.
 */
const secret = `whsec_${randomBytes(16).toString("hex")}`;
const deliver = (event: object, signWith = secret) => {
  const payload = JSON.stringify(event);
  const signature = new Stripe("sk_test_unused").webhooks.generateTestHeaderString({ payload, secret: signWith });
  return POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } }));
};
const paid = (sessionId: string, metadata: object, extra = {}) => ({
  id: `evt_${sessionId}`,
  object: "event",
  type: "checkout.session.completed",
  data: {
    object: { id: sessionId, mode: "payment", payment_status: "paid", amount_total: 4900, currency: "eur", customer: null, payment_intent: `pi_${sessionId}`, metadata: { plan: "FEATURED", ...metadata }, ...extra },
  },
});

it("is switched off without Stripe keys", async () => {
  expect((await deliver(paid("cs_off", {}))).status).toBe(503);
});

describe("with keys", () => {
  beforeAll(() => Object.assign(process.env, { STRIPE_SECRET_KEY: "sk_test_unused", STRIPE_WEBHOOK_SECRET: secret }));
  afterAll(() => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("refuses unsigned and wrongly signed events", async () => {
    const seller = await makeUser("SELLER");
    const horse = await makeHorse(seller.id);
    const event = paid("cs_forged", { userId: seller.id, horseId: horse.id });
    expect((await POST(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(event) }))).status).toBe(400);
    expect((await deliver(event, "whsec_another")).status).toBe(400);
    expect(await db.payment.count({ where: { userId: seller.id } })).toBe(0);
  });

  it("features a horse once, however often Stripe repeats the event", async () => {
    const seller = await makeUser("SELLER");
    const horse = await makeHorse(seller.id);
    const event = paid("cs_repeat", { userId: seller.id, horseId: horse.id });
    expect((await deliver(event)).status).toBe(200);
    const first = (await db.horse.findUniqueOrThrow({ where: { id: horse.id } })).featuredUntil!;
    expect(Math.round((first.getTime() - Date.now()) / 86_400_000)).toBe(30);
    await Promise.all([deliver(event), deliver(event)]);
    expect((await db.horse.findUniqueOrThrow({ where: { id: horse.id } })).featuredUntil).toEqual(first);
    expect(await db.payment.count({ where: { userId: seller.id } })).toBe(1);
  });

  it("waits for money that hasn't arrived, and never features someone else's horse", async () => {
    const [seller, other] = await Promise.all([makeUser("SELLER"), makeUser("SELLER")]);
    const horse = await makeHorse(other.id);
    await deliver(paid("cs_unpaid", { userId: other.id, horseId: horse.id }, { payment_status: "unpaid" }));
    await deliver(paid("cs_foreign", { userId: seller.id, horseId: horse.id }));
    expect((await db.horse.findUniqueOrThrow({ where: { id: horse.id } })).featuredUntil).toBeNull();
    expect(await db.payment.count({ where: { userId: other.id } })).toBe(0);
  });
});
