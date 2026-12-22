import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW047",
  slug: "independence-ladder",
  title: "Independence Ladder",
  audience: ["adult"],
  jobToBeDone: "Choose one responsibility to prepare, practise and review together.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows the preparation, practice, adult decision and review stages.",
  limitations: ["Adults make the decision together with the young person. The ladder changes no permissions."],
  sourceIds: ["h11-nspcc-phones"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by the live /library/tools/independence-review planner.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW125"],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
