import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW061",
  slug: "household-coordination",
  title: "Household coordination",
  audience: ["adult"],
  jobToBeDone: "Agree on household rules, choose who does what and plan a short review.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Displays choices and local dates recorded by the adult using this browser.",
  limitations: ["Roles organise responsibilities in this browser. They grant no account or device access."],
  sourceIds: ["SRC-01-NSPCC-TALK", "SRC-01-NCSC"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW001", "KW006"],
  supportOwner: "Household programme",
  searchTerms: ["agreement", "household roles", "family review", "carer", "two homes", "checking card"],
} satisfies CapabilityManifest;
