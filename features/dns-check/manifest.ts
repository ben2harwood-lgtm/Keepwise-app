import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW027",
  slug: "dns-check",
  title: "Set-up check",
  audience: ["adult"],
  jobToBeDone: "Read a dated Mac DNS results file or try a synthetic example.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Classifies a local results file for a single Mac system-resolver IPv4 DNS test.",
  limitations: [
    "The draft has no supported Mac builds for real observations.",
    "IPv6, browsers, routers and other devices are outside the test.",
    "A past result describes one run. The current set-up remains unknown.",
  ],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by browser-check (held); the classifier and fixtures stay as a test harness.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
