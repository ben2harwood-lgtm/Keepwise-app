import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW119",
  slug: "first-earnings-lab",
  title: "First Earnings Lab",
  audience: ["adult", "teen"],
  jobToBeDone: "Practise what to check before responding to fictional jobs, gigs and marketplace offers.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "The story gives feedback on what was checked and what remains uncertain.",
  limitations: ["Checks in the story cannot establish whether a real opportunity is genuine."],
  sourceIds: ["h17-recruitment","h17-money-muling","h17-payment-change"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household programme",
} satisfies CapabilityManifest;
