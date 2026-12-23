import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW077",
  slug: "something-happened",
  title: "Something’s happened",
  audience: ["adult"],
  jobToBeDone: "Take it one step at a time after a scam, a lost phone, a hacked account, online bullying, a shared picture or surprise spending, from the first call to the last loose end.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The adult ticks steps and types dates and reference numbers. Bank chase dates are counted from published time limits. Others are the ones the adult was given.",
  limitations: [
    "This covers six kinds of problem: a scam where money was sent, a lost or stolen phone, someone getting into an account, a child being bullied online, a picture of a child being shared, and a child spending money without asking. For anything else, use the emergency signpost.",
    "KeepWise can’t contact your bank, the police or a school for you, and can’t see what they decide.",
    "Bank dates are the latest the published rules normally allow. Your bank may tell you a different date. There’s no set date for a school, a shop or an online service to answer, so ask for one.",
  ],
  sourceIds: ["preview-only"], // PREVIEW ONLY: never merge (enabled needs a source id; this one has none)
  reviewStatus: "published", // PREVIEW ONLY: never merge
  release: "enabled", // PREVIEW ONLY: never merge
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
