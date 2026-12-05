import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW022",
  slug: "prompt-privacy",
  title: "Prompt privacy check",
  audience: ["adult"],
  jobToBeDone: "Spot details you could leave out of a prompt before using an AI tool.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Matches a small set of patterns in the text you choose to check.",
  limitations: [
    "Names and sensitive details without a recognisable pattern can be missed.",
    "This preview is for fictional text. It cannot predict what an AI provider will keep or do with a prompt.",
  ],
  sourceIds: ["household-prompt-privacy-ncsc"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
