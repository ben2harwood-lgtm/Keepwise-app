import { supportedRelease } from "./lib/account-release.mjs";
import { dashboardApprovals } from "./lib/household/approval.mjs";
import { contentTrace } from "./scripts/content/legacy-trace.mjs";
import { runContentCommand } from "./scripts/validate-content.mjs";
import { generateCapabilityIndex } from "./features/_shell/generate-index.mjs";

const launchAll = process.env.LAUNCH_ALL === "1";
const release = process.env.KEEPWISE_RELEASE ?? "";
const study = process.env.KEEPWISE_STUDY ?? "";
const preview = process.env.KEEPWISE_PREVIEW ?? "";

/** @type {import('next').NextConfig} */
const baseConfig = {
  reactStrictMode: true,
  async headers() {
    // Keep purchase IDs and signed unsubscribe links out of cross-origin referrers
    // while preserving the Origin header on same-origin form POSTs.
    return ["/account/:path*", "/emails/unsubscribe", "/library/emails"].map((source) => ({
      source,
      headers: [{ key: "Referrer-Policy", value: "same-origin" }],
    }));
  },
  env: {
    // Derived from signed register entries only. Never read a deployment override or ship the register.
    KEEPWISE_DASHBOARD_COPY: dashboardApprovals(),
    KEEPWISE_PWA: process.env.KEEPWISE_PWA ?? "",
    KEEPWISE_SEARCH_LIVE: process.env.KEEPWISE_SEARCH_LIVE ?? "",
    KEEPWISE_DELETION_ROLLBACK: process.env.KEEPWISE_DELETION_ROLLBACK ?? "",
    KEEPWISE_RELEASE: release, KEEPWISE_STUDY: study, KEEPWISE_PREVIEW: preview,
    // A runtime switch must never widen an ordinary build. All-routes QA still needs the flag at runtime.
    ...(launchAll ? {} : { LAUNCH_ALL: "" }),
  },
  transpilePackages: ["next-mdx-remote"],
  // Next 16 no longer runs ESLint during `next build`; lint stays advisory.
};

export default async function nextConfig(phase) {
  if (release && !supportedRelease(release)) throw new Error("Unsupported KEEPWISE_RELEASE. Expected r0 or r1.");
  // Preview, study and all-routes QA can expose unpublished child-facing pages.
  if (["r0", "r1"].includes(release.trim().toLowerCase()) && (preview.trim() === "1" || study.trim() === "1" || launchAll)) {
    throw new Error("KEEPWISE_RELEASE R0/R1 cannot be combined with KEEPWISE_PREVIEW, KEEPWISE_STUDY or LAUNCH_ALL enabled.");
  }
  if (phase === "phase-production-build" || phase === "phase-development-server") {
    runContentCommand(["--compile"]);
    await generateCapabilityIndex(undefined, launchAll);
  }
  if (phase !== "phase-production-build") return baseConfig;
  const { published, excluded } = contentTrace();
  return {
    ...baseConfig,
    // Include runtime filesystem reads without tracing the raw authoring tree.
    outputFileTracingIncludes: {
      "/skins/**": ["./brand-design/**"],
      "/library/**": [...published, ...["app-guides", "conversations", "courses.generated", "tools"].map((file) => `./lib/member/data/${file}.json`)],
    },
    outputFileTracingExcludes: { "/**": [...excluded, "./lib/member/data/courses.json", "./evaluation/**", "./features/**/fixtures/**"] },
  };
}
