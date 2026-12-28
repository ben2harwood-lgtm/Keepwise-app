import { claims } from "../trust/claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { isPreviewSite } from "../preview";

/** iPhone purchase screen wording (A7-1). Each line is a claim in content/claims/register.json, pending Ben. */
export const APPLE_PAYWALL_COPY = {
  heading: { id: "CLM-393-001", wording: "Membership in the KeepWise app" },
  terms: {
    id: "CLM-393-002",
    wording: "Payment is taken from your Apple Account when you confirm. Your subscription renews automatically at the price and for the period shown unless you cancel at least 24 hours before the current period ends. You can manage or cancel it in your Apple Account settings.",
  },
  monthly: { id: "CLM-393-003", wording: "Renews every month" },
  yearly: { id: "CLM-393-004", wording: "Renews every year" },
  subscribe: { id: "CLM-393-005", wording: "Subscribe with Apple" },
  restore: { id: "CLM-393-006", wording: "Restore purchases" },
  manage: { id: "CLM-393-007", wording: "Manage subscription" },
  termsLink: { id: "CLM-393-008", wording: "Subscription terms" },
  privacyLink: { id: "CLM-393-009", wording: "How we use your data" },
  signIn: { id: "CLM-393-010", wording: "Sign in to KeepWise first, so your membership is linked to your account." },
  confirming: { id: "CLM-393-011", wording: "We’re confirming your purchase. Your membership starts once it’s confirmed." },
  failed: { id: "CLM-393-012", wording: "That didn’t go through. Please try again." },
  unavailable: { id: "CLM-393-013", wording: "Subscriptions aren’t available right now." },
} as const;

export type ApplePaywallCopy = Record<keyof typeof APPLE_PAYWALL_COPY, string>;

/**
 * Lines that must never go live unapproved. Each is a claim, pending Ben, and gated off: unlike the screen's other
 * lines they show nowhere, not even on the preview site, until Ben approves the exact wording. Until then the screen
 * shows nothing for them.
 *  - J01-1, J01-2, J01-3: screen SLOTS only. The wording is a placeholder that marks the slot; Ben and a legal check
 *    write the real words, which replace the placeholder and its claim.
 *  - J01-5, J01-6, J01-7: outcomes that must never read as a failure or invite another purchase.
 */
export const APPLE_PAYWALL_GATED_COPY = {
  // J01-1: what each tier includes, under its plans (Family).
  tierFamily: { id: "CLM-393-019", wording: "PLACEHOLDER, NOT FOR RELEASE: what Family membership includes." },
  // J01-1: what each tier includes, under its plans (Family Plus).
  tierPlus: { id: "CLM-393-020", wording: "PLACEHOLDER, NOT FOR RELEASE: what Family Plus membership includes." },
  // J01-2: the UK information a buyer must have before the purchase.
  prePurchase: { id: "CLM-393-021", wording: "PLACEHOLDER, NOT FOR RELEASE: UK pre-purchase information." },
  // J01-3: the renewal line next to the buy buttons.
  renewal: { id: "CLM-393-022", wording: "PLACEHOLDER, NOT FOR RELEASE: the renewal and 24-hour cancellation line." },
  // J01-6: pending (Ask to Buy), or Apple took the payment but the phone could not verify it.
  awaiting: { id: "CLM-393-014", wording: "Your purchase is waiting to be confirmed. There’s no need to buy again." },
  // J01-7: Restore found nothing for this Apple Account.
  nothingToRestore: { id: "CLM-393-015", wording: "We didn’t find a subscription to restore." },
  // J01-5: the server kept the purchase because it belongs to another KeepWise account (409 other_account).
  otherAccount: { id: "CLM-393-016", wording: "This purchase is linked to a different KeepWise account. Sign in to that account to use it." },
  // J01-5: the server kept the purchase for a person to look at (409 needs_support).
  needsSupport: { id: "CLM-393-017", wording: "We need to check this purchase before your membership starts. There’s no need to buy again." },
  // J01-5: start answered 409 (already a member, a purchase in progress, or another way of paying): no sheet.
  notNow: { id: "CLM-393-018", wording: "You can’t start an Apple subscription on this account right now." },
} as const;

export type ApplePaywallGatedCopy = { [K in keyof typeof APPLE_PAYWALL_GATED_COPY]: string | null };

function signedOff(id: string, wording: string) {
  const today = new Date().toISOString().slice(0, 10);
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0] as (typeof claims)[number] & { approvedBy?: string; approvedOn?: string };
  return matches.length === 1 && claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today && claim.wording === wording;
}

/**
 * Pending lines show on the preview site only. Live builds get the screen only once Ben approves every line:
 * a purchase screen without its auto-renew terms must never show, so a missing line means no screen at all.
 */
export function applePaywallCopy(): ApplePaywallCopy | null {
  const entries = Object.entries(APPLE_PAYWALL_COPY) as [keyof typeof APPLE_PAYWALL_COPY, { id: string; wording: string }][];
  if (!isPreviewSite() && !entries.every(([, { id, wording }]) => signedOff(id, wording))) return null;
  return Object.fromEntries(entries.map(([key, { wording }]) => [key, wording])) as ApplePaywallCopy;
}

/** Each gated line only once Ben has approved its exact wording; otherwise null, so the screen shows nothing. */
export function applePaywallGatedCopy(): ApplePaywallGatedCopy {
  const entries = Object.entries(APPLE_PAYWALL_GATED_COPY) as [keyof typeof APPLE_PAYWALL_GATED_COPY, { id: string; wording: string }][];
  return Object.fromEntries(entries.map(([key, { id, wording }]) => [key, signedOff(id, wording) ? wording : null])) as ApplePaywallGatedCopy;
}
