import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW069",
  slug: "ask-trusted-person",
  title: "Ask a trusted person",
  audience: ["adult"],
  jobToBeDone: "Preview one generic request before downloading it for yourself.",
  applicability: [{"platform": "web", "versions": [], "locales": ["en-GB"]}],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "Builds a plain-text preview from one selected template.",
  limitations: ["The download contains only the selected template. It goes to this device."],
  sourceIds: ["h11-nspcc-conversations"],
  // Withdrawn 21 Dec 2026 (focused release): replaced by help-handshake (held), as its copy-the-phrase step.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: ["KW070"],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
