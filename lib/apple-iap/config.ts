import { APPLE_SALES_READY, isFreeSiteOnly } from "../account-release.mjs";
import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";

/**
 * A7-1: Apple in-app subscriptions on iPhone (Tier 2, payments). Off by default. Separate from every other flag,
 * and off in study and LAUNCH_ALL builds, so nothing switches it on by accident. With it off, the iPhone purchase
 * screen is never served and the web side makes no StoreKit call. It also stays off in R0 (free site only).
 */
export function appleIapEnabled() {
  return process.env.KEEPWISE_APPLE_IAP === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1" && !isFreeSiteOnly() &&
    // Outside the preview it also needs the switch in the code, which changes only with Ben's yes to selling in the app.
    (APPLE_SALES_READY || isPreviewSite());
}

/**
 * TODO-BEN: placeholder App Store product ids, not real products. They mirror lib/pricing.ts (one subscription
 * group, no intro offers). Replace with the ids made in App Store Connect once the Paid Applications Agreement
 * is signed. Prices are never set here: the screen shows StoreKit's displayPrice only.
 */
export const APPLE_PRODUCTS = [
  { plan: "family-month", productId: "uk.keepwise.family.monthly" },
  { plan: "family-year", productId: "uk.keepwise.family.yearly" },
  { plan: "plus-year", productId: "uk.keepwise.familyplus.yearly" },
] as const;

export const APPLE_PRODUCT_IDS: readonly string[] = APPLE_PRODUCTS.map(({ productId }) => productId);

/** The iPhone app's user agent ends "KeepWiseApp/1 (ios)" (mobile/capacitor.config.json). Android never matches. */
export function isIosStoreApp(userAgent: string | null | undefined): boolean {
  return typeof userAgent === "string" && /KeepWiseApp\/\d+ \(ios\)/.test(userAgent);
}

/** appAccountToken is the signed-in KeepWise account id, which is a UUID. Anything else buys nothing. */
export function accountToken(id: string | null | undefined): string | null {
  return typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ? id.toLowerCase() : null;
}

/** The iPhone purchase screen (app only), and the two requests it makes: may I buy, and here is what Apple signed. */
export const APPLE_PAYWALL_PATH = "/app/membership";
export const APPLE_START_PATH = "/api/billing/apple/start";
export const APPLE_TRANSACTION_PATH = "/api/billing/apple/transaction";

/**
 * Those two requests, and only as a POST from the iPhone app. lib/store-app.ts blocks everything else under /api/billing in
 * the apps. They take no payment and show no price: Apple does both.
 */
export function isAppleAppRequest(pathname: string, method: string, userAgent: string | null | undefined): boolean {
  return method === "POST" && isIosStoreApp(userAgent) && (pathname === APPLE_START_PATH || pathname === APPLE_TRANSACTION_PATH);
}
