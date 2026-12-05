import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW079",
  slug: "household-changes",
  title: "Changes that affect your household",
  audience: ["adult"],
  jobToBeDone: "Match dated notices to the phone and app choices in this browser.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Uses the first-phone source record and versioned publication evidence.",
  limitations: ["Matches only the choices and coverage recorded for this feature."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
