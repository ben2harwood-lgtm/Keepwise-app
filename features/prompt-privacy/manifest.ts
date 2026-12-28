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
  evidenceMethod: "Matches patterns for contact details, addresses, schools, ages, health words and full names in the text you choose to check, in this browser.",
  limitations: [
    "Names and sensitive details without a recognisable pattern can be missed.",
    "A person's story, first names on their own and photos are not checked.",
    "KeepWise cannot predict what an AI provider will keep or do with a prompt.",
  ],
  sourceIds: ["household-prompt-privacy-ncsc"],
  reviewStatus: "draft",
  release: "dark",
  realInformation: true,
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
