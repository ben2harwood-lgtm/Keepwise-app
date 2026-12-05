import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW123",
  slug: "continuity-pack",
  title: "Household continuity pack",
  audience: ["adult"],
  jobToBeDone: "Prepare fictional handover cards and rehearse one everyday task with another adult.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The output records the fictional scenario, selected cards and drill choices.",
  limitations: [
    "A card describes one task and gives no account access.",
    "Authority for incapacity or after a death remains unresolved in this preview.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW107"],
  supportOwner: "Household programme",
  searchTerms: ["continuity", "trusted adult", "caregiver", "stand-in", "handover cards"],
} satisfies CapabilityManifest;
