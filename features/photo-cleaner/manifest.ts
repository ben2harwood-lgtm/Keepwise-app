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
  evidenceMethod: "Reads selected JPEG or PNG container headers, shrinks large photos in this browser, then reopens the fresh PNG export and compares its pixels, covered areas and chunks in this browser.",
  limitations: [
    "The tool lists selected types of hidden information. It reads only the orientation value, to show the photo the right way up, and doesn’t identify clues in the picture.",
    "Visible details, details encoded in pixels and details added where you share can still identify someone.",
  ],
  sourceIds: ["src-08-photos-location", "src-08-ico-sharing"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  realInformation: true,
  searchTerms: ["iphone photo", "heic", "photo location", "photo metadata", "crop a photo", "cover details in a photo", "before sharing a photo", "redaction", "png", "export"],
} satisfies CapabilityManifest;
