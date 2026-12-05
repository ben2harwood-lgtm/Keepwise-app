import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW032",
  slug: "account-guidance",
  title: "Sign-in and account readiness",
  audience: ["adult"],
  jobToBeDone: "Practise responding to a fictional breach notice and review how an adult account is set up.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Fictional scenarios and choices marked by you. Nothing is read from a provider account.",
  limitations: ["Sign-in, recovery and access review in this preview cover personal Google Accounts."],
  sourceIds: ["ncsc-breach", "google-password-manager", "google-passkeys", "google-two-step",
    "google-recovery-options", "google-connections", "google-sessions"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
