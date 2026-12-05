import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW124",
  slug: "help-handshake",
  title: "Help Handshake",
  audience: ["adult"],
  jobToBeDone: "Agree a phrase for asking for help and rehearse how an adult will respond.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Uses a chosen generic phrase and a separate adult rehearsal.",
  limitations: ["The card is a conversation cue. The page provides no alerts, monitoring or promise of secrecy."],
  sourceIds: ["h11-nspcc-conversations", "h11-esafety-agreements"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
