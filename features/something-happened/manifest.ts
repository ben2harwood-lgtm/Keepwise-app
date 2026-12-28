import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW077",
  slug: "something-happened",
  title: "Something’s happened",
  audience: ["adult"],
  jobToBeDone: "Get step-by-step help if money went to a scammer, a phone is missing, someone got into an account, or a child is being bullied online, has had a picture shared or has spent money without asking.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The adult ticks steps and types dates and reference numbers. We estimate when to follow up using published time limits. Others are the ones the adult was given.",
  limitations: [
    "This covers six kinds of problem: a scam where money was sent, a lost or stolen phone, someone getting into an account, a child being bullied online, a picture of a child being shared, and a child spending money without asking. For anything else, use the emergency signpost.",
    "KeepWise can’t contact your bank, the police or a school for you, and can’t see what they decide.",
    "We estimate when to follow up using published time limits. Your bank’s deadline may be earlier, so ask which date applies. Other response times vary, so check the organisation’s published times and ask when you should hear back. We label any date we suggest ourselves.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
