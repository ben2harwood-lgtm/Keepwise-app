import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW107",
  slug: "recovery-map",
  title: "Recovery and access map",
  audience: ["adult"],
  jobToBeDone: "Map what you rely on and see what might change if a device, account, helper or access connection became unavailable.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Simulates only the categories, roles and connections you record in this browser.",
  limitations: [
    "Only the provider can confirm whether it would restore an account or how access works.",
    "The map cannot see live permissions, other routes, or copies already made.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
