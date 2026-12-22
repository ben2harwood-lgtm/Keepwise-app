import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW002",
  slug: "ultimate-demo",
  title: "Try a sample family plan",
  audience: ["adult"],
  jobToBeDone: "Try a made-up household plan and see which routes are included in this build.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "A fictional next-action example and the current route configuration.",
  limitations: ["The example runs with fictional choices and device details. Hosted availability and testing require separate evidence."],
  sourceIds: [],
  // Withdrawn 21 Dec 2026 (focused release): replaced by household-home (KW001), as its sample-household mode.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW001"],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
