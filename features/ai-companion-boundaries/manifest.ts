import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW117",
  slug: "ai-companion-boundaries",
  title: "AI companion boundaries",
  audience: ["adult"],
  jobToBeDone: "Practise where to set a boundary and how to step away from a fictional companion app.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Written situations and feedback with an optional boundary and exit card.",
  limitations: ["The examples are fictional. Your choices stay on the open page."],
  sourceIds: ["h16-unicef-companions"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
} satisfies CapabilityManifest;
