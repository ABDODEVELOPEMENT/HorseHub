import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { Newspaper } from "lucide-react";
import { PageHero } from "@/components/layout/page-hero";
import { EmptyState } from "@/components/ui/empty-state";
import { getPublishedPosts } from "@/lib/data/content";
import { formatDate } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";
import { coverSizes } from "@/lib/image-sizes";

export const metadata: Metadata = pageMetadata({
  title: "The Journal — buying guides & horse knowledge",
  description: "Practical guides to buying and selling horses internationally: vetting, passports, studbooks, transport and paperwork.",
  path: "/blog",
});

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  const [lead, ...rest] = posts;

  return (
    <>
      <PageHero
        eyebrow="The Journal"
        title="Knowledge for buyers & sellers"
        description="Independent, practical guides from the HorseHub editorial team — written to help you buy and sell with confidence."
        breadcrumbs={[{ name: "Journal", href: "/blog" }]}
      />
      <div className="container-site py-16 md:py-24">
        {!lead ? (
          <EmptyState icon={Newspaper} title="No articles yet" description="Our first guides are on their way." />
        ) : (
          <>
            <article className="group grid items-center gap-10 md:grid-cols-2 md:gap-16">
              <Link href={`/blog/${lead.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-ink-2" tabIndex={-1} aria-hidden>
                <Image src={lead.coverImage} alt="" fill loading="eager" fetchPriority="high" sizes={coverSizes("(min-width: 768px) 50vw, 100vw", 16 / 10)} quality={80}
                  className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-[1.04]" />
              </Link>
              <div>
                <p className="eyebrow">{lead.category} · {lead.readingMinutes} min read</p>
                <h2 className="mt-5 text-4xl uppercase leading-tight text-bone md:text-5xl">
                  <Link href={`/blog/${lead.slug}`} className="hover:text-gold">{lead.title}</Link>
                </h2>
                <p className="mt-5 text-base leading-relaxed text-mute-2">{lead.excerpt}</p>
                {lead.publishedAt && <p className="mt-6 text-xs uppercase tracking-[0.2em] text-mute">{formatDate(lead.publishedAt)}</p>}
              </div>
            </article>
            {rest.length > 0 && (
              <ul className="mt-24 grid gap-x-6 gap-y-14 border-t border-line pt-16 md:grid-cols-3">
                {rest.map((p) => (
                  <li key={p.slug}>
                    <article className="group">
                      <Link href={`/blog/${p.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-ink-2" tabIndex={-1} aria-hidden>
                        <Image src={p.coverImage} alt="" fill sizes={coverSizes("(min-width: 768px) 30vw, 100vw", 4 / 3)} quality={80}
                          className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-[1.05]" />
                      </Link>
                      <p className="eyebrow mt-6">{p.category} · {p.readingMinutes} min</p>
                      <h2 className="mt-3 text-2xl uppercase leading-tight text-bone">
                        <Link href={`/blog/${p.slug}`} className="hover:text-gold">{p.title}</Link>
                      </h2>
                      <p className="mt-3 text-sm leading-relaxed text-mute-2">{p.excerpt}</p>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </>
  );
}
