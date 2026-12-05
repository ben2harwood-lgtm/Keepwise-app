import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW037",
  slug: "photo-cleaner",
  title: "Photo detail cleaner",
  audience: ["adult"],
  jobToBeDone: "Make an edited copy of a photo and look for identifying details before sharing.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Reads selected JPEG or PNG container headers and checks the structure of a fresh PNG export.",
  limitations: [
    "The tool lists selected types of hidden information. It does not read their values or identify clues in the picture.",
    "Visible details, details encoded in pixels and details added where you share can still identify someone.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  searchTerms: ["photo metadata", "crop a photo", "cover details in a photo", "before sharing a photo"],
} satisfies CapabilityManifest;
