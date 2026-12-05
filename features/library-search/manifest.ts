import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW133",
  slug: "library-search",
  title: "Find it",
  audience: ["adult"],
  jobToBeDone: "Find a guide, lesson or tool by searching the available library on this device.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Matches text against an index of available library links in the browser.",
  limitations: ["Coverage follows the releases and routes enabled in this build."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
