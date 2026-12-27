import { isPreviewSite } from "./preview";
import { servedPath } from "./release";
import { salesOpen } from "./sales-open";
import { validEmail } from "./auth/policy";
import { getCurrentUser } from "./access";
import { accountPurchases } from "./billing/account";
import { hasSubscription } from "./billing/membership-account";
import { checkoutOpenNow } from "./checkout";
import { getDb } from "./db";
import { PRIVACY_VERIFICATION, VERIFIED_HOST, verificationComplete } from "./privacy-verification";
import { syncLive as sharingLive, syncDisclosed } from "./sync/switch";

const detail = (value: string | undefined) => value?.trim() || "to be confirmed";
/** Companies House numbers with no letters are for England and Wales. Any other company must name its own place. */
const registrationPlace = (number: string | undefined) => /^\d{6,8}$/.test(number?.trim() ?? "") ? "England and Wales" : undefined;
function supportAddress(address?: string) {
  return validEmail(address) && !/@example\.com$/i.test(address) ? address : undefined;
}
export const legal = {
  name: detail(process.env.NEXT_PUBLIC_LEGAL_NAME),
  companyNumber: detail(process.env.NEXT_PUBLIC_COMPANY_NUMBER),
  registeredIn: detail(process.env.NEXT_PUBLIC_REGISTERED_IN?.trim() || registrationPlace(process.env.NEXT_PUBLIC_COMPANY_NUMBER)),
  registeredOffice: detail(process.env.NEXT_PUBLIC_REGISTERED_OFFICE),
  address: detail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  // The ICO registration must be in the selling company's name.
  icoNumber: detail(process.env.NEXT_PUBLIC_ICO_NUMBER),
  vatLine: /to be confirmed|\btbc\b/i.test(process.env.NEXT_PUBLIC_VAT_LINE ?? "") ? "" : process.env.NEXT_PUBLIC_VAT_LINE?.trim() || "",
  supportEmail: detail(supportAddress(process.env.NEXT_PUBLIC_SUPPORT_EMAIL)),
  // Ben chose Cloudflare (wrangler.jsonc); the setting stays as an override.
  hostingProvider: process.env.NEXT_PUBLIC_HOSTING_PROVIDER?.trim() || VERIFIED_HOST,
  dataProvider: process.env.NEXT_PUBLIC_DATA_PROVIDER?.trim() || "our database and sign-in provider",
  emailSender: process.env.NEXT_PUBLIC_EMAIL_SENDER?.trim() || "our email sender",
};

/** Plain text shared by the website, printable receipts and both email formats. */
function companyDisclosure(email: string | null) {
  return `${legal.name}, registered in ${legal.registeredIn} under company number ${legal.companyNumber}. `
    + `Registered office: ${legal.registeredOffice}. Trading address: ${legal.address}.`
    + (email ? ` Email: ${email}.` : "")
    + (legal.vatLine ? ` ${legal.vatLine}` : "");
}
export const sellerDisclosure = companyDisclosure(legal.supportEmail);

/** What the membership is, as terms s2 sells it. A test checks it matches the terms. */
export const MEMBERSHIP_INCLUDES = "One membership for your household. It opens the member library: a first-phone plan made from your answers, with set-up steps for iPhone and Android that link to Apple's and Google's own instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a household planner; guides to common risks; and dated updates on what has changed. Updates to your plan are included while you are a member.";

/** What a gift buyer's contract says beyond the gift rules, in the saved copy (lib/billing/gift.ts) and the email. */
export const giftContract = () => ({
  service: `What the recipient gets: ${MEMBERSHIP_INCLUDES} ${paymentMethod} ${supplyLimits} ${libraryRequirements}`,
  complaints: `Complaints: if something is wrong, email ${legal.supportEmail} and tell us what happened. We will look into it and reply. If our content is wrong or does not work properly, we will put it right, or give you some or all of your money back, as UK consumer law provides.`,
});
// The same supply conditions appear before payment and in the buyer's saved copy.
export const paymentMethod = "We accept card payments only, in pounds sterling.";
export const supplyLimits = "Online only, for one household. The buyer must be a parent or carer aged 18 or over.";
export const libraryRequirements = "You need an up-to-date web browser and an internet connection to use the library. You need access to your email for sign-in codes.";

/** A closed checkout doesn't end existing memberships or erase past purchases, including refunds. */
async function hasMembershipOrPurchase() {
  const user = await getCurrentUser();
  if (!user) return false;
  // Under r0m (members, no checkout) and in the quiet opening a Founding Families grant is not a purchase: it shows the free terms.
  if (user.hasPaidPurchase || user.viaHousehold || (user.viaGift && await salesOpen())) return true;
  const db = getDb();
  if (!db) return false;
  try {
    // An unfinished checkout has neither a paid or refunded purchase nor a verified subscription.
    return (await accountPurchases(db, user)).some(purchase => purchase.paid_at || purchase.refunded)
      || await hasSubscription(db, user);
  } catch {
    return false;
  }
}

/** Follow the same release and launch lists as navigation. Preview has no sign-in or payments. */
export async function noticeDetails() {
  const accounts = !isPreviewSite() && !!servedPath("/account");
  const membershipProposed = accounts && !!servedPath("/checkout/system");
  // Loaded here because that file needs canSell from this one.
  const { paymentsHere } = await import("./billing/available");
  // stripeConfig checks the system price too. The local billing adapter and file outbox never open sales.
  const selling = membershipProposed && await salesOpen() && checkoutOpenNow() && !!(await paymentsHere());
  // This server-side override cannot open checkout.
  const email = supportAddress(process.env.SUPPORT_EMAIL?.trim()) ?? supportAddress(legal.supportEmail) ?? null;
  return {
    identity: [legal.name, legal.address].filter(value => value !== "to be confirmed").join(", "),
    seller: companyReady() ? companyDisclosure(email) : null,
    email,
    accounts,
    membershipProposed,
    membership: selling || (accounts && await hasMembershipOrPurchase()),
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

function companyReady(): boolean {
  return [legal.name, legal.companyNumber, legal.registeredIn, legal.registeredOffice, legal.address]
    .every(value => value !== "to be confirmed");
}

export function legalReady(): boolean {
  return companyReady() && legal.supportEmail !== "to be confirmed";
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
