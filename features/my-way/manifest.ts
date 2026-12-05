import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW132",
  slug: "my-way",
  title: "My Way to Do It",
  audience: ["adult"],
  jobToBeDone: "Choose how to plan your recheck and what support to show.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Uses the same existing first-phone recheck timing across presentation choices.",
  limitations: ["Your date and progress stay in this browser."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
