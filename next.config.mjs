import { contentTrace } from "./scripts/content/legacy-trace.mjs";
import { runContentCommand } from "./scripts/validate-content.mjs";
import { generateCapabilityIndex } from "./features/_shell/generate-index.mjs";

/** @type {import('next').NextConfig} */
const baseConfig = {
  reactStrictMode: true,
  // R0 release card (lib/release.ts): inlined at build time so prerendered pages and middleware always agree.
  // Switching to or from the free-only site therefore needs a rebuild, never a runtime variable change.
  env: { KEEPWISE_RELEASE: process.env.KEEPWISE_RELEASE ?? "", KEEPWISE_STUDY: process.env.KEEPWISE_STUDY ?? "", KEEPWISE_PREVIEW: process.env.KEEPWISE_PREVIEW ?? "" },
  transpilePackages: ["next-mdx-remote"],
  // Next 16 no longer runs ESLint during `next build`; lint stays advisory.
};

export default async function nextConfig(phase) {
  if (phase === "phase-production-build" || phase === "phase-development-server") {
    runContentCommand(["--compile"]);
    await generateCapabilityIndex(undefined, process.env.LAUNCH_ALL === "1");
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
