import { revalidateTag } from "next/cache";
import type Stripe from "stripe";
import { db } from "@/lib/db";
import { getStripe, webhookConfigured } from "@/lib/integrations/stripe";
import { HORSES_TAG } from "@/lib/data/horses";
import { reportError } from "@/server/report-error";

const FEATURED_DAYS = 30;

const STATUS_MAP: Record<Stripe.Subscription.Status, "INCOMPLETE" | "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "UNPAID"> = {
  incomplete: "INCOMPLETE",
  incomplete_expired: "CANCELED",
  trialing: "TRIALING",
  active: "ACTIVE",
  past_due: "PAST_DUE",
  canceled: "CANCELED",
  unpaid: "UNPAID",
  paused: "PAST_DUE",
};

/**
 * Verified Stripe webhook. This is the only place that marks payments as
 * succeeded or subscriptions as active. Returns 503 until Stripe is configured.
 */
export async function POST(req: Request) {
  const stripe = getStripe();
  if (!stripe || !webhookConfigured()) {
    return Response.json({ error: "Stripe is not configured" }, { status: 503 });
  }

  const signature = req.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": // bank transfers and similar, paid some time after checkout
        await onCheckoutCompleted(stripe, event.data.object);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await syncSubscription(event.data.object);
        break;
      default:
        break;
    }
  } catch (err) {
    await reportError("stripe-webhook", err, { eventId: event.id, type: event.type });
    return Response.json({ error: "Handler failed" }, { status: 500 }); // Stripe retries
  }
  return Response.json({ received: true });
}

async function onCheckoutCompleted(stripe: Stripe, session: Stripe.Checkout.Session) {
  const userId = session.metadata?.userId;
  if (!userId) return;

  if (typeof session.customer === "string") {
    await db.user.updateMany({ where: { id: userId, stripeCustomerId: null }, data: { stripeCustomerId: session.customer } });
  }

  if (session.mode === "payment" && session.metadata?.plan === "FEATURED" && session.payment_status === "paid") {
    const horseId = session.metadata.horseId;
    const horse = horseId ? await db.horse.findFirst({ where: { id: horseId, sellerId: userId }, select: { id: true, featuredUntil: true } }) : null;
    await db.$transaction(async (tx) => {
      // Stripe may deliver an event more than once. The unique session id decides which delivery counts.
      const { count } = await tx.payment.createMany({
        data: {
          userId,
          type: "FEATURED_LISTING",
          status: "SUCCEEDED",
          amount: session.amount_total ?? 0,
          currency: (session.currency ?? "usd").toUpperCase(),
          horseId: horse?.id,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
        },
        skipDuplicates: true,
      });
      if (count === 1 && horse) {
        const base = horse.featuredUntil && horse.featuredUntil > new Date() ? horse.featuredUntil : new Date();
        await tx.horse.update({ where: { id: horse.id }, data: { featuredUntil: new Date(base.getTime() + FEATURED_DAYS * 86_400_000) } });
      }
    });
    revalidateTag(HORSES_TAG, "max");
  }

  if (session.mode === "subscription" && typeof session.subscription === "string") {
    await syncSubscription(await stripe.subscriptions.retrieve(session.subscription));
  }
}

async function syncSubscription(sub: Stripe.Subscription) {
  const userId = sub.metadata?.userId;
  const plan = sub.metadata?.plan;
  if (!userId || (plan !== "PROFESSIONAL" && plan !== "BUSINESS")) return;
  const item = sub.items.data[0];
  if (!item) return;

  const data = {
    plan,
    status: STATUS_MAP[sub.status],
    stripePriceId: item.price.id,
    currentPeriodStart: new Date(item.current_period_start * 1000),
    currentPeriodEnd: new Date(item.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  } as const;

  await db.subscription.upsert({
    where: { stripeSubscriptionId: sub.id },
    create: { userId, stripeSubscriptionId: sub.id, ...data },
    update: data,
  });
}
