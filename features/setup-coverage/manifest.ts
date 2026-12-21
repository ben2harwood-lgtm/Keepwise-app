import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW082",
  slug: "setup-coverage",
  title: "Version and coverage notices",
  audience: ["adult"],
  jobToBeDone: "See the scope and dates of guidance for your setup.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Checks exact versions and publication dates where those records exist.",
  limitations: ["Coverage remains unknown when the exact setup is unavailable."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by household-changes (#household-coverage).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
