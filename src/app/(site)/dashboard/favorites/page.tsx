import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Heart } from "lucide-react";
import { HorseCard } from "@/components/horse/horse-card";
import { EquipmentCard } from "@/components/equipment/equipment-card";
import { FavoriteButton } from "@/components/favorites/favorites";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { horseCardSelect } from "@/lib/data/horses";
import { equipmentCardSelect } from "@/lib/data/equipment";
import { formatDate } from "@/lib/format";
import { requireAccount } from "@/lib/session";

export const metadata: Metadata = { title: "Saved listings", robots: { index: false, follow: false } };

export default function FavoritesPage() {
  return (
    <Suspense fallback={<div className="animate-pulse space-y-6" aria-busy="true" aria-label="Loading saved listings"><div className="h-14 w-64 bg-ink-2" /><div className="grid gap-6 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="aspect-[4/5] bg-ink-2" />)}</div></div>}>
      <Favorites />
    </Suspense>
  );
}

const visible = (l: { status: string; publishedAt: Date | null; seller: { status: string } }) =>
  l.status === "ACTIVE" && l.publishedAt !== null && l.seller.status === "ACTIVE";

async function Favorites() {
  const user = await requireAccount("/dashboard/favorites");
  const [horseFavs, itemFavs] = await Promise.all([
    db.favorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        horse: { select: { ...horseCardSelect, status: true, publishedAt: true, seller: { select: { ...horseCardSelect.seller.select, status: true } } } },
      },
    }),
    db.equipmentFavorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        equipment: { select: { ...equipmentCardSelect, publishedAt: true, seller: { select: { ...equipmentCardSelect.seller.select, status: true } } } },
      },
    }),
  ]);

  const horses = horseFavs.filter((f) => visible(f.horse));
  const items = itemFavs.filter((f) => visible(f.equipment));
  const gone = [
    ...horseFavs.filter((f) => !visible(f.horse)).map((f) => ({ kind: "horse" as const, id: f.horse.id, title: f.horse.name, status: f.horse.status, href: f.horse.status === "SOLD" && f.horse.seller.status === "ACTIVE" ? `/horses/${f.horse.slug}` : null, savedAt: f.createdAt })),
    ...itemFavs.filter((f) => !visible(f.equipment)).map((f) => ({ kind: "equipment" as const, id: f.equipment.id, title: f.equipment.title, status: f.equipment.status, href: f.equipment.status === "SOLD" && f.equipment.seller.status === "ACTIVE" ? `/equipment/${f.equipment.slug}` : null, savedAt: f.createdAt })),
  ];
  const total = horseFavs.length + itemFavs.length;

  return (
    <>
      <header>
        <p className="eyebrow">Your shortlist</p>
        <h1 className="mt-4 text-5xl uppercase leading-none text-bone">Saved</h1>
        <p className="mt-4 max-w-2xl text-sm text-mute-2">
          Horses and equipment you&apos;ve saved with the heart icon. Only you can see this list; sellers see how many members saved a listing, never who.
        </p>
      </header>

      {total === 0 ? (
        <div className="mt-12">
          <EmptyState
            icon={Heart}
            title="Nothing saved yet"
            description="Tap the heart on any horse or item to keep it here while you compare."
            action={{ href: "/horses-for-sale", label: "Browse horses" }}
          />
        </div>
      ) : (
        <>
          {horses.length > 0 && (
            <section aria-labelledby="saved-horses" className="mt-14">
              <h2 id="saved-horses" className="text-3xl uppercase text-bone">Horses <span className="text-mute">({horses.length})</span></h2>
              <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
                {horses.map((f) => <HorseCard key={f.horse.id} horse={f.horse} />)}
              </div>
            </section>
          )}

          {items.length > 0 && (
            <section aria-labelledby="saved-equipment" className="mt-20">
              <h2 id="saved-equipment" className="text-3xl uppercase text-bone">Equipment <span className="text-mute">({items.length})</span></h2>
              <div className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((f) => <EquipmentCard key={f.equipment.id} item={f.equipment} />)}
              </div>
            </section>
          )}

          {gone.length > 0 && (
            <section aria-labelledby="saved-gone" className="mt-20">
              <h2 id="saved-gone" className="text-2xl uppercase text-bone">No longer available</h2>
              <p className="mt-2 text-sm text-mute-2">These listings were sold or taken offline after you saved them.</p>
              <ul className="mt-6 divide-y divide-line border border-line">
                {gone.map((g) => (
                  <li key={`${g.kind}-${g.id}`} className="flex items-center justify-between gap-4 p-4 md:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-bone">
                        {g.href ? <Link href={g.href} className="hover:text-gold">{g.title}</Link> : g.title}
                      </p>
                      <p className="mt-1 text-xs text-mute">
                        {g.kind === "horse" ? "Horse" : "Equipment"} · {g.status === "SOLD" ? "Sold" : "Not listed"} · saved {formatDate(g.savedAt, "short")}
                      </p>
                    </div>
                    <FavoriteButton kind={g.kind} id={g.id} label={g.title} refresh className="shrink-0 border border-line-strong" />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}
