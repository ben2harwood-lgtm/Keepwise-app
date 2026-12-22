import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW077",
  slug: "something-happened",
  title: "Something’s happened",
  audience: ["adult"],
  jobToBeDone: "Take it one step at a time after a scam where money was sent, from the first call to the last loose end.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The adult ticks steps and types dates and reference numbers. Chase dates are counted from published time limits.",
  limitations: [
    "This covers one kind of problem: a scam where money was sent. For anything else, use the emergency signpost.",
    "KeepWise can’t contact your bank or the police for you, and can’t see what they decide.",
    "The dates are the latest the published rules normally allow. Your bank may tell you a different date.",
  ],
  sourceIds: ["preview-only"], // PREVIEW ONLY: never merge (enabled needs a source id; this one has none)
  reviewStatus: "published", // PREVIEW ONLY: never merge
  release: "enabled", // PREVIEW ONLY: never merge
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
