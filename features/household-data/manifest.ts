import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW006",
  slug: "household-data",
  title: "Household browser data",
  audience: ["adult"],
  jobToBeDone: "Download, preview, restore or clear choices saved in this browser.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Reads the browser’s own saved choices through registered readers.",
  limitations: ["Your account, payments and copies elsewhere are outside this browser’s data controls."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by /library/household, which renders the same HouseholdWithSlices.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
