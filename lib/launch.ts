import { academyOpens } from "./academy/open.mjs";
import { accountPathAllowed } from "./account-release.mjs";
import { GUIDE_CHECK_DATES_APPROVAL, guideCheckDatesApproved } from "./trust/guide-check-dates-approval.mjs";
// One build-time opt-in for the invitation and its exact destination in both releases.
export const CODE_WORD_SHARE = process.env.NEXT_PUBLIC_CODE_WORD_SHARE === "1";
export const CODE_WORD_JOIN = "/code-word/join";

/**
 * The rest of the one full launch (Ben, 28 Dec 2026): pages that are built and join the launch list when their feature
 * opens, never before, so no page links to one that isn't there. Turn a feature on in its own file and here, in the same
 * commit: tests/launch-pending.test.ts fails if only one of the two is done.
 */
export const LAUNCH_PENDING: Readonly<Record<string, boolean>> = {
  "/course": false, // app/course: each session page shows its draft.tsx
  "/library/x/something-happened": false, // these four: features/<name>/manifest.ts, published and enabled
  "/library/x/ai-apps-compared": false,
  "/library/x/monitoring-apps": false,
  "/library/x/clean-up-whats-public": false,
  "/api/sync": false, // lib/sync/held.ts: sharing a household plan
};

/**
 * The launch list (rule 6): the pages that are part of the skeleton. Anything else is switched off
 * (404 from middleware.ts), not removed. Set LAUNCH_ALL=1 to see everything. A piece that adds a page
 * a customer should reach adds it here. Academy (all tracks, lib/academy/open.mjs) and the family
 * course (LAUNCH_PENDING) wait for child-facing review. The family pact stays off. Only the course has a study exception.
 */
export const LAUNCH_PATHS = [
  ...(CODE_WORD_SHARE ? [CODE_WORD_JOIN] as const : []),
  "/", "/pricing", "/start", "/plan", "/checkout/system", "/sign-in", "/auth", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local", "/api/billing/apple/start", "/api/billing/apple/transaction", "/api/billing/apple/notifications", "/gift", "/api/billing/gift", "/founding", "/api/billing/founding",
  "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/api/account/household", "/api/ops/retention", "/checklist", "/sample",
  "/library/courses", "/library/tools", "/library/practice", "/library/platforms", "/library/household", "/library/programmes", "/library/whats-changing",
  ...Object.keys(LAUNCH_PENDING).filter((path) => LAUNCH_PENDING[path]),
  "/emergency", "/first-hour", "/code-word", "/topics", "/apps", "/everything-we-cover", "/guides", "/trust", "/what-you-get", "/how-it-works", "/terms", "/privacy", "/library", "/library/first-phone", "/library/first-phone/pack",
  "/library/emails", "/emails/unsubscribe", "/api/notices/choices", "/api/notices/unsubscribe", "/api/notices/confirmation", "/api/notices/events", "/api/ops/notices", "/api/ops/apple",
] as const;

/** Listed paths that match themselves only, not what sits below them. */
export const EXACT_ONLY: readonly string[] = ["/", "/library", "/pricing", "/api/billing/checkout", "/api/billing/webhook", "/api/billing/local", "/api/billing/apple/start", "/api/billing/apple/transaction", "/api/billing/apple/notifications", "/gift", "/api/billing/gift", "/founding", "/api/billing/founding", "/account", "/account/receipt", "/api/account/export", "/api/account/refund", "/api/account/membership", "/api/account/household", "/api/ops/retention", "/checklist", "/sample", "/library/whats-changing", "/first-hour", "/code-word", CODE_WORD_JOIN, "/everything-we-cover", "/what-you-get", "/how-it-works", "/library/emails", "/emails/unsubscribe", "/api/notices/choices", "/api/notices/unsubscribe", "/api/notices/confirmation", "/api/notices/events", "/api/ops/notices", "/api/ops/apple", "/api/sync"];

/**
 * Check anything (/library/check) stays closed until the shipping engine passes a fresh, independent sealed run
 * (evaluation/check-anything/PASS-MARKS.md). Sealed v3 failed on 11 Dec 2026, so the members' preview is off
 * (Astra review of PR 41, blocker 1). Flip to true in its own commit once v4 passes and Ben agrees. LAUNCH_ALL=1
 * (the CI gate, local previews) still shows it.
 */
export const CHECKER_OPEN = false;
export const CHECKER_PATH = "/library/check";

/**
 * /trust/freshness is served only once Ben has signed every line on it (lib/trust/freshness-page.ts lists them):
 * part-signed, it showed only a heading and a date. Flip to true in its own commit after he signs.
 * tests/trust/trust.test.tsx fails while this and the sign-off disagree.
 */
export const FRESHNESS_OPEN = false;
export const FRESHNESS_PATH = "/trust/freshness";

/**
 * Confirmed guide check dates (lib/trust/source-review.ts, the rule in lib/trust/check-rule.ts). The code is on for
 * the full launch (FULL-LAUNCH.md, 28 Dec 2026), but dates are locked until the named approval in
 * lib/trust/guide-check-dates-approval.mjs is valid: an Astra pass on this full version and the day Ben agreed
 * (Astra roll-25 Q01). Until then GUIDE_CHECK_DATES_OPEN is false: the build records no confirmed date for any guide
 * (scripts/generate-mdx.mjs), lib/content.ts returns none even from an older generated file, and nothing that shows a
 * check date, a check gap or the check list, or promises them, renders. That is the normal state, not an error, so
 * the build doesn't stop. Filling in the record, in its own commit, is what turns dates on.
 */
const GUIDE_CHECK_DATES_SWITCH: boolean = true;
export const GUIDE_CHECK_DATES_OPEN: boolean = GUIDE_CHECK_DATES_SWITCH && guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL);

/** The on-device screenshot reader's own files, served from public/ocr. Listed by name, nothing else under /ocr. */
export const OCR_ASSETS: readonly string[] = [
  "/ocr/worker.min.js", "/ocr/tesseract-core-relaxedsimd-lstm.wasm.js", "/ocr/tesseract-core-simd-lstm.wasm.js",
  "/ocr/tesseract-core-lstm.wasm.js", "/ocr/eng.traineddata.gz", "/ocr/LICENSE-tesseract.js.md",
];

/** True for the listed paths and what sits below them, and for static files. */
export function isLaunchPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (/^\/[^/]+\.(ico|png|svg|txt|xml|webmanifest)$/.test(path)) return true; // root static files only
  if (path === CHECKER_PATH || path.startsWith(`${CHECKER_PATH}/`) || OCR_ASSETS.includes(path)) {
    return CHECKER_OPEN; // the checker and its screenshot reader (scripts/check-anything/copy-ocr.mjs) open together
  }
  if (path === FRESHNESS_PATH) return FRESHNESS_OPEN && GUIDE_CHECK_DATES_OPEN; // a list of guide check dates
  if (/^\/fonts\/[a-z0-9-]+\.woff2$/.test(path)) return true; // Version B type (public/fonts)
  if (/^\/images\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|jpg|png)$/.test(path)) return true; // design pictures (public/images)
  if (!/^\/[a-zA-Z0-9/_-]*$/.test(path)) return false;
  if (academyOpens(path)) return true; // approved academy pages, one address at a time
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
