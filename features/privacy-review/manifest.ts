import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW040",
  slug: "privacy-review",
  title: "Review privacy settings",
  audience: ["adult"],
  jobToBeDone: "Choose what to check on an account, a public page or a connected device you manage.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Your checklist records only the steps you mark yourself.",
  limitations: [
    "The checklist cannot inspect settings, find personal information or remove anything.",
    "Device controls and provider access depend on the account, model and software version.",
  ],
  sourceIds: [
    "h8-whatsapp", "h8-apple-location", "h8-google-ads", "h8-ico-erasure", "h8-google-removal",
    "h8-nest-camera", "h8-nest-members", "h8-nest-speaker", "h8-samsung-tv", "h8-ncsc-devices",
    "household-sharing-google-drive",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Editorial",
  searchTerms: ["privacy settings", "who can see this", "sharing a file", "shared folder", "anyone with the link"],
} satisfies CapabilityManifest;
