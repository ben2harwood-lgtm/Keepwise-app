import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW113",
  slug: "privacy-export",
  title: "Prepare a photo copy",
  audience: ["adult"],
  jobToBeDone: "Inspect a still image, edit the visible details and check the new PNG before downloading it.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Open the fresh PNG again and compare its pixels, covered areas and permitted chunks in this browser.",
  limitations: [
    "JPEG and still PNG only. Visible details outside your edits need your own review.",
    "The PNG carries edited pixels. Text and other information in the original file may need a separate accessible description.",
  ],
  sourceIds: [],
  // 2026-12-21: folded into photo-cleaner (KW037) as its export-and-verify step. Held so it no longer
  // shows as a second library entry; the logic lives in features/photo-cleaner/logic/verify.ts.
  reviewStatus: "held",
  release: "dark",
  dependencies: ["KW037"],
  supportOwner: "Privacy education",
  searchTerms: ["photo", "redaction", "metadata", "crop", "png", "export"],
} satisfies CapabilityManifest;
