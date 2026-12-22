import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW128",
  slug: "portable-household-pack",
  title: "Portable household pack",
  audience: ["adult"],
  jobToBeDone: "Take selected household tasks and optional dated confirmations to another browser.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Preview a versioned pack of selected standard tasks and optional adult-reported dates before adding items to this browser.",
  limitations: [
    "Imported dates are historical. The destination adult decides what needs doing again.",
    "The pack carries no account access. Copies already downloaded stay wherever you put them.",
  ],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by /library/household (household browser data download and restore).
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW001"],
  supportOwner: "Household programme",
  searchTerms: ["household", "portable pack", "export", "import", "dated confirmations"],
} satisfies CapabilityManifest;
