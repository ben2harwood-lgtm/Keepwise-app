import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW083",
  slug: "event-review",
  title: "Review after a change",
  audience: ["adult"],
  jobToBeDone: "Choose a change and get a suggested recheck.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Uses the event you choose and this browser’s date.",
  limitations: ["Review suggestions start only when you pick an event."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by household-changes (#household-review).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
