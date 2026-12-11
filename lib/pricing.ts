/**
 * The ONE place the price lives. Everything customer-facing reads it from here
 * (via `gbp(pricing.system)`); never type a price into a page.
 * Founding household membership (Ben, 6 Dec 2026): 7900 pence for the first year. Access starts on the day
 * the buyer pays and the first year runs 365 days from then (Ben, 11 Dec 2026: "Charge on the day access
 * starts"; sales open only once the site is ready, so nobody pays now for access later). Every membership renews
 * automatically; founding renews at foundingRenewalPence (a setting, default the standard year).
 * Standard plans: 999 pence a month or 9900 a year (not shown during the founding sale).
 * Design: docs/launch/SUBSCRIPTIONS.md.
 */
export const offer = {
  currency: "GBP", systemPence: 7900, renewalPence: 7900,
  foundingRenewalPence: 9900, standardYearPence: 9900, standardMonthPence: 999,
  initialUpdatesMonths: 12, renewalMonths: 12,
  taxTreatment: "pending-review", renewalMethod: "automatic",
  cancellationTerms: "pending-review",
  baseAccess: "Paid membership access survives updates expiry; refunded purchases do not grant access.",
  deliverables: "Household membership for 12 months; renews automatically at the stated renewal price unless cancelled.",
} as const;
export const pricing = {
  currency: offer.currency, currencySymbol: "£",
  system: offer.systemPence / 100, stayCurrentYear: offer.renewalPence / 100,
  foundingRenewal: offer.foundingRenewalPence / 100,
} as const;
export function gbp(amount: number): string { return `${pricing.currencySymbol}${amount}`; }

/** Pence as words, e.g. 999 -> "£9.99", 9900 -> "£99". */
export function gbpPence(pence: number): string {
  return pence % 100 ? `${pricing.currencySymbol}${(pence / 100).toFixed(2)}` : gbp(pence / 100);
}

/** "18 December 2027" for a yyyy-mm-dd date, in UK words. */
export function dateWords(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

