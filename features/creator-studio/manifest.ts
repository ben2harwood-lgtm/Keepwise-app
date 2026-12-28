import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW118",
  slug: "creator-studio",
  title: "Creator Studio",
  audience: ["adult"],
  jobToBeDone: "Rehearse, as a parent or carer, how a child’s project could be shared, and make a copy for the audience you choose.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "A simulated audience view shows visible details. The exported PNG passes the local photo cleaner's format checks.",
  limitations: ["The audience view is a rehearsal. There is no post, comment, sponsorship or report sent."],
  sourceIds: ["h17-asa-disclosure"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: ["KW037"],
  supportOwner: "Household programme",
} satisfies CapabilityManifest;
