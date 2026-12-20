import { NextResponse, type NextRequest } from "next/server";
import { circleEnabled } from "./lib/circle/entitlement";
import { advancedLibraryEnabled } from "./lib/academy/advanced-switch";
import { isStudyBuild, shouldServe } from "./lib/launch";
import { membershipAccessDays } from "./lib/membership";
import { accountPathAllowed, deletionRollback, isFreeSiteOnly, isFreeSitePath } from "./lib/release";
import { PREVIEW_ROBOTS_HEADER, PREVIEW_ROBOTS_TXT, isPreviewSite } from "./lib/preview";
import { isStoreApp, isStoreAppBlockedPath } from "./lib/store-app";
import { syncPaused } from "./lib/sync/switch";
import { workerPath } from "./lib/pwa/config";

/** Switches off every page that is not on the launch list (lib/launch.ts). LAUNCH_ALL=1 turns them all back on.
 * The renewal checkout is served only while MEMBERSHIP_ACCESS_DAYS is set (KW-A8D). */
export function middleware(request: NextRequest) {
  // Keep the retirement script reachable on rollback, including in R0.
  if (request.nextUrl.pathname === workerPath) return NextResponse.next();
  // Block purchases before any release or preview exceptions, including client-side navigations.
  const storeAppPath = isStoreAppBlockedPath(request.nextUrl.pathname);
  const storeApp = isStoreApp(request.headers.get("user-agent"));
  const response = storeAppPath && storeApp ? notFound() : releaseResponse(request);
  // Keep both variants of buying routes and all store app refusals out of shared caches.
  if (storeAppPath || (storeApp && response.status === 404)) {
    response.headers.append("Vary", "User-Agent");
    response.headers.set("Cache-Control", "no-store");
  }
  return response;
}

function releaseResponse(request: NextRequest) {
  // Wider preview can show the unavailable page. Circle itself still requires a named local tester.
  if (request.nextUrl.pathname === "/circle") {
    return circleEnabled() || process.env.LAUNCH_ALL === "1" ? NextResponse.next() : notFound();
  }
  // The advanced library is dark (lib/academy/advanced.ts). Its pages call notFound(), but a streamed page has already
  // sent 200 by then, so refuse it here with a real 404 unless the local preview flag is on.
  if (/^\/library\/advanced(\/|$)/.test(request.nextUrl.pathname) && !advancedLibraryEnabled()) return notFound();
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

function notFound() {
  return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const config = {
  // Next's own paths and the favicon are never touched.
  matcher: ["/((?!_next/|favicon\\.ico).*)"],
};
