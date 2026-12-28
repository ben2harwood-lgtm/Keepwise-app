import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW110",
  slug: "device-handover",
  title: "Device Handover Studio",
  audience: ["adult"],
  jobToBeDone: "Rehearse lending and getting back, transferring, selling or recycling a device with separate owner and recipient checklists.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Dated adult marks and checks of fictional account boundaries and generated sample files. The hand-back practice clears its temporary choices and stores nothing.",
  limitations: [
    "The rehearsal covers fictional scenarios. Actual accounts, settings, devices and backups remain outside its scope.",
    "Official instructions vary by maker and device version.",
    "The hand-back practice has no view of your real device, browser profiles, accounts or files.",
  ],
  sourceIds: ["src-apple-transfer-recovery-order", "handover-android-accounts", "handover-android-reset", "handover-android-users",
    "src-chrome-guest-history-scope", "src-ipad-lock-screen-previews"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW108"],
  supportOwner: "Household resilience",
  searchTerms: ["device handover", "lend a phone", "sell a phone", "recycle", "backup sample", "account boundaries", "shared tablet", "guest", "hand-back", "notification preview", "downloads"],
} satisfies CapabilityManifest;
