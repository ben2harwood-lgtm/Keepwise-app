import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW001",
  slug: "household-home",
  title: "Your family plan",
  audience: ["adult"],
  jobToBeDone: "Choose what is changing for your household and find one useful thing to do next.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Dated actions marked complete in this browser. A fictional observation illustrates separate evidence.",
  limitations: [
    "The preview does not inspect settings, accounts or devices.",
    "Choices and completion marks are stored in this browser.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  nextActions: [{ id: "choose-family-plan", title: "Choose your next step", description: "Make a short plan from your household’s current priority." }],
  searchTerms: ["first phone", "new device", "family plan", "travel", "school", "university", "support a relative"],
} satisfies CapabilityManifest;
