import "server-only";
import Stripe from "stripe";
import { getPlan, type PlanId } from "@/lib/plans";
import { absoluteUrl } from "@/lib/seo";
import { reportError } from "@/server/report-error";

/**
 * Stripe integration boundary. Nothing here pretends to charge anyone:
 * without STRIPE_SECRET_KEY and the relevant price ID, every entry point
 * reports `not_configured`, and the UI shows that payments are not yet enabled.
 * Subscription state is only ever written by the verified webhook
 * (src/app/api/stripe/webhook/route.ts), never by a redirect.
 */

export const stripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);
export const webhookConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);

export function priceIdFor(plan: PlanId): string | null {
  const env = getPlan(plan).stripePriceEnv;
  return (env && process.env[env]) || null;
}

/** True when a plan can actually be purchased right now. */
export const checkoutAvailable = (plan: PlanId) => stripeConfigured() && Boolean(priceIdFor(plan));

let client: Stripe | null = null;
export function getStripe(): Stripe | null {
  if (!stripeConfigured()) return null;
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!, { appInfo: { name: "HorseHub" } });
  return client;
}

export type CheckoutResult = { ok: true; url: string } | { ok: false; reason: "not_configured" | "invalid_plan" | "stripe_error" };

export async function createCheckoutSession(input: {
  userId: string;
  email: string;
  stripeCustomerId: string | null;
  plan: Exclude<PlanId, "FREE">;
  horseId?: string;
}): Promise<CheckoutResult> {
  const stripe = getStripe();
  const price = priceIdFor(input.plan);
  if (!stripe || !price) return { ok: false, reason: "not_configured" };
  if (input.plan === "FEATURED" && !input.horseId) return { ok: false, reason: "invalid_plan" };

  const metadata = { userId: input.userId, plan: input.plan, ...(input.horseId ? { horseId: input.horseId } : {}) };
  try {
    const session = await stripe.checkout.sessions.create({
      mode: input.plan === "FEATURED" ? "payment" : "subscription",
      line_items: [{ price, quantity: 1 }],
      client_reference_id: input.userId,
      ...(input.stripeCustomerId ? { customer: input.stripeCustomerId } : { customer_email: input.email }),
      metadata,
      ...(input.plan === "FEATURED" ? { payment_intent_data: { metadata } } : { subscription_data: { metadata } }),
      success_url: absoluteUrl("/dashboard?checkout=processing"),
      cancel_url: absoluteUrl("/pricing?checkout=cancelled"),
    });
    return session.url ? { ok: true, url: session.url } : { ok: false, reason: "stripe_error" };
  } catch (err) {
    await reportError("stripe-checkout", err, { plan: input.plan });
    return { ok: false, reason: "stripe_error" };
  }
}
