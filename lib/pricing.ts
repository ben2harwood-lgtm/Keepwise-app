/**
 * The ONE place the price lives. Everything customer-facing reads it from here
 * (via `gbp(pricing.system)`); never type a price into a page.
 * Founding household membership (Ben, 6 Dec 2026): 7900 pence for the first year, which runs
 * 365 days from FOUNDING_ACCESS_START or from payment if later. Every membership renews
 * automatically; founding renews at foundingRenewalPence (a setting, default the standard year).
 * Standard plans: 999 pence a month or 9900 a year (not shown during the founding sale).
 * Design: docs/launch/SUBSCRIPTIONS.md.
 */
export const FOUNDING_ACCESS_START = "2027-01-18";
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

/** "18 January 2027" for a yyyy-mm-dd date, in UK words. */
export function dateWords(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * The checkout's refund-timing line. Buyers who pay well before the founding start are told that
 * the 14-day window, which runs from payment, closes before their membership opens.
 */
export function refundTimingLine(now = new Date(), start = FOUNDING_ACCESS_START): string | null {
  const opens = Date.parse(`${start}T00:00:00Z`);
  const windowEnds = now.getTime() + 14 * 86_400_000;
  if (!(windowEnds < opens)) return null;
  const ends = new Date(windowEnds).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
  return `Your 14-day refund window starts today, when you pay, and ends on ${ends}. That is before your membership opens on ${dateWords(start)}.`;
}
