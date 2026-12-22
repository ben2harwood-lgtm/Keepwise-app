import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW052",
  slug: "accessible-lesson-formats",
  title: "Accessible lesson formats",
  audience: ["adult"],
  jobToBeDone: "Read a transcript, a print activity or an easy-reading version where available.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Pairs formats to the exact published lesson version and claims.",
  limitations: ["Recordings and caption tracks require a corresponding published media asset."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by the academy lesson page (/library/academy), as a per-lesson format choice once a CUR- lesson is published; formats.ts stays for that.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
