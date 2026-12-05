import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW067",
  slug: "simple-adult-view",
  title: "Simple view",
  audience: ["adult"],
  jobToBeDone: "Use larger controls and shorter instructions to plan a recheck.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Uses the same actions and saved date as the full view.",
  limitations: ["Presentation choices apply to this task."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
