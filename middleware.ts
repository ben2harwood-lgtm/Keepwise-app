import { NextResponse, type NextRequest } from "next/server";
import { academyOpens } from "./lib/academy/open.mjs";
import { askEnabled } from "./lib/ask/flag";
import { appCardsEnabled } from "./lib/appcards/flag";
import { circleEnabled } from "./lib/circle/entitlement";
import { isStudyBuild, shouldServe } from "./lib/launch";
import { membershipAccessDays } from "./lib/membership";
import { accountPathAllowed, deletionRollback, isFreeSiteOnly, isFreeSitePath, isMembersNoCheckout, isSalesPath } from "./lib/release";
import { PREVIEW_ROBOTS_HEADER, PREVIEW_ROBOTS_TXT, isPreviewSite } from "./lib/preview";
import { HOLDING_HEADERS, HOLDING_ROBOTS, helpHtml, holdingAnswer, holdingHtml, holdingOn, LIVE_HOST, openWhileHolding, siteHost, uncheckedLive } from "./lib/holding";
import { isStoreApp, isStoreAppBlockedPath } from "./lib/store-app";
import { syncPaused } from "./lib/sync/switch";
import { allowHeader, clientIp, isLimitedPath, methodSupported, overLimit } from "./lib/edge-guard";
import { workerPath } from "./lib/pwa/config";
import { renamedGuide } from "./lib/guide-renames";
import { KEPT_COOKIE, keptSignIn, needsRenewal, RENEW_COOKIE, renewCookieValue, renewSession, SESSION_COOKIE, overHere, signInHere, signIns } from "./lib/auth/renewal";
import { APPLE_PAYWALL_PATH, isAppleAppRequest, isIosStoreApp } from "./lib/apple-iap/config";
import { appleRecoveryOn, appleSalesOpen, isReviewStart, reviewPurchaseOn } from "./lib/apple-iap/review";

/** Switches off every page that is not on the launch list (lib/launch.ts). LAUNCH_ALL=1 turns them all back on.
 * The renewal checkout is served only while MEMBERSHIP_ACCESS_DAYS is set (KW-A8D). */
