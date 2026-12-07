/**
 * The launch list (rule 6): the pages that are part of the skeleton. Anything else is switched off
 * (404 from middleware.ts), not removed. Set LAUNCH_ALL=1 to see everything. A piece that adds a page
 * a customer should reach adds it here.
 */
export const LAUNCH_PATHS = [
  "/", "/pricing", "/start", "/plan", "/checkout/system", "/sign-in", "/auth", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local",
  "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/checklist", "/sample",
  "/library/courses", "/library/tools", "/library/practice", "/library/platforms", "/library/household", "/library/whats-changing",
  "/emergency", "/first-hour", "/code-word", "/family-pact", "/topics", "/apps", "/everything-we-cover", "/guides", "/what-you-get", "/how-it-works", "/terms", "/privacy", "/library", "/library/first-phone", "/library/first-phone/pack",
] as const;

/** Listed paths that match themselves only, not what sits below them. */
export const EXACT_ONLY: readonly string[] = ["/", "/library", "/pricing", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local", "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/checklist", "/sample", "/library/whats-changing", "/first-hour", "/code-word", "/family-pact", "/everything-we-cover", "/what-you-get", "/how-it-works"];

/** True for the listed paths and what sits below them, and for static files. */
export function isLaunchPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path)) return true; // root static files only
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(path)) return false;
  return LAUNCH_PATHS.some((p) =>
    path === p || (!EXACT_ONLY.includes(p) && path.startsWith(`${p}/`)));
}

/** KW-A8D: the renewal checkout is on the list only while an access period is set (lib/membership.ts). */
export const RENEWAL_PATH = "/checkout/stay-current";

/**
 * Middleware decision: serve unless the path is switched off and LAUNCH_ALL is not "1". `renewals` is true only
 * while MEMBERSHIP_ACCESS_DAYS is set; then the renewal checkout is served too.
 */
export function shouldServe(pathname: string, launchAll: string | undefined, renewals = false): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return launchAll === "1" || isLaunchPath(pathname) || (renewals && path === RENEWAL_PATH);
}
