import { headers } from "next/headers";
import { isPreviewSite } from "./preview";
import { servedPath } from "./release";
import { brand } from "./brand";
import { salesOpen } from "./sales-open";
import { validEmail } from "./auth/policy";
import { getCurrentUser } from "./access";
import { accountPurchases } from "./billing/account";
import { hasSubscription } from "./billing/membership-account";
import { approved as groupApproved } from "./household/copy";
import { checkoutOpenNow } from "./checkout";
import { getDb } from "./db";
import { senderSettings } from "./notices/provider";
import { giftWordingReady } from "./notices/wording";
import { PRIVACY_VERIFICATION, VERIFIED_DATABASE, VERIFIED_EMAIL_SENDER, VERIFIED_HOST, verificationComplete, type NoticeScope } from "./privacy-verification";
import { syncLive as sharingLive, syncDisclosed } from "./sync/switch";

const detail = (value: string | undefined) => value?.trim() || "to be confirmed";
/** Companies House numbers with no letters are for England and Wales. Any other company must name its own place. */
const registrationPlace = (number: string | undefined) => /^\d{8}$/.test(number?.trim() ?? "") ? "England and Wales" : undefined;
function supportAddress(address?: string) {
  return validEmail(address) && !/@example\.com$/i.test(address) ? address : undefined;
}
export const legal = {
  name: detail(process.env.NEXT_PUBLIC_LEGAL_NAME),
  companyNumber: detail(process.env.NEXT_PUBLIC_COMPANY_NUMBER),
  registeredIn: detail(process.env.NEXT_PUBLIC_REGISTERED_IN?.trim() || registrationPlace(process.env.NEXT_PUBLIC_COMPANY_NUMBER)),
  registeredOffice: detail(process.env.NEXT_PUBLIC_REGISTERED_OFFICE),
  address: detail(process.env.NEXT_PUBLIC_LEGAL_ADDRESS),
  // The ICO registration must be in the selling company's name. The notice shows only the reference in lib/company.ts
  // (components/TrustNotes.tsx icoRegistration): a different value here hides it.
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
/** The same facts for the privacy notice and the terms, with a second way to reach us (outside check A16, J01-5). */
export function companyIntro(email: string | null): string {
  const same = legal.registeredOffice === legal.address;
  return `${brand.name} is run by ${legal.name}. We are registered at Companies House in ${legal.registeredIn}, company number ${legal.companyNumber}. `
    + (same ? `Our registered office and trading address are ${legal.address}.` : `Our registered office is ${legal.registeredOffice}. Our trading address is ${legal.address}.`)
    + (email ? ` Email ${email}, or write to us at our trading address.` : " Write to us at our trading address.")
    + (legal.vatLine ? ` ${legal.vatLine}` : "");
}
export const sellerDisclosure = companyDisclosure(legal.supportEmail);

/** What the membership is, as terms s2 sells it. A test checks it matches the terms. */
export const MEMBERSHIP_INCLUDES = "One membership for your household. It opens the member library: a first-phone plan made from your answers, with set-up steps for iPhone and Android that link to Apple's and Google's own instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a household planner; guides to common risks; and dated updates on what has changed. Updates to your plan are included while you are a member.";

/** The same membership as MEMBERSHIP_INCLUDES, told to a buyer who is giving it away. Change both together. */
const GIFT_INCLUDES = "The recipient gets one membership for their household. It opens the member library: a first-phone plan made from their answers, with set-up steps for iPhone and Android that link to Apple's and Google's own instructions; a printable pack with a checklist, a family agreement, conversation openers and a re-check date; guides to apps, games and devices; short parent courses and practice conversations with fictional replies; household tools and a household planner; guides to common risks; and dated updates on what has changed. Updates to their plan are included while their membership lasts.";
const GIFT_REQUIREMENTS = "The recipient needs an up-to-date web browser and an internet connection to use the library, and access to their email for sign-in codes.";
const GIFT_STORAGE = "The recipient’s first-phone answers disappear when they reload or close the tab unless they choose “Keep my answers on this device”. Saved answers, plans and progress stay in their browser on that device. Clearing browser data or signing out can remove them. We cannot recover them. They should print or download any plan they want to keep and store it somewhere private.";
const GIFT_SHARED = " The exception is the household plan, if they choose to share it with other adults in their household: it is locked on their device and shared through our servers, as our privacy notice explains.";

/** What a gift buyer's contract says beyond the gift rules, in the saved copy (lib/billing/gift.ts) and the email. */
export const giftContract = () => ({
  service: giftWordingReady()
    ? `${GIFT_INCLUDES} ${paymentMethod} ${supplyLimits} ${GIFT_REQUIREMENTS}\n\n${GIFT_STORAGE}${syncLive() ? GIFT_SHARED : ""}`
    : `What the recipient gets: ${MEMBERSHIP_INCLUDES} ${paymentMethod} ${supplyLimits} ${libraryRequirements}`,
  complaints: `Complaints: if something is wrong, email ${legal.supportEmail} and tell us what happened. We will look into it and reply. If our content is wrong or does not work properly, we will put it right, or give you some or all of your money back, as UK consumer law provides.`,
});
// The same supply conditions appear before payment and in the buyer's saved copy.
export const paymentMethod = "We accept card payments only, in pounds sterling.";
export const supplyLimits = "Online only, for one household. The buyer must be a parent or carer aged 18 or over.";
export const libraryRequirements = "You need an up-to-date web browser and an internet connection to use the library. You need access to your email for sign-in codes.";

/** Has any record of paying Apple, refunded ones too, which viaApple leaves out. */
async function paidApple(db: NonNullable<ReturnType<typeof getDb>>, adult: string) {
  const { appleStanding } = await import("./billing/apple/standing");
  return await appleStanding(db, adult) !== null;
}

/** A closed checkout doesn't end existing memberships or erase past purchases, including refunds. */
async function hasMembershipOrPurchase() {
  const user = await getCurrentUser();
  if (!user) return false;
  // Under r0m (members, no checkout) and in the quiet opening a Founding Families grant is not a purchase: it shows the free terms.
  if (user.hasPaidPurchase || user.viaApple || user.viaHousehold || (user.viaGift && await salesOpen())) return true;
  const db = getDb();
  if (!db) return false;
  try {
    // An unfinished checkout has neither a paid or refunded purchase nor a verified subscription.
    return (await accountPurchases(db, user)).some(purchase => purchase.paid_at || purchase.refunded)
      || await hasSubscription(db, user) || await paidApple(db, user.id);
  } catch {
    return false;
  }
}

/**
 * Whether this visitor may be buying through Apple, on a site where our own payments may be closed. The purchase screen links
 * to /terms, so they need the membership terms. Apple's reviewer counts while sales are closed (lib/apple-iap/review.ts).
 */
async function buyingFromApple() {
  const { appleSalesOpen, reviewPurchaseOn } = await import("./apple-iap/review");
  if (appleSalesOpen((await headers()).get("host"))) return true;
  if (!reviewPurchaseOn()) return false;
  const { isReviewPurchaser } = await import("./auth/reviewer");
  return isReviewPurchaser((await getCurrentUser())?.email);
}

/** The address people really write to: the one set on the Worker, or the one in the build. */
export const supportEmailNow = (): string | null => supportAddress(process.env.SUPPORT_EMAIL?.trim()) ?? supportAddress(legal.supportEmail) ?? null;

/** Follow the same release and launch lists as navigation. Preview has no sign-in or payments. */
export async function noticeDetails() {
  const accounts = !isPreviewSite() && !!servedPath("/account");
  const membershipProposed = accounts && !!servedPath("/checkout/system");
  // Loaded here because that file needs canSell from this one.
  const { paymentsHere } = await import("./billing/available");
  // stripeConfig checks the system price too. The local billing adapter and file outbox never open sales.
  const selling = membershipProposed && await salesOpen() && checkoutOpenNow() && !!(await paymentsHere());
  // This server-side override cannot open checkout.
  const email = supportEmailNow();
  return {
    identity: [legal.name, legal.address].filter(value => value !== "to be confirmed").join(", "),
    seller: companyReady() ? companyDisclosure(email) : null,
    email,
    accounts,
    membershipProposed,
    membership: selling || (accounts && (await hasMembershipOrPurchase() || await buyingFromApple())),
    course: !!servedPath("/course"),
  };
}

/**
 * The privacy notice's retention periods and transfer safeguards stay provisional, and the notice stays a draft,
 * until every provider check it needs is recorded in lib/privacy-verification.ts (a reviewed PR; there is no setting).
 * Without a scope, every check is needed. With `published`, one that has only become overdue still counts, for the pages.
 */
export function privacyChecked(scope?: NoticeScope, published = false): boolean {
  // The free site's notice names neither the database nor the email sender.
  const named = scope === "site" || (legal.dataProvider === VERIFIED_DATABASE && legal.emailSender === VERIFIED_EMAIL_SENDER);
  return named && legal.hostingProvider === VERIFIED_HOST && verificationComplete(PRIVACY_VERIFICATION, scope, published);
}

/**
 * What the notice says must also be how this site is set up: the inbox it names is the one that was checked, sign-in uses
 * the database project that was checked, our own emails go through the named sender, and automatic deletion
 * is on and the timer has run it lately (lib/billing/retention-run.ts).
 */
function setUpAsChecked(scope: NoticeScope | undefined, email: string | null, deletionRuns: boolean): boolean {
  const { supportInboxAddress, databaseProject } = PRIVACY_VERIFICATION;
  if (!email || email !== supportInboxAddress || brand.supportEmail !== email) return false;
  if (scope === "site") return true;
  let host = "";
  try { host = new URL(process.env.SUPABASE_URL ?? "").hostname; } catch { /* Not set. */ }
  return host === `${databaseProject}.supabase.co` && senderSettings()?.kind === "resend" && deletionRuns;
}

/** The notice and the terms leave Draft only together: company details, the ICO line, every provider check and a matching set-up.
 * The pages pass `published`, so a check that is only overdue never turns a notice in force back into a draft. */
export function noticesReady(scope: NoticeScope | undefined, email: string | null, icoShown: boolean, deletionRuns = false, published = false): boolean {
  // Accounts come with the household tools, so their part of the notice ("notice", lib/household/approval.mjs) must be approved too.
  // A missed run, or a database that can't answer, is reported to us (app/api/ops/notices) and never undoes a notice in force.
  const deletes = deletionRuns || (published && retentionRunning());
  return legalReady() && icoShown && privacyChecked(scope, published) && setUpAsChecked(scope, email, deletes) && (scope === "site" || groupApproved("notice"));
}

/**
 * For the launch check: the notice as this build and its settings would show it, with the address people really write to, and automatic deletion
 * switched on in the same settings (Astra roll-102 Q01 J01-1). That the timer then runs is looked at on the site itself.
 */
export const noticeReadyToOpen = (icoShown: boolean): boolean => noticesReady("payments", supportEmailNow(), icoShown, retentionRunning());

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
/** Automatic deletion is switched on: the timer's own secret is set AND RETENTION_ERASE=1 (set only once the daily timer is deployed). */
export function retentionRunning(secret: string | undefined = process.env.RETENTION_TIMER_SECRET,
  erase: string | undefined = process.env.RETENTION_ERASE): boolean {
  return (secret ?? "").length >= 32 && erase === "1";
}
/** Sharing is actually on (not paused): for wording that only holds while it runs. */
export function sharingOn(): boolean { return sharingLive(); }
