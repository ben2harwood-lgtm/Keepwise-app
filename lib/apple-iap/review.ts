import { APPLE_SALES_READY, isFreeSiteOnly, isMembersNoCheckout } from "../account-release.mjs";
import { holdingOn } from "../holding";
import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";
import { isOfferedPlan } from "../pricing";
import { APPLE_PRODUCTS, APPLE_START_PATH, appleIapEnabled, isAppleAppRequest } from "./config";

/** Whether anybody at all may start buying in the iPhone app here and now: switched on, and nothing holds sales closed. */
export const appleSalesOpen = (host: string | null | undefined) => appleIapEnabled() && (isPreviewSite() || !isMembersNoCheckout()) && !holdingOn(host);

/**
 * What may be bought in the iPhone app: only plans the website offers too (lib/pricing.ts). Family Plus is not on sale, so it
 * isn't here even if it exists in App Store Connect. A purchase of it that Apple reports anyway is still recorded.
 */
export const appleProductsOnSale = (): string[] => APPLE_PRODUCTS.filter(({ plan }) => isOfferedPlan(plan)).map(({ productId }) => productId);

/**
 * Apple tests a purchase before it lets the app into the App Store, while everything is still closed. With this setting on, one
 * account can start one: the reviewer's (lib/auth/reviewer.ts), and only in Apple's test shop, where nothing is charged. Everyone
 * else gets the answer they get now. Off unless set, and setting it needs Ben's yes. It opens a door for middleware.ts; who may
 * come in is decided behind it, by the start route and the purchase screen.
 */
export const reviewPurchaseOn = () => process.env.KEEPWISE_REVIEW_PURCHASE === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1" && !isFreeSiteOnly();

/**
 * Roll-85 Q02 J01-1: whether the iPhone app hands unfinished Apple payments to the server and offers Restore. Separate from
 * selling: closing sales (APPLE_SALES_READY, the members-no-checkout switch, the holding page) never stops it, because
 * somebody may already have paid. It is on only where a payment could ever have been taken: while selling in the app is
 * switched on (appleIapEnabled, which needs Ben's code switch APPLE_SALES_READY outside the preview), while the reviewer's
 * test is on, or, once that code switch is on, while the server has Apple's keys (APPLE_IAP_ENVIRONMENT set), so turning
 * the in-app switch off to close sales leaves it on. Never in study, LAUNCH_ALL or free-site-only builds.
 */
export const appleRecoveryOn = () => !isStudyBuild() && process.env.LAUNCH_ALL !== "1" && !isFreeSiteOnly() &&
  (appleIapEnabled() || reviewPurchaseOn() ||
    (APPLE_SALES_READY && /^(Production|Sandbox)$/.test(process.env.APPLE_IAP_ENVIRONMENT?.trim() ?? "")));

/** While sales are closed, that one request, spelled exactly, from the iPhone app. */
export const isReviewStart = (request: { nextUrl: { pathname: string }; method: string; headers: Headers }) => reviewPurchaseOn() &&
  request.nextUrl.pathname === APPLE_START_PATH && isAppleAppRequest(request.nextUrl.pathname, request.method, request.headers.get("user-agent")) &&
  !appleSalesOpen(request.headers.get("host"));
