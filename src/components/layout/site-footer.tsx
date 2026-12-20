import Link from "next/link";
import { cacheLife } from "next/cache";
import { Logo } from "./logo";
import { FOOTER_NAV } from "./nav-links";
import { DEMO_MESSAGE, demoMode } from "@/lib/demo";
import { siteConfig } from "@/lib/seo";

export function SiteFooter() {
  return (
    <footer className="relative mt-auto border-t border-line bg-ink">
      <div className="container-site grid gap-14 py-20 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo />
          <p className="mt-6 max-w-sm text-sm leading-relaxed text-mute-2">
            {siteConfig.tagline}. Sport horses, breeding stock and leisure partners from breeders and professionals in
            Europe, the Gulf and North America.
          </p>
          <p className="mt-8 text-[0.68rem] uppercase tracking-[0.24em] text-mute">
            Germany · United Kingdom · France · United States · Gulf
          </p>
        </div>

        {FOOTER_NAV.map((group) => (
          <div key={group.title} className="md:col-span-2 md:col-start-auto">
            <h2 className="eyebrow mb-6">{group.title}</h2>
            <ul className="space-y-3.5">
              {group.links.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-sm text-bone/75 transition-colors hover:text-gold">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div className="md:col-span-2">
          <h2 className="eyebrow mb-6">Buying safely</h2>
          <p className="text-sm leading-relaxed text-mute-2">
            Always arrange an independent vetting and never pay before seeing verified documents.{" "}
            <Link href="/blog/pre-purchase-vetting-explained" className="text-bone/80 underline decoration-gold/50 underline-offset-4 hover:text-gold">
              Read our guide
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-site flex flex-col gap-3 py-7 text-[0.7rem] uppercase tracking-[0.18em] text-mute md:flex-row md:items-center md:justify-between">
          <p>© <CopyrightYear /> {siteConfig.name}. All rights reserved.</p>
          {(demoMode || siteConfig.sampleContentNotice) && (
            <p className="normal-case tracking-normal text-mute">
              {demoMode ? DEMO_MESSAGE : "Listings, sellers and stables currently shown are sample content for demonstration."}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}

async function CopyrightYear() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getUTCFullYear()}</>;
}
