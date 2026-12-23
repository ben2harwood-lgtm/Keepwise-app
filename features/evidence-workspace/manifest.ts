import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW019",
  slug: "evidence-workspace",
  title: "Evidence workspace",
  audience: ["adult"],
  jobToBeDone: "Read embedded credentials in a JPEG, trace a fictional post, compare sources and practise checking an AI answer.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Local JPEG file-binding and signature checks, plus authored practice and fictional source comparison.",
  limitations: [
    "The reader handles one JPEG up to 8 MiB at a time. A local result describes the embedded record and its relationship to those bytes.",
    "Signer trust, current revocation status, external records and media claims require separate evidence.",
    "The other exercises use fictional examples and stay on this page.",
  ],
  sourceIds: ["t7-c2pa-explainer", "t7-google-image-search"],
  // Held 21 Dec: the bundled @contentauth/c2pa-web licence and third-party notice check is not done.
  reviewStatus: "held",
  release: "dark",
  dependencies: [],
  supportOwner: "Editorial",
  searchTerms: ["claim", "evidence", "source tracing", "content credentials", "provenance", "AI answers"],
} satisfies CapabilityManifest;
