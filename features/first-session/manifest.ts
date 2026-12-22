import type { CapabilityManifest } from "../../contracts/capability";

/**
 * SUPERSEDED (21 Dec 2026, focused release): folded into household-home (KW001) as its empty-state first run (features/household-home/first-run.ts).
 * Kept in place, dark, until the duplicates are retired. Do not publish this capability; change household-home instead.
 */

export const manifest = {
  id: "KW135",
  slug: "first-session",
  title: "Make a first action card",
  audience: ["adult"],
  jobToBeDone: "Choose one household action and set a date to come back to it.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The action card and calendar file use choices you make in this session.",
  limitations: ["Creating an action card records a plan. It does not check any setting or complete the action."],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW001", "KW134"],
  supportOwner: "Household programme",
  searchTerms: ["first session", "action card", "get started"],
} satisfies CapabilityManifest;
