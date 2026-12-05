import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW080",
  slug: "advice-corrections",
  title: "Corrections and withdrawals",
  audience: ["adult"],
  jobToBeDone: "See which guidance version was corrected or withdrawn.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Reads the exact affected version and checks a named replacement against the current catalogue.",
  limitations: ["Earlier downloads keep their original wording."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
