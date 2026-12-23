import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW114",
  slug: "combined-clues",
  title: "When clues add up",
  audience: ["adult"],
  jobToBeDone: "Practise spotting what selected details reveal together in fictional posts.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Match only deliberately selected fictional clues to two written explanations.",
  limitations: ["The exercise uses fixed examples. Captions, photos, locations and posting histories from outside the exercise stay out."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by creator-studio (held).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "Privacy education",
  searchTerms: ["photo clues", "captions", "routine", "absence", "sharing"],
} satisfies CapabilityManifest;
