import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { getPostBySlug, getPublishedPosts } from "@/lib/data/content";
import { formatDate } from "@/lib/format";
import { absoluteUrl, pageMetadata, siteConfig } from "@/lib/seo";
import { FULL_BLEED_SIZES } from "@/lib/image-sizes";

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Article not found", robots: { index: false, follow: true } };
  return pageMetadata({ title: post.title, description: post.excerpt, path: `/blog/${post.slug}`, image: post.coverImage, type: "article" });
}

export default function PostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <Suspense fallback={<div className="min-h-svh" aria-busy="true" />}>
      <PostContent params={params} />
    </Suspense>
  );
}

/** Minimal, safe renderer for the editorial format: paragraphs and "## " headings only. */
function renderBody(body: string) {
  return body.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n");
    if (lines[0].startsWith("## ")) {
      return (
        <div key={i}>
          <h2>{lines[0].slice(3)}</h2>
          {lines.slice(1).filter(Boolean).map((l, j) => <p key={j}>{l}</p>)}
        </div>
      );
    }
    return <p key={i}>{block}</p>;
  });
}

async function PostContent({ params }: { params: PageProps<"/blog/[slug]">["params"] }) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();
  const more = (await getPublishedPosts(4)).filter((p) => p.slug !== post.slug).slice(0, 3);

  return (
    <article>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.excerpt,
          image: [absoluteUrl(post.coverImage)],
          datePublished: post.publishedAt?.toISOString(),
          dateModified: post.updatedAt.toISOString(),
          author: { "@type": "Organization", name: post.authorName },
          publisher: { "@type": "Organization", name: siteConfig.name, logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg") } },
          mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
        }}
      />
      <header className="relative overflow-hidden border-b border-line pb-16 pt-36 md:pt-44">
        <Image src={post.coverImage} alt="" fill loading="eager" fetchPriority="high" sizes={FULL_BLEED_SIZES} className="object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/70 to-ink" />
        <div className="container-site relative max-w-4xl">
          <Breadcrumbs items={[{ name: "Journal", href: "/blog" }, { name: post.title, href: `/blog/${post.slug}` }]} />
          <p className="eyebrow mt-10">{post.category} · {post.readingMinutes} min read</p>
          <h1 className="mt-5 text-5xl uppercase leading-[1] text-bone md:text-7xl">{post.title}</h1>
          <p className="mt-6 text-lg leading-relaxed text-bone/75">{post.excerpt}</p>
          <p className="mt-8 text-xs uppercase tracking-[0.2em] text-mute">
            {post.authorName}{post.publishedAt && ` · ${formatDate(post.publishedAt)}`}
          </p>
        </div>
      </header>

      <div className="container-site max-w-3xl py-16 md:py-20">
        <div className="prose-hh">{renderBody(post.body)}</div>
        {post.coverCredit && <p className="mt-12 text-xs text-mute">Cover photograph: {post.coverCredit}</p>}
        <div className="mt-14 flex flex-wrap gap-4 border-t border-line pt-10">
          <ButtonLink href="/horses-for-sale">Browse horses for sale</ButtonLink>
          <ButtonLink href="/blog" variant="outline"><ArrowLeft className="size-4" strokeWidth={1.5} aria-hidden />All articles</ButtonLink>
        </div>
      </div>

      {more.length > 0 && (
        <aside aria-labelledby="more-title" className="border-t border-line py-16">
          <div className="container-site">
            <h2 id="more-title" className="eyebrow">Keep reading</h2>
            <ul className="mt-8 grid gap-8 md:grid-cols-3">
              {more.map((p) => (
                <li key={p.slug}>
                  <Link href={`/blog/${p.slug}`} className="group block">
                    <p className="text-[0.68rem] uppercase tracking-[0.2em] text-mute">{p.category}</p>
                    <p className="mt-2 text-xl uppercase leading-tight text-bone group-hover:text-gold">{p.title}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      )}
    </article>
  );
}
