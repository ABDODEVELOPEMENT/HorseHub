import type { Metadata } from "next";

export const siteConfig = {
  name: "HorseHub",
  tagline: "The international marketplace for exceptional horses",
  description:
    "Discover sport horses, breeding stock and leisure horses from verified breeders and professional sellers across Europe, the Gulf and the United States.",
  url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  ogImage: "/images/horses/black-trot-dust.jpg",
  /** Shows a "sample listings" notice; turn off once real inventory is live. */
  sampleContentNotice: process.env.NEXT_PUBLIC_SAMPLE_CONTENT_NOTICE !== "false",
} as const;

export function absoluteUrl(path = "/"): string {
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  image?: string | null;
  imageAlt?: string;
  noIndex?: boolean;
  type?: "website" | "article";
};

/** Search results show about 155–160 characters of a description; longer text is cut mid-word. */
export const MAX_DESCRIPTION = 160;
/** About 60–70 characters of a title are shown before it is cut. */
export const MAX_TITLE = 70;
const TITLE_SUFFIX = ` | ${siteConfig.name}`;

/** Shortens text at a word boundary and adds an ellipsis. */
export function clampText(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—–-]+$/, "")}…`;
}

/**
 * The <title>: normally "Page | HorseHub". A long page title drops the brand suffix
 * first, and is shortened only if it still doesn't fit.
 */
export function fitTitle(title: string): Metadata["title"] {
  if (title.length + TITLE_SUFFIX.length <= MAX_TITLE) return title;
  return { absolute: clampText(title, MAX_TITLE) };
}

/** Consistent metadata for every page: canonical, Open Graph and Twitter card. */
export function pageMetadata({ title, description: fullDescription, path, image, imageAlt, noIndex, type = "website" }: PageMetaInput): Metadata {
  const img = image ?? siteConfig.ogImage;
  const description = clampText(fullDescription, MAX_DESCRIPTION);
  return {
    title: fitTitle(title),
    description,
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: siteConfig.name,
      title,
      description,
      url: path,
      images: [{ url: img, alt: imageAlt ?? title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [img] },
    robots: noIndex ? { index: false, follow: true } : undefined,
  };
}

export type BreadcrumbItem = { name: string; href: string };

export function breadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.href),
    })),
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.url,
    logo: absoluteUrl("/icon.svg"),
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteConfig.name,
    url: siteConfig.url,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteConfig.url}/horses-for-sale?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}
