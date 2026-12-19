import type { CurrencyCode } from "./domain";

/**
 * Indicative reference rates: 1 EUR = n units of currency.
 * Used ONLY to normalise prices for cross-currency filtering and sorting
 * (Horse.priceEur) and for "≈" hints. Listing prices are always shown in
 * the seller's own currency. Replace with a scheduled FX feed in production.
 */
export const EUR_RATES: Record<CurrencyCode, number> = {
  EUR: 1,
  GBP: 0.85,
  USD: 1.08,
  AED: 3.97,
  SAR: 4.05,
  QAR: 3.93,
  CHF: 0.95,
};

/** Convert minor units in `currency` to EUR minor units. */
export function toEurMinor(amountMinor: number, currency: CurrencyCode): number {
  return Math.round(amountMinor / EUR_RATES[currency]);
}

/** Convert EUR minor units to minor units in `currency`. */
export function fromEurMinor(eurMinor: number, currency: CurrencyCode): number {
  return Math.round(eurMinor * EUR_RATES[currency]);
}
