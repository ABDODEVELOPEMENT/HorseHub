import "server-only";
import { db } from "@/lib/db";
import { createCheckoutSession } from "@/lib/integrations/stripe";
import type { Actor } from "../authz";

/** Starts a Stripe Checkout session for a plan. Nothing is marked as paid here; only the verified webhook does that. */
export async function startPlanCheckout(actor: Actor, plan: "PROFESSIONAL" | "BUSINESS") {
  const { stripeCustomerId } = await db.user.findUniqueOrThrow({ where: { id: actor.id }, select: { stripeCustomerId: true } });
  return createCheckoutSession({ userId: actor.id, email: actor.email, stripeCustomerId, plan });
}
