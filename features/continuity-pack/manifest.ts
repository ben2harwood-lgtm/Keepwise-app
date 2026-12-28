import type { CapabilityManifest } from "../../contracts/capability";
import { DEATH_AND_INCAPACITY_SCENARIOS_ENABLED, GOV_UK } from "./pack";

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
    "A card describes one task and gives no account access or legal authority.",
    "The drill uses fictional examples only. Real access, authority and completion stay unknown.",
  ],
  sourceIds: [GOV_UK.attorney.id, ...(DEATH_AND_INCAPACITY_SCENARIOS_ENABLED ? [GOV_UK.death.id] : [])],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["continuity", "trusted adult", "caregiver", "stand-in", "handover cards"],
} satisfies CapabilityManifest;
