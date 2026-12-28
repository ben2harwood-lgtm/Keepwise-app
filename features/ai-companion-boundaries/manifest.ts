import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW117",
  slug: "ai-companion-boundaries",
  title: "AI companion boundaries",
  audience: ["adult"],
  jobToBeDone: "Practise where to set a boundary and how to step away from a fictional companion app.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Written situations and feedback with an optional boundary and exit card.",
  limitations: ["The examples are fictional. Your choices stay on the open page."],
  sourceIds: [
    "h16-unicef-companions", "g3-police-contact", "g3-police-scotland-contact", "g3-govuk-report-rape", "g3-psni-contact", "g3-nhs-urgent-mental-health", "g3-samaritans", "g3-shout",
    "g3-lifeline-ni", "g3-childline",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
} satisfies CapabilityManifest;
