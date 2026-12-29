import { claims } from "../trust/claims-slim.generated.json";
import { validDay } from "../../contracts/primitives";
import { NOTICE_ADDITIONS } from "../privacy-app-words";
import { isPreviewSite } from "../preview";
import { claimSignedOff } from "../trust/claims";
import { holdsPlace } from "../trust/approver.mjs";

/** iPhone purchase screen wording (A7-1). Each line is a claim in content/claims/register.json, pending Ben. */
export const APPLE_PAYWALL_COPY = {
  heading: { id: "CLM-393-001", wording: "Membership in the KeepWise app" },
  terms: {
    id: "CLM-393-002",
    wording: "You agree to pay when you confirm your purchase. Apple charges a payment method linked to your Apple Account, either then or within the next few days. You can use the payment methods Apple offers you for this subscription.",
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

/** The lines only somebody buying needs. Without them the screen sells nothing, but still offers Restore and Manage. */
type BuyingLine = "terms" | "monthly" | "yearly" | "subscribe";
export type ApplePaywallCopy = Record<keyof typeof APPLE_PAYWALL_COPY, string>;
export type AppleScreenCopy = Omit<ApplePaywallCopy, BuyingLine> & Record<BuyingLine, string | null>;

/**
 * Lines that must never go live unapproved. Each is a claim, pending Ben, and gated off: unlike the screen's other
 * lines they show nowhere, not even on the preview site, until Ben approves the exact wording. Until then the screen
 * shows nothing for them.
 *  - J01-1: what each plan includes. Family Plus is still a placeholder: it isn't on sale (lib/apple-iap/review.ts).
 *  - J01-2, J01-3: the UK information the law wants all together before somebody subscribes (Digital Markets,
 *    Competition and Consumers Act 2024, section 256 and Schedule 23 Part 1). ./facts.ts lists it. With any line
 *    missing, none of it shows and nobody can buy.
 *  - J01-5, J01-6, J01-7: outcomes that must never read as a failure or invite another purchase.
 */
export const APPLE_PAYWALL_GATED_COPY = {
  // J01-1: what each tier includes, under its plans (Family).
  tierFamily: { id: "CLM-393-019", wording: "Family includes guided set-up for a first phone, parent courses, conversations to practise, step-by-step plans for big changes, and tools to keep your household’s plan up to date. It’s online only, for one household. The buyer must be a parent or carer aged 18 or over." },
  // J01-1: what each tier includes, under its plans (Family Plus).
  tierPlus: { id: "CLM-393-020", wording: "PLACEHOLDER, NOT FOR RELEASE: what Family Plus membership includes." },
  // J01-2: the heading over the UK information, and one line for each plan with its own prices from Apple.
  factsHeading: { id: "CLM-400-243", wording: "Before you subscribe" },
  factsYear: { id: "CLM-400-244", wording: "{name} costs {price}, paid once a year. That works out at {monthly} a month. The least you’ll pay in total is {price}." },
  factsMonth: { id: "CLM-400-245", wording: "{name} costs {price}, paid once a month. The least you’ll pay in total is {price}." },
  // J01-3: how it renews and ends, with Apple's early payment.
  renewal: { id: "CLM-393-022", wording: "Your subscription renews automatically, and you keep paying, until you cancel. You can cancel at any time, with no notice period. To avoid the next payment, it’s best to cancel at least 24 hours before the renewal date, because Apple may take the payment up to 24 hours early. If you cancel later than that, it doesn’t take away your legal rights. Your membership stays open until the end of the time you’ve paid for." },
  howToCancel: { id: "CLM-400-246", wording: "To cancel, open Settings on your iPhone or iPad, tap your name, then Subscriptions. Choose KeepWise and tap Cancel Subscription. You can also use the “Manage subscription” button on this screen." },
  priceChanges: { id: "CLM-400-247", wording: "We may increase your renewal price to reflect increases in the cost of providing KeepWise, changes in taxes or the cost of significant improvements to the service. We can change the price only at renewal. We cannot change how often you pay. Apple will tell you at least 30 days before a price goes up, so you can cancel first. For some rises Apple asks you to agree, and your subscription ends if you don’t." },
  reminders: { id: "CLM-400-248", wording: "Apple sends the renewal reminders. If you pay yearly, you get two before each renewal: one 30 to 40 days before your last day to stop it, and one 5 to 10 days before that day. If you pay monthly, you get one every six months, 14 to 30 days before your last day to stop the next payment." },
  // J01-2: the summary of the cooling-off rights, and the link to all of it in one place (/terms#apple).
  prePurchase: { id: "CLM-393-021", wording: "Your legal right to change your mind starts when you subscribe and normally ends at the end of the 14th day afterwards. Apple also gives you 14 days from the date on your receipt to withdraw. You can get a full refund when you withdraw from your initial subscription. If you pay yearly, you can also withdraw within 14 days after each yearly renewal. Apple may then deduct a proportionate amount for what you’ve already received. To withdraw, open Purchase History in your Apple Account, select the subscription and choose Withdraw Transaction. On Apple’s website, select the subscription again, tap Next, then Confirm. You can also send Apple a clear statement that you want to withdraw." },
  appleTermsLink: { id: "CLM-400-249", wording: "Full subscription information, including your cancellation and refund rights" },
  // Roll-112 Q01 J01-2: Apple's standard licence agreement for the app (APPLE_EULA_URL), beside the privacy link.
  eulaLink: { id: "CLM-400-357", wording: "Terms of Use (EULA)" },
  // J01-6: Apple took the payment but the phone could not verify it.
  awaiting: { id: "CLM-393-014", wording: "Your purchase is waiting to be confirmed. There’s no need to buy again." },
  // J01-7: Restore found nothing for this Apple Account.
  nothingToRestore: { id: "CLM-393-015", wording: "We didn’t find a subscription to restore." },
  // J01-5: the server kept the purchase because it belongs to another KeepWise account (409 other_account).
  otherAccount: { id: "CLM-393-016", wording: "This purchase is linked to a different KeepWise account. Sign in to that account to use it." },
  // J01-5: the server kept the purchase for a person to look at (409 needs_support).
  needsSupport: { id: "CLM-393-017", wording: "We need to check this purchase before your membership starts. Please email us with the order number from your Apple receipt. There’s no need to buy again." },
  // roll-85 Q05 J01-5: the purchase call failed without saying whether Apple took it. Roll-106 Q07 J01-2: also a purchase waiting for
  // a parent (Ask to Buy) or the bank, because Apple never tells the app when it is declined. Never followed by a buy button.
  uncertain: { id: "CLM-400-350", wording: "We couldn’t confirm whether your purchase went through. Check your Apple subscriptions before trying again." },
  // J01-5: start answered 409 (already a member, a purchase in progress, or another way of paying): no sheet.
  notNow: { id: "CLM-393-018", wording: "You can’t start an Apple subscription on this account right now." },
} as const;

export type ApplePaywallGatedCopy = { [K in keyof typeof APPLE_PAYWALL_GATED_COPY]: string | null };

function signedOff(id: string, wording: string) {
  const today = new Date().toISOString().slice(0, 10);
  const matches = claims.filter(c => c.id === id);
  const claim = matches[0] as (typeof claims)[number] & { approvedBy?: string; approvedOn?: string };
  return matches.length === 1 && claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today && claim.wording === wording && !holdsPlace(wording) && claimSignedOff(id);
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

/**
 * Roll-106 Q07 J01-1: the screen with Restore and Manage only, for somebody who may already have paid. It waits for its own lines and
 * not for the ones about buying, so an approval of those that runs out never takes it away.
 */
export function appleRecoveryCopy(): AppleScreenCopy | null {
  const entries = Object.entries(APPLE_PAYWALL_COPY) as [keyof ApplePaywallCopy, { id: string; wording: string }][];
  const buying = (key: string) => ["terms", "monthly", "yearly", "subscribe"].includes(key);
  if (!isPreviewSite() && !entries.every(([key, { id, wording }]) => buying(key) || signedOff(id, wording))) return null;
  return Object.fromEntries(entries.map(([key, { wording }]) => [key, buying(key) ? null : wording])) as AppleScreenCopy;
}

/**
 * Nobody can start a purchase before all of these are approved:
 *  - the Apple paragraph on /terms and the Apple section of the privacy notice (app/privacy/page.tsx);
 *  - what the account page says about an Apple membership (236, 237), with its links to manage it and ask for a refund;
 *  - Apple's licence link, and every way a purchase or Restore can end, so the screen is never silent (roll-112 Q01 J01-2, J01-8);
 *  - on /account/delete: deleting at once (120, with its email 123), that Apple goes on charging (121), and what we keep of an
 *    Apple purchase (351), and that one still waiting for approval can go through afterwards (358). Apple refuses an app without them (guideline 5.1.1(v), roll-112 Q01 J01-4, Q03 J01-10).
 */
const { uncertain, eulaLink, awaiting, nothingToRestore, otherAccount, needsSupport, notNow } = APPLE_PAYWALL_GATED_COPY;
export const NEEDED_TO_BUY = [NOTICE_ADDITIONS.termsApple.id, "CLM-400-236", "CLM-400-237", "CLM-400-238",
  ...[uncertain, eulaLink, awaiting, nothingToRestore, otherAccount, needsSupport, notNow].map(({ id }) => id),
  "CLM-400-120", "CLM-400-121", "CLM-400-123", "CLM-400-351", "CLM-400-358", "CLM-400-359"];

/**
 * Each gated line only once Ben has approved its exact wording; otherwise null, so the screen shows nothing.
 * The UK information also waits for what the terms and the privacy notice say about Apple. The screen links to both, and
 * without those parts they would tell somebody buying from Apple that we take the payment, send the reminders and refund it.
 */
export function applePaywallGatedCopy(): ApplePaywallGatedCopy {
  const entries = Object.entries(APPLE_PAYWALL_GATED_COPY) as [keyof typeof APPLE_PAYWALL_GATED_COPY, { id: string; wording: string }][];
  const gated = Object.fromEntries(entries.map(([key, { id, wording }]) => [key, signedOff(id, wording) ? wording : null])) as ApplePaywallGatedCopy;
  return NEEDED_TO_BUY.every(claimSignedOff) ? gated : { ...gated, factsHeading: null };
}
