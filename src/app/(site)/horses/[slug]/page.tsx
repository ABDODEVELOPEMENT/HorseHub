import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HorseDetail, HorseDetailSkeleton } from "@/components/horse/horse-detail";
import { getHorseBySlug } from "@/lib/data/horses";
import { GENDER_LABELS } from "@/lib/domain";
import { cmToHands, formatPrice } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/horses/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const horse = await getHorseBySlug(slug);
  if (!horse) return { title: "Horse not found", robots: { index: false, follow: true } };

  const cover = horse.media.find((m) => m.type === "IMAGE");
  const gender = GENDER_LABELS[horse.gender].toLowerCase();
  const sold = horse.status === "SOLD";
  const price = formatPrice(horse.priceAmount, horse.currency, { onRequest: horse.priceOnRequest });
  return pageMetadata({
    title: `${horse.name} — ${horse.breed.name} ${gender} ${sold ? "(sold)" : `for sale in ${horse.country.name}`}`,
    description: `${horse.name}: ${horse.breed.name} ${gender}, ${cmToHands(horse.heightCm)}, ${sold ? "sold" : price}. ${horse.headline ?? horse.description}`.slice(0, 300),
    path: `/horses/${horse.slug}`,
    image: cover?.url,
    imageAlt: cover?.alt ?? horse.name,
    // Sold horses stay reachable for buyers following old links but leave the index.
    noIndex: sold,
  });
}

export default function Page({ params }: PageProps<"/horses/[slug]">) {
  return (
    <Suspense fallback={<HorseDetailSkeleton />}>
      <HorsePage params={params} />
    </Suspense>
  );
}

async function HorsePage({ params }: { params: PageProps<"/horses/[slug]">["params"] }) {
  const { slug } = await params;
  const horse = await getHorseBySlug(slug);
  if (!horse) notFound();
  return <HorseDetail horse={horse} />;
}
