import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, type BreadcrumbItem } from "@/lib/seo";
import { cn } from "@/lib/cn";

export function Breadcrumbs({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className={cn("text-[0.7rem] uppercase tracking-[0.2em] text-mute", className)}>
        <ol className="flex flex-wrap items-center gap-2">
          {all.map((item, i) => {
            const last = i === all.length - 1;
            return (
              <li key={item.href} className="flex items-center gap-2">
                {last ? (
                  <span aria-current="page" className="text-bone/70">{item.name}</span>
                ) : (
                  <Link href={item.href} className="transition-colors hover:text-gold">{item.name}</Link>
                )}
                {!last && <ChevronRight className="size-3 text-mute/60" aria-hidden />}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(all)} />
    </>
  );
}
