import { isFreeSiteOnly, deletionRollback } from "./account-release.mjs";
export { accountPathAllowed, isFreeSiteOnly, deletionRollback } from "./account-release.mjs";
import { CODE_WORD_JOIN, CODE_WORD_SHARE, isStudyBuild, shouldServe } from "./launch";
import { isPreviewSite } from "./preview";

/**
 * R0 release card (master plan rev 3.2, sections 3 and 3.1): the free site goes online before sales open.
 * With KEEPWISE_RELEASE=r0 only the free pages below are served, and every purchase, billing, sign-in,
 * account and member-library route is switched off (404), even if LAUNCH_ALL is set. Pages hide their buy
 * links and the price section. An unset release also keeps account creation, sign-in, household and deletion closed.
 * Opening sales (R1) is Ben's release-specific go; it is not something a builder switches.
 *
 * The value is fixed at build time (next.config.mjs `env`), so prerendered pages, the header and middleware
 * can't disagree. Activating R0, or rolling it back, is a rebuild and redeploy with the new value.
 */
export const FREE_SITE_PATHS = [
  ...(CODE_WORD_SHARE ? [CODE_WORD_JOIN] as const : []),
  "/", "/start", "/plan", "/checklist", "/sample", "/emergency", "/terms", "/privacy",
  "/code-word", "/first-hour", "/topics", "/everything-we-cover", "/guides", "/trust", "/what-you-get", "/how-it-works",
] as const;

/** Free page families served with everything below them: the nine topic areas, the per-platform pages, the free guides and the trust centre. */
export const FREE_SITE_PREFIXES = ["/topics", "/apps", "/guides", "/trust"] as const;

/** True when purchase links and the price may be shown. */
export function salesShown(release: string | undefined = process.env.KEEPWISE_RELEASE): boolean {
  return !isFreeSiteOnly(release);
}

/**
 * True when the price and links to /pricing may be shown: sales are not R0-only AND /pricing is on the launch list
 * (or LAUNCH_ALL=1). /pricing stays off the launch list until checkout opens (red-team review, 18 Dec 2026), so
 * public pages neither link to it nor show the price. Putting /pricing back on the list in lib/launch.ts turns
 * both back on together. Checkout code is untouched.
 */
export function pricingShown(release: string | undefined = process.env.KEEPWISE_RELEASE): boolean {
  return salesShown(release) && shouldServe("/pricing", process.env.LAUNCH_ALL);
}

/** True for the free pages (exact match, trailing slash ignored), the free page families and root static files. */
export function isFreeSitePath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path)) return true;
  if (/^\/fonts\/[a-z0-9-]+\.woff2$/.test(path)) return true; // Version B type (public/fonts)
  if (/^\/images\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|jpg|png)$/.test(path)) return true; // design pictures
  if (FREE_SITE_PREFIXES.some((p) => path.startsWith(`${p}/`) && /^\/[a-z0-9/-]+$/.test(path))) return true;
  return (FREE_SITE_PATHS as readonly string[]).includes(path);
}

/** Mirror middleware for internal page links. Keep the original query and fragment on open links. */
export function servedPath(href: string | undefined, sales: boolean = salesShown()): string | undefined {
  if (!href || isPreviewSite()) return href;
  const path = href.split(/[?#]/, 1)[0];
  if (!sales && !isFreeSitePath(path) && !(path === "/account/delete" && deletionRollback())) return undefined;
  return shouldServe(path, process.env.LAUNCH_ALL, false, isStudyBuild()) ? href : undefined;
}
