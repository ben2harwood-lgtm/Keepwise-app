import { brand } from "./brand";
import { isPreviewSite } from "./preview";
import { servedPath } from "./release";
import { validEmail } from "./auth/policy";
import { getCurrentUser } from "./access";
import { accountPurchases } from "./billing/account";
import { stripeConfig } from "./billing/fulfilment";
import { checkoutOpenNow, liveCheckoutAllowed } from "./checkout";
import { getDb } from "./db";
import { senderSettings } from "./notices/provider";
import { PRIVACY_VERIFICATION, VERIFIED_HOST, verificationComplete } from "./privacy-verification";
import { syncLive as sharingLive, syncDisclosed } from "./sync/switch";

const detail = (value: string | undefined) => value?.trim() || "to be confirmed";
function supportAddress(value?: string) {
  const address = value?.trim();
  return validEmail(address) && !/@example\.com$/i.test(address) ? address : undefined;
}
export const legal = {
  name: detail(process.env.NEXT_PUBLIC_LEGAL_NAME),
  address: detail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  icoNumber: detail(process.env.NEXT_PUBLIC_ICO_NUMBER),
  vatLine: process.env.NEXT_PUBLIC_VAT_LINE?.trim() || "",
  supportEmail: detail(supportAddress(brand.supportEmail)),
  // Ben chose Cloudflare (wrangler.jsonc); the setting stays as an override.
  hostingProvider: process.env.NEXT_PUBLIC_HOSTING_PROVIDER?.trim() || VERIFIED_HOST,
  dataProvider: process.env.NEXT_PUBLIC_DATA_PROVIDER?.trim() || "our database and sign-in provider",
  emailSender: process.env.NEXT_PUBLIC_EMAIL_SENDER?.trim() || "our email sender",
};

/** A closed checkout doesn't end existing memberships or erase past purchases, including refunds. */
async function hasMembershipOrPurchase() {
  const user = await getCurrentUser();
  if (!user) return false;
  if (user.hasPaidPurchase || user.viaHousehold) return true;
  const db = getDb();
  if (!db) return false;
  try {
    return (await accountPurchases(db, user)).some(purchase => purchase.paid_at || purchase.refunded);
  } catch {
    return false;
  }
}

/** Follow the same release and launch lists as navigation. Preview has no sign-in or payments. */
export async function noticeDetails() {
  const accounts = !isPreviewSite() && !!servedPath("/account");
  const membershipProposed = accounts && !!servedPath("/checkout/system");
  // stripeConfig checks the system price too. The local billing adapter and file outbox never open sales.
  const billing = membershipProposed && canSell() ? stripeConfig() : null;
  const salesOpen = !!billing && liveCheckoutAllowed(billing.mode) && checkoutOpenNow() && senderSettings()?.kind === "resend";
  return {
    identity: [legal.name, legal.address].filter(value => value !== "to be confirmed").join(", "),
    // This server-side override cannot open checkout.
    email: supportAddress(process.env.SUPPORT_EMAIL) ?? supportAddress(legal.supportEmail) ?? null,
    accounts,
    membershipProposed,
    membership: salesOpen || (accounts && await hasMembershipOrPurchase()),
    course: !!servedPath("/course"),
  };
}

/**
 * The privacy notice's retention periods and transfer safeguards stay provisional, and the notice stays a draft,
 * until every provider check is recorded in lib/privacy-verification.ts (a reviewed PR; there is no setting).
 */
export function privacyChecked(): boolean {
  return legal.hostingProvider === VERIFIED_HOST && verificationComplete(PRIVACY_VERIFICATION);
}

/** The privacy notice leaves Draft only with seller details, the ICO registration and every provider check recorded. */
export function privacyNoticeReady(): boolean {
  return legalReady() && legal.icoNumber !== "to be confirmed" && privacyChecked();
}

export function legalReady(): boolean {
  return [legal.name, legal.address, legal.supportEmail].every(value => value !== "to be confirmed");
}

// Seller readiness only; provider configuration and launch approval remain separate gates.
export function canSell(): boolean {
  return legalReady();
}

/** Household sharing is described on the legal pages while it is live or paused (lib/sync/switch.ts). */
export function syncLive(): boolean { return syncDisclosed(); }
/** Automatic deletion is switched on: the job secret is set AND RETENTION_ERASE=1 (set only with the monthly erase schedule). */
export function retentionRunning(secret: string | undefined = process.env.RETENTION_JOB_SECRET,
  erase: string | undefined = process.env.RETENTION_ERASE): boolean {
  return (secret ?? "").length >= 32 && erase === "1";
}
/** Sharing is actually on (not paused): for wording that only holds while it runs. */
export function sharingOn(): boolean { return sharingLive(); }
