import type { CapabilityManifest } from "../../contracts/capability";
import { brand } from "../../lib/brand";

export const manifest = {
  id: "KW058",
  slug: "simulation-player",
  title: "Academy practice preview",
  audience: ["adult", "younger-together", "facilitator"],
  jobToBeDone: "Try a fictional choice on your own or discuss it with family.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows authored feedback for each branch of a fictional exercise.",
  limitations: ["Choices last while this page stays open."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by the Academy lesson engine; kept as an internal fixture only.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: brand.name,
} satisfies CapabilityManifest;
