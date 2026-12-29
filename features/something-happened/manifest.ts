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
  evidenceMethod: "The adult ticks steps and types dates and reference numbers. We use published time limits, dates the adult was given and our own suggested follow-up dates. We label our suggestions.",
  limitations: [
    "This covers six kinds of problem: a scam where money was sent, a lost or stolen phone, someone getting into an account, a child being bullied online, a picture of a child being shared, and a child spending money without asking. For anything else, use the emergency signpost.",
    "KeepWise can’t contact your bank, the police or a school for you, and can’t see what they decide.",
    "We estimate when to follow up using published time limits. Your bank’s deadline may be earlier, so ask which date applies. Other response times vary, so check the organisation’s published times and ask when you should hear back. We label any date we suggest ourselves.",
  ],
  /** The pages listed at the end of the six plans. Each has a record in content/sources/something-happened/. */
  sourceIds: [
    "sh-psr-scam-refunds", "sh-fca-unauthorised-payments", "sh-ombudsman-how-to-complain", "sh-stop-think-fraud-support",
    "sh-internet-matters-child-scammed", "sh-ncsc-hacked-account", "sh-stop-think-fraud-hacked", "sh-report-fraud-hacking",
    "sh-police-scotland-hacked", "sh-apple-lost-iphone", "sh-android-lost-phone", "sh-ofcom-lost-phone",
    "sh-citizens-advice-lost-phone", "sh-nspcc-bullying", "sh-childline-online-bullying", "sh-govuk-bullying",
    "sh-govuk-complain-school", "sh-wales-bullying", "sh-respectme-concern", "sh-education-ni-bullying",
    "sh-report-harmful-content", "sh-nspcc-nudes", "sh-college-of-policing-images", "sh-childline-report-remove",
    "sh-childline-after-report", "sh-ceop-nude-selfies", "sh-safer-internet-child-photo", "sh-apple-refund",
    "sh-google-play-refund", "sh-playstation-cancellation", "sh-nintendo-refund", "sh-roblox-charges",
    "sh-govuk-childrens-games", "sh-ombudsman-child-payments", "sh-govuk-consumer-advice",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
