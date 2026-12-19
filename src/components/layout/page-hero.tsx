import Image from "next/image";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import type { BreadcrumbItem } from "@/lib/seo";
import { cn } from "@/lib/cn";
import { FULL_BLEED_SIZES } from "@/lib/image-sizes";

type Props = {
  eyebrow: string;
  title: string;
  description?: string;
  breadcrumbs: BreadcrumbItem[];
  image?: string | null;
  size?: "md" | "lg";
  children?: React.ReactNode;
};

/** Editorial page header used by every public listing/content page. */
export function PageHero({ eyebrow, title, description, breadcrumbs, image, size = "md", children }: Props) {
  return (
    <header className={cn("relative overflow-hidden border-b border-line", size === "lg" ? "pb-20 pt-44 md:pt-52" : "pb-14 pt-36 md:pt-44")}>
      {image && (
        <>
          <Image src={image} alt="" fill loading="eager" fetchPriority="high" sizes={FULL_BLEED_SIZES} quality={90} className="animate-slow-zoom object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/60 to-ink" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink/80 to-transparent" />
        </>
      )}
      <div className="container-site relative">
        <Breadcrumbs items={breadcrumbs} />
        <p className="eyebrow animate-fade-up mt-10 flex items-center gap-4">
          <span className="gold-rule" aria-hidden />
          {eyebrow}
        </p>
        <h1 className="animate-fade-up mt-5 max-w-4xl text-5xl uppercase leading-[0.98] text-bone md:text-7xl" style={{ animationDelay: "100ms" }}>
          {title}
        </h1>
        {description && (
          <p className="animate-fade-up mt-6 max-w-2xl text-base leading-relaxed text-mute-2 md:text-lg" style={{ animationDelay: "200ms" }}>
            {description}
          </p>
        )}
        {children}
      </div>
    </header>
  );
}
