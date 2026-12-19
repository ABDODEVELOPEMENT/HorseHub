import type { Metadata } from "next";
import { Check, Info } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { Button, ButtonLink } from "@/components/ui/button";
import { checkoutAvailable } from "@/lib/integrations/stripe";
import { PLANS, type PlanDefinition } from "@/lib/plans";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/cn";
import { startSubscriptionCheckout } from "./actions";

export const metadata: Metadata = pageMetadata({
  title: "Sell your horse — membership & pricing",
  description:
    "List a horse for free, feature a listing for $19 for 30 days, or choose Professional ($49/month) or Business ($99/month) for breeders, stables and dealers.",
  path: "/pricing",
});

const FAQ = [
  { q: "Do you take a commission on sales?", a: "No. HorseHub never takes a percentage of the sale price. Buyers and sellers agree the sale directly." },
  { q: "How does a featured listing work?", a: "A featured listing appears first in the ‘Featured’ sort, in the homepage selection and carries a featured badge for 30 days. It can be added to a listing on any plan." },
  { q: "Can I cancel a subscription?", a: "Yes, at any time. Your plan stays active until the end of the billing period, after which your account returns to Basic and extra listings are paused rather than deleted." },
  { q: "What does seller verification involve?", a: "We confirm your identity and, for businesses, your registration. Horse-level checks — identity, pedigree, veterinary and ownership — are shown separately on each listing." },
];

export default function PricingPage() {
  const anyCheckout = PLANS.some((p) => p.id !== "FREE" && checkoutAvailable(p.id));

  return (
    <>
      <PageHero
        eyebrow="Sell with HorseHub"
        title="Membership & pricing"
        description="Reach buyers in Europe, the Gulf and North America. No commission on sales — choose the plan that matches how many horses you sell."
        breadcrumbs={[{ name: "Pricing", href: "/pricing" }]}
        image="/images/horses/golden-studio.jpg"
      />
      <div className="container-site py-16 md:py-24">
        {!anyCheckout && (
          <p role="note" className="mb-12 flex items-start gap-3 border border-gold/40 bg-gold/[0.05] px-5 py-4 text-sm leading-relaxed text-bone/85">
            <Info className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
            Online payment is not enabled yet, so paid plans can&apos;t be purchased today. You can create a free account and list a horse on the Basic plan now.
          </p>
        )}
        <ul className="grid gap-px border border-line bg-line md:grid-cols-2 xl:grid-cols-4">
          {PLANS.map((plan) => <PlanCard key={plan.id} plan={plan} />)}
        </ul>
        <p className="mt-6 text-xs text-mute">Prices in US dollars, excluding any applicable VAT or sales tax, which is calculated at checkout.</p>

        <section aria-labelledby="faq-title" className="mt-28 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[1fr_2fr]">
          <h2 id="faq-title" className="text-4xl uppercase leading-tight text-bone">Questions sellers ask</h2>
          <dl className="divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <div key={f.q} className="py-7">
                <dt className="text-lg text-bone">{f.q}</dt>
                <dd className="mt-3 text-sm leading-relaxed text-mute-2">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}

function PlanCard({ plan }: { plan: PlanDefinition }) {
  const available = plan.id !== "FREE" && checkoutAvailable(plan.id);
  return (
    <li className={cn("flex flex-col bg-ink p-8", plan.highlighted && "bg-ink-2")}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl uppercase tracking-wide text-bone">{plan.name}</h2>
        {plan.highlighted && <span className="text-[0.62rem] uppercase tracking-[0.24em] text-gold">Most popular</span>}
      </div>
      <p className="mt-6 font-display text-5xl text-bone">{plan.priceLabel}</p>
      <p className="mt-2 text-xs uppercase tracking-[0.18em] text-mute">{plan.intervalLabel}</p>
      <p className="mt-6 text-sm leading-relaxed text-mute-2">{plan.summary}</p>
      <ul className="mt-8 space-y-3 text-sm text-bone/85">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />{f}</li>
        ))}
      </ul>
      <div className="mt-auto pt-10">
        {plan.id === "FREE" ? (
          <ButtonLink href="/register?type=seller" variant="outline" className="w-full">Start for free</ButtonLink>
        ) : plan.id === "FEATURED" ? (
          // A listing is featured from its own edit screen, which starts the checkout.
          available ? (
            <ButtonLink href="/dashboard/listings" variant="outline" className="w-full">Feature a live listing</ButtonLink>
          ) : (
            <UnavailableButton />
          )
        ) : available ? (
          <form action={startSubscriptionCheckout}>
            <input type="hidden" name="plan" value={plan.id} />
            <Button type="submit" variant={plan.highlighted ? "gold" : "outline"} className="w-full">Choose {plan.name}</Button>
          </form>
        ) : (
          <UnavailableButton />
        )}
      </div>
    </li>
  );
}

function UnavailableButton({ label = "Payments coming soon" }: { label?: string }) {
  return (
    <Button type="button" variant="outline" className="w-full" disabled>
      {label}
    </Button>
  );
}
