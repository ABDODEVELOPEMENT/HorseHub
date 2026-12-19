import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { EquipmentForm } from "@/components/equipment/equipment-form";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { db } from "@/lib/db";
import { getEquipmentFormOptions } from "@/lib/equipment";
import { requireAccount } from "@/lib/session";
import type { EquipmentInput } from "@/lib/validation/equipment";

export const metadata: Metadata = { title: "New equipment item", robots: { index: false, follow: false } };

export default function NewEquipmentPage() {
  return (
    <>
      <Link href="/dashboard/equipment" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />All equipment
      </Link>
      <h1 className="mt-6 text-5xl uppercase leading-none text-bone">New item</h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mute-2">
        Describe the item first. After saving you can add photos. Nothing is public until you submit it.
      </p>
      <div className="mt-12 max-w-4xl">
        <Suspense fallback={<div className="h-[50rem] animate-pulse bg-ink-2" aria-busy="true" />}>
          <NewEquipment />
        </Suspense>
      </div>
    </>
  );
}

async function NewEquipment() {
  const user = await requireAccount("/dashboard/equipment/new");
  if (!user.isSeller) return <BecomeSellerCard />;
  const [options, country] = await Promise.all([
    getEquipmentFormOptions(),
    user.countryId ? db.country.findUnique({ where: { id: user.countryId }, select: { id: true, currency: true } }) : null,
  ]);
  const defaults: EquipmentInput = {
    title: "", description: "", category: "" as EquipmentInput["category"], condition: "" as EquipmentInput["condition"], brand: "", size: "",
    disciplineIds: [], price: "", currency: country?.currency ?? "EUR", countryId: country?.id ?? "", city: "",
  };
  return <EquipmentForm mode="create" defaults={defaults} options={options} />;
}
