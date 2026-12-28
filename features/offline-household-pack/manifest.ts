import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW094",
  slug: "offline-household-pack",
  title: "Offline household pack",
  audience: ["adult"],
  jobToBeDone: "Save public help cards as a small text file that works offline.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Uses an explicit allowlist of public help cards made only of the shared emergency wording, each with a source and a next check date.",
  limitations: ["Your finished agreements and member material stay out of the pack."],
  sourceIds: [
    "g3-police-contact", "g3-police-scotland-contact", "g3-govuk-report-rape", "g3-psni-contact", "g3-nhs-urgent-mental-health", "g3-samaritans", "g3-shout", "g3-lifeline-ni",
    "g3-refuge-ndah", "g3-victim-support-da", "g3-sdafmh", "pub-live-fear-free", "g3-dsa-helpline-ni", "g3-childline",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
