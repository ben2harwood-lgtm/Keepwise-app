import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW070",
  slug: "help-without-taking-over",
  title: "Help without taking over",
  audience: ["adult"],
  jobToBeDone: "Rehearse ways to help while the person doing the task stays in charge.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Shows paired actions and rehearses one fictional choice.",
  limitations: ["The exercise has no connected accounts or shared progress."],
  sourceIds: ["h11-nspcc-conversations"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
