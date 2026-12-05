import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW094",
  slug: "offline-household-pack",
  title: "Offline household pack",
  audience: ["adult"],
  jobToBeDone: "Save selected public guides, blank agreements and help cards as a small text file.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Uses an explicit allowlist of current public material.",
  limitations: ["Your finished agreements and member material stay out of the pack."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
