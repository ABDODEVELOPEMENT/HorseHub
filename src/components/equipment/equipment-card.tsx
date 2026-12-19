import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { VerifiedSellerBadge } from "@/components/ui/badges";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS } from "@/lib/domain";
import { formatPrice } from "@/lib/format";
import type { EquipmentCardData } from "@/lib/data/equipment";
import { cn } from "@/lib/cn";
import { coverSizes } from "@/lib/image-sizes";
import { FavoriteButton } from "@/components/favorites/favorites";

export function EquipmentCard({ item, priority, className }: { item: EquipmentCardData; priority?: boolean; className?: string }) {
  const photo = item.media[0];
  return (
    <article className={cn("group relative flex flex-col", className)}>
      <Link href={`/equipment/${item.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-ink-2">
        {photo ? (
          <Image
            src={photo.url}
            alt={photo.alt ?? item.title}
            fill
            sizes={coverSizes("(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 92vw", 4 / 3)}
            quality={80}
            loading={priority ? "eager" : undefined}
            fetchPriority={priority ? "high" : undefined}
            className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-[1.05]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.2em] text-mute">No photo yet</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/0 to-ink/0" />
        <span className="absolute left-4 top-4 bg-ink/70 px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.2em] text-bone backdrop-blur-md">
          {ITEM_CONDITION_LABELS[item.condition]}
        </span>
        <p className="absolute bottom-4 left-4 right-4 flex items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.2em] text-bone/85">
          <MapPin className="size-3.5 text-gold" strokeWidth={1.5} aria-hidden />
          {[item.city, item.country.name].filter(Boolean).join(", ")}
        </p>
      </Link>
      <FavoriteButton kind="equipment" id={item.id} label={item.title} className="absolute right-3 top-3 z-10" />
      <div className="flex flex-1 flex-col border-x border-b border-line px-5 pb-5 pt-5 transition-colors duration-500 group-hover:border-line-strong">
        <p className="eyebrow">{EQUIPMENT_CATEGORY_INFO[item.category].label}</p>
        <h3 className="mt-2.5 line-clamp-2 text-xl uppercase leading-tight tracking-wide text-bone">
          <Link href={`/equipment/${item.slug}`} className="transition-colors hover:text-gold">{item.title}</Link>
        </h3>
        {(item.brand || item.size) && <p className="mt-2 text-[0.8rem] text-mute-2">{[item.brand, item.size].filter(Boolean).join(" · ")}</p>}
        <div className="mt-auto flex items-end justify-between gap-4 pt-5">
          <div className="min-w-0">
            <p className="truncate text-[0.72rem] text-mute">
              {item.seller.slug ? <Link href={`/sellers/${item.seller.slug}`} className="hover:text-bone">{item.seller.name}</Link> : item.seller.name}
            </p>
            <VerifiedSellerBadge status={item.seller.verificationStatus} compact className="mt-1" />
          </div>
          <p className="shrink-0 font-display text-xl tracking-wide text-bone">{formatPrice(item.priceAmount, item.currency)}</p>
        </div>
      </div>
    </article>
  );
}
