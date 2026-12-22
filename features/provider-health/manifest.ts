import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW084",
  slug: "provider-health",
  title: "Provider connection and cost",
  audience: ["adult"],
  jobToBeDone: "See the latest dated provider report when one is available.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Uses only supplied provider status, date and cost evidence.",
  limitations: ["The current preview has no live connector reports."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by household-changes (#household-provider).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
