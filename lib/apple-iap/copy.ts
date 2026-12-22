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
