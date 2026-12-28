import type { ApplePaywallGatedCopy } from "./copy"; // Type only: copy.ts reads the claims list, which stays on the server.

/** J01-2, J01-3: shown together, in this order, or not at all. The line for each plan goes above them. */
export const KEY_FACTS = ["renewal", "howToCancel", "priceChanges", "reminders", "prePurchase"] as const;
const KEY_LINES = ["factsHeading", "factsYear", "factsMonth", ...KEY_FACTS, "appleTermsLink"] as const;

/** Whether every line of the UK information is approved. */
export function keyFactsReady(gated: ApplePaywallGatedCopy) {
  return KEY_LINES.every(key => gated[key] !== null);
}

/** J01-1: what this plan includes, which its buyer must be able to read first. Null while unapproved: then it can't be bought. */
export const planIncludes = (gated: ApplePaywallGatedCopy, product: { id: string }) =>
  product.id.includes(".familyplus.") ? gated.tierPlus : gated.tierFamily;

/**
 * The plan's own line, with Apple's name and prices for it. Null while it is unapproved, or when the app gave no monthly
 * figure for a yearly plan (an app older than AppleStore.swift's monthlyPrice): then that plan can't be bought.
 */
export function planFacts(gated: ApplePaywallGatedCopy, product: { displayName: string; displayPrice: string; periodUnit: string; monthlyPrice?: string }) {
  const yearly = product.periodUnit === "year";
  const wording = yearly ? gated.factsYear : gated.factsMonth;
  if (!wording || (yearly && !product.monthlyPrice)) return null;
  const values: Record<string, string> = { name: product.displayName, price: product.displayPrice, monthly: product.monthlyPrice ?? "" };
  return wording.replace(/\{(name|price|monthly)\}/g, (_, key: string) => values[key]);
}
