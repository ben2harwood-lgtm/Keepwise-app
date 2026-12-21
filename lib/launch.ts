import { accountPathAllowed } from "./account-release.mjs";
// One build-time opt-in for the invitation and its exact destination in both releases.
export const CODE_WORD_SHARE = process.env.NEXT_PUBLIC_CODE_WORD_SHARE === "1";
export const CODE_WORD_JOIN = "/code-word/join";

/**
 * The launch list (rule 6): the pages that are part of the skeleton. Anything else is switched off
 * (404 from middleware.ts), not removed. Set LAUNCH_ALL=1 to see everything. A piece that adds a page
 * a customer should reach adds it here. Academy (all tracks), the family pact and the family course
 * stay off both ordinary lists pending child-facing review. Only the course has a study exception.
 */
export const LAUNCH_PATHS = [
  ...(CODE_WORD_SHARE ? [CODE_WORD_JOIN] as const : []),
  // "/pricing" is held off this list until checkout opens (red-team review, 18 Dec 2026); see pricingShown() in lib/release.ts.
  "/", "/start", "/plan", "/checkout/system", "/sign-in", "/auth", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local", "/gift", "/api/billing/gift",
  "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/api/account/household", "/api/ops/retention", "/checklist", "/sample",
  "/library/courses", "/library/tools", "/library/practice", "/library/platforms", "/library/household", "/library/programmes", "/library/whats-changing",
  "/emergency", "/first-hour", "/code-word", "/topics", "/apps", "/everything-we-cover", "/guides", "/trust", "/what-you-get", "/how-it-works", "/terms", "/privacy", "/library", "/library/first-phone", "/library/first-phone/pack",
  "/library/emails", "/emails/unsubscribe", "/api/notices/choices", "/api/notices/unsubscribe", "/api/notices/confirmation", "/api/notices/events", "/api/ops/notices",
] as const;

/** Listed paths that match themselves only, not what sits below them. */
export const EXACT_ONLY: readonly string[] = ["/", "/library", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local", "/gift", "/api/billing/gift", "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/api/account/household", "/api/ops/retention", "/checklist", "/sample", "/library/whats-changing", "/first-hour", "/code-word", CODE_WORD_JOIN, "/everything-we-cover", "/what-you-get", "/how-it-works", "/library/emails", "/emails/unsubscribe", "/api/notices/choices", "/api/notices/unsubscribe", "/api/notices/confirmation", "/api/notices/events", "/api/ops/notices"];

/** True for the listed paths and what sits below them, and for static files. */
export function isLaunchPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path)) return true; // root static files only
  if (/^\/fonts\/[a-z0-9-]+\.woff2$/.test(path)) return true; // Version B type (public/fonts)
  if (/^\/images\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|jpg|png)$/.test(path)) return true; // design pictures (public/images)
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(path)) return false;
  return LAUNCH_PATHS.some((p) =>
    path === p || (!EXACT_ONLY.includes(p) && path.startsWith(`${p}/`)));
}

/**
 * Family testing study build (KEEPWISE_STUDY=1, docs/content/course/family-testing.md): the ordinary launch list plus
 * the unpublished course at /course, so testing families can reach it without publishing it. Nothing else is added:
 * the event route, admin and every other off-list page stay switched off. Fixed at build time (next.config.mjs).
 */
export const STUDY_PATH = "/course";

/** True when this deployment is the family testing study build. */
export function isStudyBuild(study: string | undefined = process.env.KEEPWISE_STUDY): boolean {
  return study?.trim() === "1";
}

/** KW-A8D: the renewal checkout is on the list only while an access period is set (lib/membership.ts). */
export const RENEWAL_PATH = "/checkout/stay-current";

/**
 * Middleware decision: serve unless the path is switched off and LAUNCH_ALL is not "1". `renewals` is true only
 * while MEMBERSHIP_ACCESS_DAYS is set; then the renewal checkout is served too.
 */
export function shouldServe(pathname: string, launchAll: string | undefined, renewals = false, study = false): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const studyPath = study && /^\/[a-z0-9/-]*$/.test(path) && (path === STUDY_PATH || path.startsWith(`${STUDY_PATH}/`));
  if (!accountPathAllowed(path, launchAll)) return false;
  const deletion = path === "/account/delete";
  return launchAll === "1" || isLaunchPath(pathname) || (renewals && path === RENEWAL_PATH) || studyPath || deletion;
}
