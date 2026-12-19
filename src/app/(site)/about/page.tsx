import type { Metadata } from "next";
import { BadgeCheck, FileSearch, Globe2, HandCoins, ShieldCheck, Stethoscope } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { ButtonLink } from "@/components/ui/button";
import { PHOTO_CREDITS } from "@/lib/photo-credits";
import { siteConfig, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "About HorseHub & how verification works",
  description:
    "HorseHub is an international marketplace for sport, breeding and leisure horses. Learn how we separate seller-declared details from independently verified information.",
  path: "/about",
});

const PRINCIPLES = [
  { icon: Globe2, title: "International by design", body: "Listings in the seller's own currency, buyers in Europe, the Gulf and North America, and guidance on transport and paperwork between them." },
  { icon: HandCoins, title: "No commission", body: "We never take a percentage of a sale. Sellers pay only for optional visibility and professional tools." },
  { icon: FileSearch, title: "Declared vs verified", body: "Every listing shows clearly which details come from the seller and which our team has checked against documents." },
];

const CHECKS = [
  { icon: BadgeCheck, title: "Seller verification", body: "We confirm the identity of the person or business behind a seller account and, for businesses, their registration. Verified sellers carry a gold badge." },
  { icon: ShieldCheck, title: "Identity", body: "Passport details and UELN supplied by the seller are cross-checked against the passport document and, where available, the issuing database." },
  { icon: FileSearch, title: "Pedigree", body: "Sire, dam and dam sire are matched against the registering studbook's records." },
  { icon: Stethoscope, title: "Veterinary", body: "We confirm with the examining practice that a veterinary report exists and matches the horse. We do not interpret findings — that is for your own vet." },
  { icon: BadgeCheck, title: "Ownership", body: "Documents showing the seller's right to sell the horse are reviewed." },
];

export default function AboutPage() {
  const credits = Object.entries(PHOTO_CREDITS);
  return (
    <>
      <PageHero
        eyebrow="About HorseHub"
        title="A calmer way to buy and sell horses"
        description="HorseHub brings exceptional horses and the people who breed, train and sell them onto one carefully presented, international marketplace."
        breadcrumbs={[{ name: "About", href: "/about" }]}
        image="/images/horses/bay-sunset-meadow.jpg"
        size="lg"
      />

      <div className="container-site space-y-28 py-20 md:py-28">
        <section aria-labelledby="principles-title">
          <h2 id="principles-title" className="sr-only">Our principles</h2>
          <ul className="grid gap-px border border-line bg-line md:grid-cols-3">
            {PRINCIPLES.map(({ icon: Icon, title, body }) => (
              <li key={title} className="bg-ink p-8 md:p-10">
                <Icon className="size-6 text-gold" strokeWidth={1.25} aria-hidden />
                <h3 className="mt-6 text-xl uppercase tracking-wide text-bone">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-mute-2">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="verification" aria-labelledby="verification-title" className="scroll-mt-28 grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[1fr_2fr]">
          <div>
            <p className="eyebrow mb-5 flex items-center gap-4"><span className="gold-rule" aria-hidden />Trust & safety</p>
            <h2 id="verification-title" className="text-4xl uppercase leading-tight text-bone md:text-5xl">What we verify</h2>
            <p className="mt-6 text-sm leading-relaxed text-mute-2">
              Anything a seller enters is shown as <em>seller-declared</em>. Only when our team has checked it against documents does it
              appear under <em>Verified by HorseHub</em>, with the date of the check.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-mute-2">
              Verification is not a pre-purchase examination, a valuation or a guarantee. Always have the horse examined by an independent vet of your choosing.
            </p>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {CHECKS.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-6 py-7">
                <Icon className="mt-1 size-5 shrink-0 text-gold" strokeWidth={1.25} aria-hidden />
                <div>
                  <h3 className="text-lg uppercase tracking-wide text-bone">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-mute-2">{body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {siteConfig.sampleContentNotice && (
          <section aria-labelledby="sample-title" className="border border-gold/40 bg-gold/[0.04] p-8 md:p-10">
            <h2 id="sample-title" className="eyebrow">About the listings you see</h2>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-bone/85">
              This installation shows sample listings. The sellers, stables and horses are fictional and created to demonstrate the
              marketplace, and their images are AI-generated illustrations. No horse shown here is actually for sale.
            </p>
          </section>
        )}

        <section id="credits" aria-labelledby="credits-title" className="scroll-mt-28">
          <h2 id="credits-title" className="text-3xl uppercase text-bone">Image credits</h2>
          <p className="mt-4 max-w-2xl text-sm text-mute-2">
            The images on HorseHub&rsquo;s own pages are AI-generated illustrations and do not show real horses
            {credits.length > 0 ? "; licensed photographs are credited below" : ""}. Photos in sellers&rsquo; listings belong to the sellers.
          </p>
          {credits.length > 0 && (
            <ul className="mt-8 grid gap-x-10 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {credits.map(([file, c]) => (
                <li key={file} className="flex justify-between gap-4 border-b border-line py-3">
                  <span className="truncate text-mute">{file}</span>
                  <a href={c.url} target="_blank" rel="noopener noreferrer" className="shrink-0 text-bone/80 hover:text-gold">{c.credit}</a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col items-start gap-6 border-t border-line pt-16 md:flex-row md:items-center md:justify-between">
          <p className="max-w-xl text-2xl uppercase leading-snug text-bone">Questions about a listing, verification or your account?</p>
          <ButtonLink href="/contact">Contact us</ButtonLink>
        </section>
      </div>
    </>
  );
}
