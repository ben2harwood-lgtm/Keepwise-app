import { isFreeSiteOnly, isMembersNoCheckout } from "../account-release.mjs";
import { holdingOn } from "../holding";
import { isStudyBuild } from "../launch";
import { isPreviewSite } from "../preview";
import { APPLE_START_PATH, appleIapEnabled, isAppleAppRequest } from "./config";

/** Whether anybody at all may start buying in the iPhone app here and now: switched on, and nothing holds sales closed. */
export const appleSalesOpen = (host: string | null | undefined) => appleIapEnabled() && (isPreviewSite() || !isMembersNoCheckout()) && !holdingOn(host);

/**
 * Apple tests a purchase before it lets the app into the App Store, while everything is still closed. With this setting on, one
 * account can start one: the reviewer's (lib/auth/reviewer.ts), and only in Apple's test shop, where nothing is charged. Everyone
 * else gets the answer they get now. Off unless set, and setting it needs Ben's yes. It opens a door for middleware.ts; who may
 * come in is decided behind it, by the start route and the purchase screen.
 */
export const reviewPurchaseOn = () => process.env.KEEPWISE_REVIEW_PURCHASE === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1" && !isFreeSiteOnly();

/** While sales are closed, that one request, spelled exactly, from the iPhone app. */
export const isReviewStart = (request: { nextUrl: { pathname: string }; method: string; headers: Headers }) => reviewPurchaseOn() &&
  request.nextUrl.pathname === APPLE_START_PATH && isAppleAppRequest(request.nextUrl.pathname, request.method, request.headers.get("user-agent")) &&
  !appleSalesOpen(request.headers.get("host"));
