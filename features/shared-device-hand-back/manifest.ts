import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW121",
  slug: "shared-device-hand-back",
  title: "Shared-device hand-back",
  audience: ["adult"],
  jobToBeDone: "Practise handing back a personal, shared or guest device with fictional material.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "The rehearsal shows which pretend surfaces remain after each choice and clears this page’s temporary choices.",
  limitations: ["This page has no view of your real device, browser profiles, accounts or files."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household resilience",
  searchTerms: ["shared tablet", "guest", "hand-back", "notification preview", "downloads"],
} satisfies CapabilityManifest;
