import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW129",
  slug: "settings-practice",
  title: "Settings practice",
  audience: ["adult", "teen"],
  jobToBeDone: "Practise deciding whether a fictional purchase should pause for an adult’s approval.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Runs one fictional purchase through either choice in a practice graph.",
  limitations: [
    "The practice changes no device or account settings. The Google Play instructions apply to its billing system.",
    "The example covers one eligible purchase. Check the official instructions for your family’s options.",
  ],
  sourceIds: ["household-purchase-approvals-google-play"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
