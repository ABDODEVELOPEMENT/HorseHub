import Link from "next/link";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { ListingForm } from "@/components/listings/listing-form";
import { BecomeSellerCard } from "@/components/listings/become-seller";
import { db } from "@/lib/db";
import { getListingFormOptions } from "@/lib/listings";
import { requireAccount } from "@/lib/session";
import type { ListingInput } from "@/lib/validation/listing";

export const metadata: Metadata = { title: "New listing", robots: { index: false, follow: false } };

export default function NewListingPage() {
  return (
    <>
      <Link href="/dashboard/listings" className="inline-flex items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">
        <ArrowLeft className="size-3.5" aria-hidden />All listings
      </Link>
      <h1 className="mt-6 text-5xl uppercase leading-none text-bone">New listing</h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-mute-2">
        Start with the details. After saving you can add photos, videos and highlights. Nothing is public until you submit the listing.
      </p>
      <div className="mt-12 max-w-4xl">
        <Suspense fallback={<div className="h-[60rem] animate-pulse bg-ink-2" aria-busy="true" />}>
          <NewListing />
        </Suspense>
      </div>
    </>
  );
}

async function NewListing() {
  const user = await requireAccount("/dashboard/listings/new");
  if (!user.isSeller) return <BecomeSellerCard />;

  const [options, country] = await Promise.all([
    getListingFormOptions(user.id),
    user.countryId ? db.country.findUnique({ where: { id: user.countryId }, select: { id: true, currency: true } }) : null,
  ]);
  const defaults: ListingInput = {
    name: "", headline: "", description: "", breedId: "", gender: "" as ListingInput["gender"], birthDate: "", heightCm: "", color: "",
    trainingLevel: "STARTED", disciplineIds: [], priceOnRequest: false, price: "", currency: country?.currency ?? "EUR",
    countryId: country?.id ?? "", city: "", stableId: "", sire: "", dam: "", damSire: "", studbook: "", ueln: "", microchip: "", passportNumber: "",
  };
  return <ListingForm mode="create" defaults={defaults} options={options} />;
}
