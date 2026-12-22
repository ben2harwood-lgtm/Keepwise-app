import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW081",
  slug: "household-briefing",
  title: "Your household briefing",
  audience: ["adult"],
  jobToBeDone: "Ask to see relevant announcements in one place.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Matches opted-in first-phone choices in this browser and groups repeated notices.",
  limitations: ["Briefings are shown here on request."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by household-changes (#household-briefing).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
