import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW096",
  slug: "low-data-resume",
  title: "Use less data and resume",
  audience: ["adult"],
  jobToBeDone: "Continue the open task with text controls and resume its saved step in this browser.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Uses the existing browser-only household state with one bounded task slice.",
  limitations: ["Opening other pages might need a connection."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
