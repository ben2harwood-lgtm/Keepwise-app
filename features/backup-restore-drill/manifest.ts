import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW108",
  slug: "backup-restore-drill",
  title: "Backup restore drill",
  audience: ["adult"],
  jobToBeDone: "Practise getting one harmless sample file back from your backup.",
  applicability: [{ platform: "web", versions: ["1"], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Compare a selected file and the original generated sample's SHA-256 hash in the browser.",
  limitations: [
    "A match applies to this sample at the time of comparison.",
    "You describe where the selected copy came from. The rest of your backup and the route used to restore it are outside this check.",
  ],
  sourceIds: ["SRC-15-NCSC-BACKUP", "SRC-15-APPLE-RESTORE"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Household resilience",
  searchTerms: ["backup", "restore", "sample file", "recovery"],
} satisfies CapabilityManifest;
