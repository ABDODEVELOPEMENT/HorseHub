import Link from "next/link";
import type { Metadata } from "next";
import { PageHero } from "@/components/layout/page-hero";
import { ContactForm } from "@/components/forms/contact-form";
import { DemoNotice } from "@/components/ui/demo-notice";
import { demoMode } from "@/lib/demo";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact HorseHub",
  description: "Get in touch with the HorseHub team about buying, selling, membership, verification or a problem with a listing.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="Talk to our team"
        description="Questions about a horse, your membership or verification? Send us a message and a member of the team will reply by email."
        breadcrumbs={[{ name: "Contact", href: "/contact" }]}
      />
      <div className="container-site grid grid-cols-[minmax(0,1fr)] gap-16 py-16 md:py-24 lg:grid-cols-[1fr_2fr]">
        <aside className="space-y-8 text-sm leading-relaxed text-mute-2">
          <div>
            <h2 className="eyebrow">About a specific horse?</h2>
            <p className="mt-3">Use the <em>Contact seller</em> form on the listing. Sellers answer questions about their horses directly.</p>
          </div>
          <div>
            <h2 className="eyebrow">Something wrong with a listing?</h2>
            <p className="mt-3">Use <em>Report this listing</em> on the horse page, or choose “Report a problem” here.</p>
          </div>
          <div>
            <h2 className="eyebrow">Before you buy</h2>
            <p className="mt-3">
              Read our guide to <Link href="/blog/pre-purchase-vetting-explained" className="text-bone underline decoration-line-strong underline-offset-4 hover:text-gold">pre-purchase vetting</Link>.
            </p>
          </div>
        </aside>
        <div className="border border-line p-6 md:p-10">
          {demoMode ? <DemoNotice /> : <ContactForm />}
        </div>
      </div>
    </>
  );
}
