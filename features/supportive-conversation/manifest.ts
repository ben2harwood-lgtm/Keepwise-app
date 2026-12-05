import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW048",
  slug: "supportive-conversation",
  title: "Supportive conversation builder",
  audience: ["adult"],
  jobToBeDone: "Find an opening and a follow-up for a fictional concern.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows the wording from the selected fictional practice branch.",
  limitations: ["The page uses fixed phrases. It accepts no account or personal details."],
  sourceIds: ["h11-nspcc-conversations"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
