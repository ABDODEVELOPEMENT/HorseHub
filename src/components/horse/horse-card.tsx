import Image from "next/image";
import Link from "next/link";
import { MapPin, Video } from "lucide-react";
import { FeaturedBadge, VerifiedSellerBadge } from "@/components/ui/badges";
import { GENDER_LABELS } from "@/lib/domain";
import { cmToHands, formatAge, formatPrice } from "@/lib/format";
import { isFeatured, type HorseCardData } from "@/lib/data/horses";
import { cn } from "@/lib/cn";
import { coverSizes } from "@/lib/image-sizes";
import { FavoriteButton } from "@/components/favorites/favorites";

/** Cards are 4:5, so a landscape photo is drawn about twice as wide as the card. */
const CARD_SIZES = coverSizes("(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 92vw", 4 / 5);

type Props = {
  horse: HorseCardData;
  priority?: boolean;
  /** Reference time from the cached data layer, so "featured" is consistent with the query. */
  now?: Date;
  className?: string;
};

export function HorseCard({ horse, priority, now, className }: Props) {
  const photo = horse.media[0];
  const featured = isFeatured(horse, now);
  const hasVideo = horse._count.media > 0;

  return (
    <article className={cn("group relative flex flex-col", className)}>
      <Link href={`/horses/${horse.slug}`} className="relative block aspect-[4/5] overflow-hidden bg-ink-2">
        {photo ? (
          <Image
            src={photo.url}
            alt={photo.alt ?? `${horse.name}, ${horse.breed.name}`}
            fill
            sizes={CARD_SIZES}
            quality={80}
            loading={priority ? "eager" : undefined}
            fetchPriority={priority ? "high" : undefined}
            className="object-cover transition-transform duration-[1.6s] ease-[var(--ease-cinema)] group-hover:scale-[1.05]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.2em] text-mute">No photo yet</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/0 to-ink/0" />
        <div className="absolute left-4 top-4 flex gap-2">
          {featured && <FeaturedBadge />}
          {hasVideo && (
            <span className="inline-flex items-center gap-1.5 bg-ink/70 px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.2em] text-bone backdrop-blur-md">
              <Video className="size-3" strokeWidth={1.75} aria-hidden /> Video
            </span>
          )}
        </div>
        <p className="absolute bottom-4 left-4 right-4 flex items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.2em] text-bone/85">
          <MapPin className="size-3.5 text-gold" strokeWidth={1.5} aria-hidden />
          {[horse.city, horse.country.name].filter(Boolean).join(", ")}
        </p>
      </Link>
      <FavoriteButton kind="horse" id={horse.id} label={horse.name} className="absolute right-3 top-3 z-10" />

      <div className="flex flex-1 flex-col border-x border-b border-line px-5 pb-5 pt-5 transition-colors duration-500 group-hover:border-line-strong">
        <p className="eyebrow">{horse.breed.name}</p>
        <h3 className="mt-2.5 text-2xl uppercase leading-tight tracking-wide text-bone">
          <Link href={`/horses/${horse.slug}`} className="transition-colors hover:text-gold">
            {horse.name}
          </Link>
        </h3>
        <dl className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[0.8rem] text-mute-2">
          <div><dt className="sr-only">Age</dt><dd>{formatAge(horse.birthDate, now)}</dd></div>
          <span aria-hidden className="text-mute/50">·</span>
          <div><dt className="sr-only">Gender</dt><dd>{GENDER_LABELS[horse.gender]}</dd></div>
          <span aria-hidden className="text-mute/50">·</span>
          <div><dt className="sr-only">Height</dt><dd>{cmToHands(horse.heightCm)}</dd></div>
        </dl>
        <div className="mt-auto flex items-end justify-between gap-4 pt-5">
          <div className="min-w-0">
            <p className="truncate text-[0.72rem] text-mute">
              {horse.seller.slug ? (
                <Link href={`/sellers/${horse.seller.slug}`} className="hover:text-bone">{horse.seller.name}</Link>
              ) : (
                horse.seller.name
              )}
            </p>
            <VerifiedSellerBadge status={horse.seller.verificationStatus} compact className="mt-1" />
          </div>
          <p className="shrink-0 font-display text-xl tracking-wide text-bone">
            {formatPrice(horse.priceAmount, horse.currency, { onRequest: horse.priceOnRequest })}
          </p>
        </div>
      </div>
    </article>
  );
}

export function HorseCardSkeleton() {
  return (
    <div className="flex animate-pulse flex-col" aria-hidden>
      <div className="aspect-[4/5] bg-ink-2" />
      <div className="space-y-3 border-x border-b border-line p-5">
        <div className="h-2.5 w-24 bg-ink-3" />
        <div className="h-6 w-40 bg-ink-3" />
        <div className="h-3 w-48 bg-ink-3" />
        <div className="h-5 w-full bg-ink-3" />
      </div>
    </div>
  );
}
