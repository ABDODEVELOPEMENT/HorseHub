/**
 * Domain constants shared by the UI, validation and seed.
 * Enum values mirror prisma/schema.prisma — keep them in sync.
 */

export const GENDERS = ["MARE", "STALLION", "GELDING"] as const;
export type GenderValue = (typeof GENDERS)[number];

export const GENDER_LABELS: Record<GenderValue, string> = {
  MARE: "Mare",
  STALLION: "Stallion",
  GELDING: "Gelding",
};

export const TRAINING_LEVELS = [
  "UNBACKED",
  "STARTED",
  "NOVICE",
  "INTERMEDIATE",
  "ADVANCED",
  "INTERNATIONAL",
] as const;
export type TrainingLevelValue = (typeof TRAINING_LEVELS)[number];

export const TRAINING_LEVEL_LABELS: Record<TrainingLevelValue, string> = {
  UNBACKED: "Unbacked",
  STARTED: "Started under saddle",
  NOVICE: "Novice",
  INTERMEDIATE: "Intermediate",
  ADVANCED: "Advanced",
  INTERNATIONAL: "International / FEI",
};

export const CURRENCIES = ["EUR", "GBP", "USD", "AED", "SAR", "QAR", "CHF"] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];

export const SELLER_TYPE_LABELS = {
  PRIVATE: "Private seller",
  BREEDER: "Breeder",
  PROFESSIONAL: "Professional dealer",
  STABLE: "Stable",
} as const;

export const DOCUMENT_TYPE_LABELS = {
  PASSPORT: "Equine passport",
  VETERINARY_REPORT: "Veterinary report",
  XRAY_REPORT: "X-ray report",
  PEDIGREE_CERTIFICATE: "Pedigree certificate",
  STUDBOOK_REGISTRATION: "Studbook registration",
  COMPETITION_RECORD: "Competition record",
  OTHER: "Other document",
} as const;

export const VERIFICATION_FIELD_LABELS = {
  IDENTITY: "Identity",
  PEDIGREE: "Pedigree",
  VETERINARY: "Veterinary",
  OWNERSHIP: "Ownership",
  COMPETITION_RECORD: "Competition record",
} as const;

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;
export type SortValue = (typeof SORT_OPTIONS)[number]["value"];

/** Height presets in centimetres, labelled in hands (1 hand = 4 in = 10.16 cm). */
export const HEIGHT_STEPS_CM = [140, 148, 155, 160, 165, 170, 175, 180] as const;

export const PAGE_SIZE = 12;

// ── Equipment ────────────────────────────────────────────────────────────

export const EQUIPMENT_CATEGORIES = [
  "SADDLES", "BRIDLES", "BOOTS_PADS", "RUGS", "RIDER_WEAR", "GROOMING_STABLE", "TRANSPORT", "OTHER",
] as const;
export type EquipmentCategoryValue = (typeof EQUIPMENT_CATEGORIES)[number];

/** Label, URL slug and one-line description of each equipment category. */
export const EQUIPMENT_CATEGORY_INFO: Record<EquipmentCategoryValue, { label: string; slug: string; description: string }> = {
  SADDLES: { label: "Saddles", slug: "saddles", description: "Dressage, jumping, general-purpose and western saddles." },
  BRIDLES: { label: "Bridles & bits", slug: "bridles", description: "Snaffle and double bridles, bits, reins, nosebands and martingales." },
  BOOTS_PADS: { label: "Boots & saddle pads", slug: "boots-pads", description: "Tendon and fetlock boots, bandages, saddle pads and girths." },
  RUGS: { label: "Rugs & blankets", slug: "rugs", description: "Turnout, stable, cooler and fly rugs." },
  RIDER_WEAR: { label: "Rider wear", slug: "rider-wear", description: "Helmets, riding boots, jackets, breeches and body protectors." },
  GROOMING_STABLE: { label: "Grooming & stable", slug: "grooming-stable", description: "Grooming kits, stable and yard equipment." },
  TRANSPORT: { label: "Trailers & horseboxes", slug: "transport", description: "Horse trailers and horseboxes." },
  OTHER: { label: "Other", slug: "other", description: "Everything else for horse and rider." },
};

export const ITEM_CONDITIONS = ["NEW", "LIKE_NEW", "GOOD", "FAIR"] as const;
export type ItemConditionValue = (typeof ITEM_CONDITIONS)[number];

export const ITEM_CONDITION_LABELS: Record<ItemConditionValue, string> = {
  NEW: "New",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
};

export const EQUIPMENT_SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;
