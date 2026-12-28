import { isFreeSiteOnly } from "../account-release.mjs";
import { isStudyBuild } from "../launch";
import { APPLE_START_PATH, isAppleAppRequest } from "./config";

/**
 * Apple tests a purchase before it lets the app into the App Store, while everything is still closed. With this setting on, one
 * account can start one: the reviewer's (lib/auth/reviewer.ts), and only in Apple's test shop, where nothing is charged. Everyone
 * else gets the answer they get now. Off unless set, and setting it needs Ben's yes. It opens a door for middleware.ts; who may
 * come in is decided behind it, by the start route and the purchase screen.
 */
export const reviewPurchaseOn = () => process.env.KEEPWISE_REVIEW_PURCHASE === "1" && !isStudyBuild() && process.env.LAUNCH_ALL !== "1" && !isFreeSiteOnly();

/** That one request, spelled exactly, from the iPhone app. */
export const isReviewStart = (pathname: string, method: string, userAgent: string | null | undefined) =>
  reviewPurchaseOn() && pathname === APPLE_START_PATH && isAppleAppRequest(pathname, method, userAgent);
