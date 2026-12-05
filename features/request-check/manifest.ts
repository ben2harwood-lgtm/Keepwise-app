import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW007",
  slug: "request-check",
  title: "Check a request in a message",
  audience: ["adult"],
  jobToBeDone: "Inspect a request in English message text you choose and decide how to check it independently.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Matches selected text against bundled rules in the browser and identifies the exact words matched.",
  limitations: [
    "English plain text only, up to 8,000 characters.",
    "The checker cannot establish who sent the message or what actually happened.",
  ],
  sourceIds: [],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