export function serve(request: NextRequest) {
  // TRACE and other unsupported methods get a plain 405, not a 500 from the router.
  if (!methodSupported(request.method)) {
    return new NextResponse("Method not allowed", {
      status: 405, headers: { Allow: allowHeader(request.nextUrl.pathname), "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  // One address for the site: sign-in refuses posts from www, and its cookies belong to keepwise.uk alone.
  if (siteHost(request.headers.get("host")) === `www.${LIVE_HOST}`) {
    return new NextResponse(null, { status: 308, headers: {
      Location: `https://${LIVE_HOST}${request.nextUrl.pathname.replace(/^\/+/, "/")}${request.nextUrl.search}` } });
  }
  // Renamed guides (lib/guide-renames.ts): a temporary redirect that nothing caches.
  const renamed = renamedGuide(request.nextUrl.pathname);
  if (renamed) {
    const to = new URL(renamed, request.url);
    to.search = request.nextUrl.search;
    return new NextResponse(null, { status: 307, headers: {
      Location: to.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  // Per-IP limit on /api and /auth (lib/edge-guard.ts). Webhooks and health checks are exempt.
  if (isLimitedPath(request.nextUrl.pathname) && overLimit(clientIp(request.headers))) {
    return new NextResponse("Too many requests. Please wait a minute and try again.", {
      status: 429, headers: { "Retry-After": "60", "content-type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  // Keep the retirement script reachable on rollback, including in R0.
  if (request.nextUrl.pathname === workerPath) return NextResponse.next();
  // Block purchases before any release or preview exceptions, including client-side navigations.
  const storeAppPath = isStoreAppBlockedPath(request.nextUrl.pathname) &&
    !isAppleAppRequest(request.nextUrl.pathname, request.method, request.headers.get("user-agent"));
  const storeApp = isStoreApp(request.headers.get("user-agent"));
  const learn = request.nextUrl.pathname.replace(/\/+$/, "") === "/app/learn";
  // A7-1: the iPhone purchase screen exists only in the iPhone app with appleIapEnabled() (lib/apple-iap/config.ts).
  const applePaywall = request.nextUrl.pathname.replace(/\/+$/, "") === APPLE_PAYWALL_PATH;
  // The quiet opening (lib/holding.ts). A sign-in cookie or the app's name is enough to be shown the real site.
  const holding = holdingAnswer(request.nextUrl.pathname,
    storeApp || signInHere(request.cookies) !== null, request.headers.get("host"));
  let response: NextResponse;
  const urgentOnly = uncheckedLive(request.headers.get("host"));
  if (holding === "page") response = holdingPage(holdingHtml(urgentOnly));
  else if (holding === "help") response = holdingPage(helpHtml(urgentOnly));
  else if ((holding === "closed" && !isReviewStart(request)) || (storeAppPath && storeApp)) response = notFound();
  else if (applePaywall) response = !isIosStoreApp(request.headers.get("user-agent")) ? notFound()
    // Its own switches decide, not the launch list, because no website visitor can open it. While sales are closed the page
    // itself turns away everyone but Apple's reviewer.
    : isPreviewSite() ? (appleSalesOpen(request.headers.get("host")) ? releaseResponse(request) : notFound())
      : appleSalesOpen(request.headers.get("host")) || reviewPurchaseOn() || appleRecoveryOn() ? NextResponse.next() : notFound();
  else if (learn && !isPreviewSite()) response = storeApp ? NextResponse.next() : notFound();
  else response = releaseResponse(request);
  // Keep both variants of buying routes and all store app refusals out of shared caches.
  if (learn || applePaywall || isStoreAppBlockedPath(request.nextUrl.pathname) || (storeApp && response.status === 404)) {
    response.headers.append("Vary", "User-Agent");
    response.headers.set("Cache-Control", "no-store");
  }
  if (holdingOn(request.headers.get("host"))) {
    response.headers.set("X-Robots-Tag", HOLDING_ROBOTS);
    // A hidden page shown to the app or a member must never be kept and handed to a stranger. Some caches ignore Vary.
    if (!openWhileHolding(request.nextUrl.pathname)) response.headers.set("Cache-Control", "no-store");
    // This replaces Next's own Vary on Cloudflare, so it repeats those names.
    response.headers.append("Vary", "User-Agent, Cookie, rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch");
  }
  return response;
}

/**
 * Only answers made for one adult may carry new sign-in cookies. Public pages are built once and may be cached for
 * everyone, so /start and /course renew only when their browser check posts back. The /auth routes set and clear these
 * cookies themselves, so a renewal here could undo a sign-out.
 */
const mayRenew = (path: string, method: string) =>
  /^\/(account|library|plan|gift|founding|checkout|app\/membership|sign-in|ask|circle|api\/(account|billing|notices|sync))(\/|$)/.test(path) ||
  (method === "POST" && /^\/(start|course)(\/|$)/.test(path));

/**
 * Serves the page, first renewing an ended hour for an adult who ticked "Keep me signed in" (lib/auth/renewal.ts).
 * This is the only place a sign-in is renewed. The page sees the new session in the same request. Cookies that a late
 * renewal put back after a sign-out, or of a sign-in that another has replaced, are removed instead.
 */
export async function middleware(request: NextRequest) {
  const served = serve(request);
  const here = signInHere(request.cookies);
  const kept = keptSignIn(here);
  const due = kept !== null && needsRenewal(here!.session, kept.token);
  // Each sign-in's cookies have names of their own, so nothing here can touch another one.
  const over = signIns(request.cookies).filter(signIn => overHere(request.cookies, signIn));
  if (!(due || over.length) || served.headers.get("x-middleware-next") !== "1" || !mayRenew(request.nextUrl.pathname, request.method) ||
    isReviewStart(request)) return served; // Its closed answer says nothing about a sign-in.
  const renewal = due ? await renewSession(kept.token) : null;
  if (renewal?.status === "unavailable") return served;
  const renewed = renewal?.status === "renewed" ? { ...renewal, renew: renewCookieValue(kept!.mark, renewal.renew) } : null;
  if (renewed) {
    request.cookies.set(`${SESSION_COOKIE}-${here!.id}`, renewed.session);
    request.cookies.set(`${RENEW_COOKIE}-${here!.id}`, renewed.renew);
  } else if (renewal) over.push(here!);
  for (const { id } of over) {
    request.cookies.delete(`${SESSION_COOKIE}-${id}`);
    request.cookies.delete(`${RENEW_COOKIE}-${id}`);
    request.cookies.delete(`${KEPT_COOKIE}-${id}`);
  }
  const response = NextResponse.next({ request: { headers: request.headers } });
  served.headers.forEach((value, name) => { if (!name.startsWith("x-middleware-")) response.headers.set(name, value); });
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  const options = (maxAge: number) => ({ httpOnly: true, sameSite: "lax" as const, path: "/", maxAge,
    secure: process.env.NODE_ENV === "production" || request.nextUrl.protocol === "https:" });
  if (renewed) {
    response.cookies.set(`${SESSION_COOKIE}-${here!.id}`, renewed.session, options(renewed.sessionSeconds));
    response.cookies.set(`${RENEW_COOKIE}-${here!.id}`, renewed.renew, options(renewed.keepSeconds));
  }
  for (const { id } of over) {
    response.cookies.set(`${SESSION_COOKIE}-${id}`, "", options(0));
    response.cookies.set(`${RENEW_COOKIE}-${id}`, "", options(0));
    response.cookies.set(`${KEPT_COOKIE}-${id}`, "", options(0));
  }
  return response;
}

/** KW-ADVLIB: the longer sessions. Same rule as advancedLibraryEnabled (lib/academy/advanced.ts), address by address: open
 * once it is listed in lib/academy/open.mjs, or as a draft on a development or test server. Kept here so the page's
 * notFound() cannot be turned into a 200 by the streamed /library template. LAUNCH_ALL does not open it. */
function advancedLibraryDark(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  if (path !== "/library/advanced" && !path.startsWith("/library/advanced/")) return false;
  if (academyOpens(path)) return false;
  const env = process.env;
  return !(env.ADVANCED_LIBRARY_PREVIEW === "1" && (env.NODE_ENV === "development" || env.NODE_ENV === "test") &&
    !isFreeSiteOnly(env.KEEPWISE_RELEASE) && !isPreviewSite(env.KEEPWISE_PREVIEW));
}

function releaseResponse(request: NextRequest) {
  if (advancedLibraryDark(request.nextUrl.pathname)) return notFound();
  // The streamed /library template turns the page's notFound() into a 200, so answer the dark app cards here too.
  const appCardsPath = request.nextUrl.pathname === "/library/app-cards" || request.nextUrl.pathname.startsWith("/library/app-cards/");
  if (appCardsPath && !appCardsEnabled()) return notFound();
  // Wider preview can show the unavailable page. Circle itself still requires a named local tester.
  if (request.nextUrl.pathname === "/circle") {
    return circleEnabled() || process.env.LAUNCH_ALL === "1" ? NextResponse.next() : notFound();
  }
  // Ask KeepWise (KW-ASK1) follows the same pattern: dark unless ASK_KEEPWISE=1 and a named local tester.
  if (request.nextUrl.pathname === "/ask") {
    return askEnabled() || process.env.LAUNCH_ALL === "1" ? NextResponse.next() : notFound();
  }
  // Preview build (lib/preview.ts): everything is served, nothing is indexed.
  if (isPreviewSite()) {
    if (request.nextUrl.pathname === "/robots.txt") {
      return new NextResponse(PREVIEW_ROBOTS_TXT, { headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": PREVIEW_ROBOTS_HEADER } });
    }
    const response = NextResponse.next();
    response.headers.set("x-robots-tag", PREVIEW_ROBOTS_HEADER);
    return response;
  }
  // R0 (lib/release.ts): only the free pages, whatever else is set.
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  if (!accountPathAllowed(path, process.env.LAUNCH_ALL)) return notFound();
  if (isFreeSiteOnly() && !isFreeSitePath(path) &&
      !(path === "/account/delete" && deletionRollback() && ["GET", "HEAD"].includes(request.method))) return notFound();
  // Members, no checkout (r0m): every route that can start a purchase is closed.
  if (isMembersNoCheckout() && isSalesPath(path) && !isReviewStart(request)) return notFound(); // The one exception, off unless set (lib/apple-iap/review.ts).
  const study = isStudyBuild();
  if (shouldServe(request.nextUrl.pathname, process.env.LAUNCH_ALL, membershipAccessDays() !== null, study)) {
    const response = NextResponse.next();
    // The study build is for invited families only: never indexed.
    if (study) response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }
  // Household sharing paused (lib/sync/switch.ts): the route stays reachable so people can still leave; it refuses anything else.
  if (request.nextUrl.pathname === "/api/sync" && syncPaused()) return NextResponse.next();
  return notFound();
}

function holdingPage(html: string) {
  return new NextResponse(html, { headers: {
    "content-type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...HOLDING_HEADERS } });
}

function notFound() {
  return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const config = {
  // Next's own paths and the favicon are never touched.
  matcher: ["/((?!_next/|favicon\\.ico).*)"],
};
