import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW072",
  slug: "situation-help",
  title: "Help by situation",
  audience: ["adult"],
  jobToBeDone: "Find official help routes for a fictional account, device, money or contact concern.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "A choice of fictional situations opens a list of official links. Practice tasks are marked by you.",
  limitations: ["Official links are shown for the listed providers and UK reporting regions.", "The practice list is temporary and stays in the open page."],
  sourceIds: ["google-account-security", "google-account-recovery", "apple-account-security", "apple-find-my",
    "android-find-hub", "uk-report-fraud", "govuk-bank-fraud", "police-scotland", "govuk-suspicious-messages", "fca-recovery-scam"],
  reviewStatus: "published", // PREVIEW ONLY: never merge
  release: "enabled", // PREVIEW ONLY: never merge
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
