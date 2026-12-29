// Also imported by the Node launch gate and mobile build.
export const supportedRelease = value => ["r0", "r0m", "r1"].includes(value);

/** Live buying stays shut until Ben's paid release decision (docs/launch/GO-LIVE-CHECKLIST-DRAFT.md). */
export const SUBSCRIPTION_BILLING_READY = false;

/** The iPhone app sells nothing outside the preview until Ben says yes to it (docs/launch/APPLE-SUBSCRIPTIONS.md). */
export const APPLE_SALES_READY = false;

/**
 * Gift buying stays shut until Ben opens it separately, even once memberships are on sale. This is the only switch for it.
 * It closes buying alone: anyone who already holds a gift can still redeem it, cancel it, get its code or keep its record.
 */
export const GIFT_SALES_READY = false;

/** Unsupported deployments must not expose account or sales paths. */
export function isFreeSiteOnly(release = process.env.KEEPWISE_RELEASE) {
  const value = release?.trim().toLowerCase();
  return !!value && value !== "r1" && value !== "r0m";
}

/**
 * "Members, no checkout" (r0m): the free site plus sign-in, account, library and Founding Families, with every
 * way to buy closed. Used while invited families test before sales open.
 */
export function isMembersNoCheckout(release = process.env.KEEPWISE_RELEASE) {
  return release?.trim().toLowerCase() === "r0m";
}

/**
 * Routes that can start a purchase. All are closed in r0 and r0m. Founding Families takes no payment. Cancelling, refunds
 * and Stripe's own messages stay open in r0m, so a member who has already paid can still leave if buying is closed again.
 * The gift page and its POST stay open too, for the code, the record and the refund of a gift already bought. The POST
 * refuses to sell one there (giftSalesAvailable in lib/billing/available.ts).
 */
const SALES_PATH = /^\/(pricing|checkout|api\/billing)(\/|$)/;
export function isSalesPath(pathname) {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === "/api/billing/founding" || path === "/api/billing/webhook" || path === "/api/billing/gift") return false;
  // Apple's own messages, and a payment somebody has already made in the iPhone app. Starting one is closed like the rest.
  if (path === "/api/billing/apple/notifications" || path === "/api/billing/apple/transaction") return false;
  return SALES_PATH.test(path);
}

/** A rollback can retain the public support route without exposing auth or mutation. */
export function deletionRollback() {
  return isFreeSiteOnly() && process.env.KEEPWISE_DELETION_ROLLBACK === "1";
}

/** @param {string} pathname @param {string | undefined} launchAll */
export function accountPathAllowed(pathname, launchAll) {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/account/delete" && deletionRollback()) return true;
  if (!/^\/(sign-in|auth|library\/household|api\/account\/household|account\/delete)(\/|$)/.test(path)) return true;
  return !isFreeSiteOnly() && (!!process.env.KEEPWISE_RELEASE?.trim() || launchAll === "1");
}
