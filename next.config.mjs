import { supportedRelease } from "./lib/account-release.mjs";
import { dashboardApprovals } from "./lib/household/approval.mjs";
import { contentTrace } from "./scripts/content/legacy-trace.mjs";
import { runContentCommand } from "./scripts/validate-content.mjs";
import { generateCapabilityIndex } from "./features/_shell/generate-index.mjs";
import { generateClaimsSlim } from "./scripts/generate-claims-slim.mjs";
import { generateMdx } from "./scripts/generate-mdx.mjs";
import { forTheRealSite, launchChecked } from "./scripts/release-ready.mjs";

const launchAll = process.env.LAUNCH_ALL === "1";
const release = process.env.KEEPWISE_RELEASE ?? "";
const study = process.env.KEEPWISE_STUDY ?? "";
const preview = process.env.KEEPWISE_PREVIEW ?? "";

// Pin the individual images. The header test checks these against the browser loader's PROBE_BASES.
const browserCheckImages = [
  "https://upload.wikimedia.org/wikipedia/commons/8/84/Example.svg",
  "https://malware.testcategory.com/static/gateway-logo.svg",
  // The adult-content test image (https://nudity.testcategory.com/static/gateway-logo.svg) is left out while
  // ADULT_FILTER_TEST_ENABLED (features/browser-check/logic/sites.ts) is false: Ben hasn't decided on it.
];

/** Site-wide hardening headers (red-team B1). Pages are statically rendered, so a per-request nonce is not
 * practical: script-src keeps 'unsafe-inline' for Next's inline bootstrap and the store-app class script in
 * app/layout.tsx, and style-src keeps it for React style attributes. 'wasm-unsafe-eval', blob: workers and data:
 * connects are for the in-browser content-credentials reader (@contentauth/c2pa-web/inline). No form-action:
 * checkout posts redirect to the payment provider's hosted page. */
export function contentSecurityPolicy({ dev = false, plausible = false, browserCheck = false } = {}) {
  const analytics = plausible ? " https://plausible.io" : "";
  const probes = browserCheck ? " " + browserCheckImages.join(" ") : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}${analytics}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${probes}`,
    "font-src 'self' data:",
    `connect-src 'self' data: blob:${analytics}${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const transportHeaders = [
  // One year; no preload until every subdomain is known to be https-only.
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
];

function pageHeaders(browserCheck = false) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy({
      browserCheck,
      dev: process.env.NODE_ENV === "development",
      plausible: Boolean(process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN),
    }) },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // No page uses these. Clipboard stays allowed: share and copy-link buttons write to it.
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  ];
}

/** @type {import('next').NextConfig} */
const baseConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      // Every response, route handlers included: these never conflict with a route's own values.
      { source: "/:path*", headers: transportHeaders },
      // Pages only. Route handlers under /api and /auth set their own stricter values (e.g. AUTH_HEADERS'
      // no-referrer), and a next.config header would override them.
      { source: "/:path((?!api/|auth/).*)", headers: pageHeaders() },
      ...(launchAll ? [{ source: "/library/x/browser-check", headers: pageHeaders(true) }] : []),
      // Keep purchase IDs and signed unsubscribe links out of cross-origin referrers
      // while preserving the Origin header on same-origin form POSTs. Later rules override the site-wide value.
      ...["/account/:path*", "/emails/unsubscribe", "/library/emails"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "same-origin" }],
      })),
    ];
  },
  env: {
    // Derived from signed register entries only. Never read a deployment override or ship the register.
    KEEPWISE_DASHBOARD_COPY: dashboardApprovals(),
    KEEPWISE_PWA: process.env.KEEPWISE_PWA ?? "",
    KEEPWISE_APP_OFFLINE: process.env.KEEPWISE_APP_OFFLINE ?? "",
    KEEPWISE_SEARCH_LIVE: process.env.KEEPWISE_SEARCH_LIVE ?? "",
    KEEPWISE_DELETION_ROLLBACK: process.env.KEEPWISE_DELETION_ROLLBACK ?? "",
    // Only a build whose exact commit passed every launch check can open keepwise.uk (lib/holding.ts).
    KEEPWISE_READY: launchChecked(release) ? "1" : "",
    KEEPWISE_RELEASE: release, KEEPWISE_STUDY: study, KEEPWISE_PREVIEW: preview,
    // A runtime switch must never widen an ordinary build. All-routes QA still needs the flag at runtime.
    ...(launchAll ? {} : { LAUNCH_ALL: "" }),
  },
  // Server actions imported by client components build in their own webpack layer, which gave the Worker a second
  // copy of supabase-js. Left external, the Cloudflare bundler resolves it once for every route.
  serverExternalPackages: ["@supabase/supabase-js"],
  // Screenshot reading (Check Anything) runs only in the browser: keep the OCR engine out of the server worker bundle.
  turbopack: { resolveAlias: { "tesseract.js": { browser: "tesseract.js", default: "./features/check-anything/ui/no-ocr-on-server.js" } } },
  // Next 16 no longer runs ESLint during `next build`; lint stays advisory.
};

export default async function nextConfig(phase) {
  if (release && !supportedRelease(release)) throw new Error("Unsupported KEEPWISE_RELEASE. Expected r0, r0m or r1.");
  // Leaving it out used to show buying pages, so a public build must always say what it opens.
  if (phase === "phase-production-build" && !release && !(preview.trim() === "1" || study.trim() === "1" || launchAll)) {
    throw new Error("Set KEEPWISE_RELEASE to r0, r0m or r1 for a production build.");
  }
  if (phase === "phase-production-build" && forTheRealSite() && !launchChecked(release)) {
    throw new Error("This build is for keepwise.uk, and this exact commit hasn't passed every launch check. Run: npm run release:ready");
  }
  // Preview, study and all-routes QA can expose unpublished child-facing pages.
  if (["r0", "r0m", "r1"].includes(release.trim().toLowerCase()) && (preview.trim() === "1" || study.trim() === "1" || launchAll)) {
    throw new Error("KEEPWISE_RELEASE R0/R0M/R1 cannot be combined with KEEPWISE_PREVIEW, KEEPWISE_STUDY or LAUNCH_ALL enabled.");
  }
  if (phase === "phase-production-build" || phase === "phase-development-server") {
    runContentCommand(["--compile"]);
    generateClaimsSlim();
    await generateCapabilityIndex(undefined, launchAll);
    // MDX is compiled and the served content written here, not read in the Worker. Dev picks up MDX edits on restart.
    await generateMdx();
  }
  if (phase !== "phase-production-build") return baseConfig;
  const { published, excluded } = contentTrace();
  return {
    ...baseConfig,
    // Include runtime filesystem reads without tracing the raw authoring tree. The member data, the legacy library
    // MDX and the compiled MDX are imported by server modules instead (a Worker has no project files to read).
    outputFileTracingIncludes: {
      "/skins/**": ["./brand-design/**"],
      // Parsed frontmatter, read at run time by the block desk (scripts/generate-mdx.mjs).
      "/**": ["./lib/frontmatter.generated.json"],
      "/library/**": published.filter((file) => file.startsWith("./blocks/")),
    },
    outputFileTracingExcludes: { "/**": [...excluded, "./lib/member/data/courses.json", "./evaluation/**", "./features/**/fixtures/**"] },
  };
}
