/**
 * The ONE place the price lives. Everything customer-facing reads it from here
 * (via `gbp(pricing.system)`); never type a price into a page.
 * Household membership: 7900 pence for 12 months, for the whole household.
 * It does not renew by itself; the renewal amount is the same stated price.
 * Tax, renewal method and cancellation terms still require launch review.
 */
export const offer = {
  currency: "GBP", systemPence: 7900, renewalPence: 7900,
  initialUpdatesMonths: 12, renewalMonths: 12,
  taxTreatment: "pending-review", renewalMethod: "pending-review",
  cancellationTerms: "pending-review",
  baseAccess: "Paid membership access survives updates expiry; refunded purchases do not grant access.",
  deliverables: "Household membership for 12 months; optional renewal at the stated price.",
} as const;
export const pricing = {
  currency: offer.currency, currencySymbol: "£",
  system: offer.systemPence / 100, stayCurrentYear: offer.renewalPence / 100,
} as const;
export function gbp(amount: number): string { return `${pricing.currencySymbol}${amount}`; }
