import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EquipmentDetailView, EquipmentDetailSkeleton } from "@/components/equipment/equipment-detail";
import { getEquipmentBySlug } from "@/lib/data/equipment";
import { EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS } from "@/lib/domain";
import { formatPrice } from "@/lib/format";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/equipment/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const item = await getEquipmentBySlug(slug);
  if (!item) return { title: "Item not found", robots: { index: false, follow: true } };
  const sold = item.status === "SOLD";
  const cover = item.media[0];
  return pageMetadata({
    title: `${item.title} ${sold ? "(sold)" : `for sale in ${item.country.name}`}`,
    description: `${EQUIPMENT_CATEGORY_INFO[item.category].label}, ${ITEM_CONDITION_LABELS[item.condition].toLowerCase()}, ${sold ? "sold" : formatPrice(item.priceAmount, item.currency)}. ${item.description}`.slice(0, 300),
    path: `/equipment/${item.slug}`,
    image: cover?.url,
    imageAlt: cover?.alt ?? item.title,
    noIndex: sold,
  });
}

export default function Page({ params }: PageProps<"/equipment/[slug]">) {
  return (
    <Suspense fallback={<EquipmentDetailSkeleton />}>
      <EquipmentPage params={params} />
    </Suspense>
  );
}

async function EquipmentPage({ params }: { params: PageProps<"/equipment/[slug]">["params"] }) {
  const { slug } = await params;
  const item = await getEquipmentBySlug(slug);
  if (!item) notFound();
  return <EquipmentDetailView item={item} />;
}
