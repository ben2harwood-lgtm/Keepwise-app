import type { CapabilityManifest } from "../../contracts/capability";

/**
 * SUPERSEDED (21 Dec 2026, focused release): folded into household-home (KW001) as its "Recheck session" section (features/household-home/recheck.ts).
 * Kept in place, dark, until the duplicates are retired. Do not publish this capability; change household-home instead.
 */

export const manifest = {
  id: "KW126",
  slug: "household-maintenance",
  title: "Household maintenance session",
  audience: ["adult"],
  jobToBeDone: "Choose a short set of household checks and see why each one is worth doing.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Uses chosen goals, local household actions and explicitly selected fictional examples.",
  limitations: [
    "Observation dates can be rehearsed with fictional examples. The changes briefing has no live provider feed.",
    "This page only reads saved choices in this browser and sends no alerts.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW001"],
  supportOwner: "Household programme",
  searchTerms: ["maintenance", "recheck", "notification preferences", "permission review"],
} satisfies CapabilityManifest;
