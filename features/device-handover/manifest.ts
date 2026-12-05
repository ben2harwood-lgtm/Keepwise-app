import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW110",
  slug: "device-handover",
  title: "Device Handover Studio",
  audience: ["adult"],
  jobToBeDone: "Rehearse lending, transferring, selling or recycling a device with separate owner and recipient checklists.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Dated adult marks and checks of fictional account boundaries and generated sample files.",
  limitations: [
    "The rehearsal covers fictional scenarios. Actual accounts, settings, devices and backups remain outside its scope.",
    "Official instructions vary by maker and device version.",
  ],
  sourceIds: ["handover-apple-transfer", "handover-android-accounts", "handover-android-reset", "handover-android-users"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW108"],
  supportOwner: "Household resilience",
  searchTerms: ["device handover", "lend a phone", "sell a phone", "recycle", "backup sample", "account boundaries"],
} satisfies CapabilityManifest;
