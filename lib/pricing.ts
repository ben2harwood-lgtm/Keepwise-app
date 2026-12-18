/** Approved 13 December 2026. Both first payment and renewal use the plan price. */
export const plans = {
  "family-year": { name: "KeepWise Family", pence: 9900, interval: "year", tier: "family", lookupKey: "keepwise_yearly_9900" },
  "family-month": { name: "KeepWise Family", pence: 1100, interval: "month", tier: "family", lookupKey: "keepwise_monthly_1100" },
  "plus-year": { name: "KeepWise Family Plus", pence: 19900, interval: "year", tier: "plus", lookupKey: "keepwise_plus_yearly_19900" },
} as const;
export type Plan = keyof typeof plans;
export function isPlan(value: unknown): value is Plan {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(plans, value);
}
/** New offers only. Existing subscriptions and receipts still recognise all plans. */
export function isOfferedPlan(value: unknown): value is Plan {
  if (!isPlan(value)) return false;
  if (plans[value].tier === "family") return true;
  return process.env.PLUS_IN_DEVELOPMENT !== "1" && process.env.PLUS_ON_SALE === "1" &&
    (process.env.PRICING_VARIANT ?? "two-tier") === "two-tier";
}
export function expectedPence(plan: Plan): number {
  return plans[plan].pence;
}

// Existing /checkout/system links and the local rehearsal use annual Family.
export const offer = {
  currency: "GBP", systemPence: expectedPence("family-year"), renewalPence: expectedPence("family-year"), giftPence: 9900,
  initialUpdatesMonths: 12, renewalMonths: 12,
  taxTreatment: "pending-review", renewalMethod: "automatic",
  cancellationTerms: "pending-review",
  baseAccess: "Paid membership access survives updates expiry; refunded purchases do not grant access.",
  deliverables: "Household membership for 12 months; renews automatically at the stated renewal price unless cancelled.",
} as const;
export const pricing = {
  currency: offer.currency, currencySymbol: "£",
  system: offer.systemPence / 100, stayCurrentYear: offer.renewalPence / 100,
} as const;
export function gbp(amount: number): string { return `${pricing.currencySymbol}${amount}`; }

/** Pence as words, e.g. 9900 -> "£99". */
export function gbpPence(pence: number): string {
  return pence % 100 ? `${pricing.currencySymbol}${(pence / 100).toFixed(2)}` : gbp(pence / 100);
}

/** "18 December 2027" for a yyyy-mm-dd date, in UK words. */
export function dateWords(isoDay: string): string {
  return new Date(`${isoDay}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

