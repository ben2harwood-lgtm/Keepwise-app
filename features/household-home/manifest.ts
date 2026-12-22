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
  evidenceMethod: "Dated actions marked complete in this browser, with review dates and a recheck session chosen by the adult.",
  limitations: [
    "The plan does not inspect settings, accounts or devices.",
    "Choices, review dates and completion marks are stored in this browser.",
    "The recheck session sends no alerts. It only reads this plan.",
  ],
  sourceIds: ["h11-nspcc-phones", "h11-nspcc-conversations"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
  nextActions: [{ id: "choose-family-plan", title: "Choose your next step", description: "Make a short plan from your household’s current priority." }],
  searchTerms: [
    "first phone", "new device", "family plan", "travel", "school", "university", "support a relative",
    "get started", "action card", "recheck", "maintenance", "notification preferences", "permission review",
  ],
} satisfies CapabilityManifest;
