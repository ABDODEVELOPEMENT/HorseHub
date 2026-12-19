import type { CurrencyCode } from "./domain";

const priceFormatters = new Map<string, Intl.NumberFormat>();

export function formatPrice(
  amountMinor: number | null | undefined,
  currency: CurrencyCode | string,
  opts: { onRequest?: boolean; compact?: boolean } = {},
): string {
  if (opts.onRequest || amountMinor == null) return "Price on request";
  const key = `${currency}-${opts.compact ? "c" : "f"}`;
  let fmt = priceFormatters.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
      notation: opts.compact ? "compact" : "standard",
    });
    priceFormatters.set(key, fmt);
  }
  return fmt.format(amountMinor / 100);
}

/** Age in whole years at `at` (defaults to now). Computed in UTC to be timezone-stable. */
export function ageInYears(birthDate: Date | string, at: Date = new Date()): number {
  const b = new Date(birthDate);
  let age = at.getUTCFullYear() - b.getUTCFullYear();
  const m = at.getUTCMonth() - b.getUTCMonth();
  if (m < 0 || (m === 0 && at.getUTCDate() < b.getUTCDate())) age--;
  return Math.max(0, age);
}

export function formatAge(birthDate: Date | string, at?: Date): string {
  const age = ageInYears(birthDate, at);
  if (age === 0) return "Under 1 year";
  return `${age} ${age === 1 ? "year" : "years"}`;
}

/** Centimetres → hands notation, e.g. 168 cm → "16.2 hh". */
export function cmToHands(cm: number): string {
  const totalInches = cm / 2.54;
  const hands = Math.floor(totalInches / 4);
  const remainder = Math.round(totalInches - hands * 4);
  if (remainder === 4) return `${hands + 1}.0 hh`;
  return `${hands}.${remainder} hh`;
}

export function formatHeight(cm: number): string {
  return `${cmToHands(cm)} · ${cm} cm`;
}

export function formatDate(date: Date | string, style: "long" | "short" = "long"): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-GB").format(n);
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Date and time for message threads, shown in UTC so server and browser agree. */
export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(date));
}
