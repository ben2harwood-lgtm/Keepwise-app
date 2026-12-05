import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW051",
  slug: "academy-missions",
  title: "Learning missions",
  audience: ["adult"],
  jobToBeDone: "Try a practical step from a lesson and return later for a different example.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The adult chooses whether to mark the mission complete.",
  limitations: ["The completion note records the adult’s action and the example used."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW001", "KW049"],
  supportOwner: "Academy",
} satisfies CapabilityManifest;
