import { NextResponse, type NextRequest } from "next/server";
import { shouldServe } from "./lib/launch";
import { membershipAccessDays } from "./lib/membership";
import { isFreeSiteOnly, isFreeSitePath } from "./lib/release";

/** Switches off every page that is not on the launch list (lib/launch.ts). LAUNCH_ALL=1 turns them all back on.
 * The renewal checkout is served only while MEMBERSHIP_ACCESS_DAYS is set (KW-A8D). */
export function middleware(request: NextRequest) {
  // R0 (lib/release.ts): only the free pages, whatever else is set.
  if (isFreeSiteOnly() && !isFreeSitePath(request.nextUrl.pathname)) return notFound();
  if (shouldServe(request.nextUrl.pathname, process.env.LAUNCH_ALL, membershipAccessDays() !== null)) return NextResponse.next();
  return notFound();
}

function notFound() {
  return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
}

export const config = {
  // Next's own paths and the favicon are never touched.
  matcher: ["/((?!_next/|favicon\\.ico).*)"],
};
