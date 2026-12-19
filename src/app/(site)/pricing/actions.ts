"use server";

import { redirect } from "next/navigation";
import { runAction } from "@/server/action";
import { currentActor } from "@/server/actor";
import { startPlanCheckout } from "@/server/services/billing";

/** Starts a Stripe Checkout session for a subscription plan. Never marks anything as paid. */
export async function startSubscriptionCheckout(formData: FormData) {
  const outcome = await runAction("start-checkout", async () => {
    const plan = formData.get("plan");
    if (plan !== "PROFESSIONAL" && plan !== "BUSINESS") redirect("/pricing");
    const actor = await currentActor();
    if (!actor) redirect(`/login?callbackUrl=${encodeURIComponent("/pricing")}`);
    const result = await startPlanCheckout(actor, plan);
    if (!result.ok) redirect(`/pricing?checkout=${result.reason === "not_configured" ? "unavailable" : "error"}`);
    return { url: result.url };
  });
  redirect(outcome.ok ? outcome.url : "/pricing?checkout=error");
}
