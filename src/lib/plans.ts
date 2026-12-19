/**
 * Commercial offer. Prices are proposals and are displayed in USD.
 * Stripe Price IDs come from env (see .env.example); nothing is charged
 * unless Stripe is configured — see src/lib/integrations/stripe.ts.
 */
export type PlanId = "FREE" | "FEATURED" | "PROFESSIONAL" | "BUSINESS";

export type PlanDefinition = {
  id: PlanId;
  name: string;
  priceUsd: number;
  interval: "free" | "one-time-30-days" | "month";
  priceLabel: string;
  intervalLabel: string;
  summary: string;
  features: string[];
  limits: {
    activeListings: number | null;
    photosPerListing: number;
    videosPerListing: number;
    featuredCreditsPerMonth: number;
    /** Live or in-review equipment items (tack, rider wear, transport); null = unlimited. */
    equipmentListings: number | null;
  };
  stripePriceEnv?: string;
  highlighted?: boolean;
};

export const PLANS: PlanDefinition[] = [
  {
    id: "FREE",
    name: "Basic",
    priceUsd: 0,
    interval: "free",
    priceLabel: "Free",
    intervalLabel: "forever",
    summary: "List a horse privately and reach buyers worldwide.",
    features: ["1 active listing", "Up to 8 photos", "5 equipment items for sale", "Buyer messaging", "Listed in search and breed pages"],
    limits: { activeListings: 1, photosPerListing: 8, videosPerListing: 0, featuredCreditsPerMonth: 0, equipmentListings: 5 },
  },
  {
    id: "FEATURED",
    name: "Featured Listing",
    priceUsd: 19,
    interval: "one-time-30-days",
    priceLabel: "$19",
    intervalLabel: "per listing · 30 days",
    summary: "Put one horse at the top of search and on the homepage.",
    features: ["Top placement in 'Featured' sort", "Homepage featured carousel", "Featured badge", "Add to any listing, any plan"],
    limits: { activeListings: null, photosPerListing: 0, videosPerListing: 0, featuredCreditsPerMonth: 0, equipmentListings: null },
    stripePriceEnv: "STRIPE_PRICE_FEATURED_LISTING",
  },
  {
    id: "PROFESSIONAL",
    name: "Professional",
    priceUsd: 49,
    interval: "month",
    priceLabel: "$49",
    intervalLabel: "per month",
    summary: "For breeders and riders selling several horses a year.",
    features: [
      "Up to 15 active listings",
      "25 photos and 3 videos per horse",
      "50 equipment items for sale",
      "Public seller profile",
      "Listing analytics",
      "1 featured listing credit per month",
      "Seller verification review",
    ],
    limits: { activeListings: 15, photosPerListing: 25, videosPerListing: 3, featuredCreditsPerMonth: 1, equipmentListings: 50 },
    stripePriceEnv: "STRIPE_PRICE_PROFESSIONAL_MONTHLY",
    highlighted: true,
  },
  {
    id: "BUSINESS",
    name: "Business",
    priceUsd: 99,
    interval: "month",
    priceLabel: "$99",
    intervalLabel: "per month",
    summary: "For dealers, stables and studs with a full sales string.",
    features: [
      "Unlimited active listings",
      "40 photos and 10 videos per horse",
      "Unlimited equipment items",
      "Stable page in the directory",
      "Advanced analytics",
      "4 featured listing credits per month",
      "Priority verification & support",
    ],
    limits: { activeListings: null, photosPerListing: 40, videosPerListing: 10, featuredCreditsPerMonth: 4, equipmentListings: null },
    stripePriceEnv: "STRIPE_PRICE_BUSINESS_MONTHLY",
  },
];

export const getPlan = (id: PlanId) => PLANS.find((p) => p.id === id)!;
