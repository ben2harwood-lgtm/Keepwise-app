import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW050",
  slug: "academy-roles",
  title: "Choose a learning session",
  audience: ["adult", "easy-reading-adult", "younger-together", "pre-teen", "teen", "facilitator"],
  jobToBeDone: "Find an example for the people taking part.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Role and age band are chosen at the start of the activity.",
  limitations: ["The session stays on this page. An adult leads the activity for younger children."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW049"],
  supportOwner: "Academy",
} satisfies CapabilityManifest;
