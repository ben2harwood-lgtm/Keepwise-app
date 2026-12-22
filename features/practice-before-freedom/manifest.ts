import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW125",
  slug: "practice-before-freedom",
  title: "Practice Before Freedom",
  audience: ["adult"],
  jobToBeDone: "Rehearse two fictional problems and plan a short, reversible trial.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Shows the commitments you chose, the practice you marked and the review choice you made.",
  limitations: ["The practice changes no accounts or settings. Reload to clear choices."],
  sourceIds: ["h11-nspcc-phones", "h11-esafety-agreements"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by the live /library/tools/independence-review planner.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
