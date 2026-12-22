import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW109",
  slug: "contact-move",
  title: "Phone number and email move planner",
  audience: ["adult"],
  jobToBeDone: "Rehearse the order of a phone number or email move and keep track of open checks.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The checklist records fictional choices and confirmations entered in this browser.",
  limitations: [
    "The preview models the saved map or a fictional example. Actual account dependencies and provider timing remain unknown.",
    "Your rehearsal choices stay in this browser. Accounts, messages and settings are outside the preview.",
  ],
  sourceIds: ["h13-google-recovery-phone"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by recovery-map (held), as its what-if-this-moves scenario.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW107"],
  supportOwner: "Household programme",
  searchTerms: ["new phone number", "new email address", "move checklist", "account recovery"],
} satisfies CapabilityManifest;
