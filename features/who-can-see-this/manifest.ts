import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW131",
  slug: "who-can-see-this",
  title: "Who can see this?",
  audience: ["adult"],
  jobToBeDone: "Practise choosing who can open a fictional file and spot a sharing mismatch.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Compares four fictional viewer situations with the intended audience.",
  limitations: [
    "This practice uses invented viewers and settings. Real services can apply other rules, including access inherited from a folder.",
    "One person's result only tells you what that person could open in the example.",
  ],
  sourceIds: ["household-sharing-google-drive"],
  // Withdrawn 22 Dec 2026 (focused release): replaced by privacy-review (KW040), as its "Who can see this?" sharing practice;
  // the logic lives in features/privacy-review/sharing.ts.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
