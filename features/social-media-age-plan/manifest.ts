import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW136",
  slug: "social-media-age-plan",
  title: "Social media at 16: your family plan",
  audience: ["adult"],
  jobToBeDone: "Pick each child’s age and apps. You’ll get a short plan with dates, so nothing has to be sorted out in a rush.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Dated marks made by the adult against steps built from the draft rules and official guidance.",
  limitations: [
    "This is general information for UK families, not legal advice.",
    "We can’t see your child’s accounts, and we can’t tell you what any app will decide.",
    "Your choices stay in this browser. We don’t ask for a name or a birthday.",
  ],
  sourceIds: [
    "draft-regulations", "explanatory-memorandum", "government-announcement", "parliament-timeline",
    "ofcom-consultation", "kids-online-safety-changes", "kids-online-safety-parents", "kids-online-safety-young-people",
    "government-fact-sheet",
  ],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
  searchTerms: ["under 16", "social media age", "26 May 2027", "age checks", "existing accounts", "turning 16"],
} satisfies CapabilityManifest;
