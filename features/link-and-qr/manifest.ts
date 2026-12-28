import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW009",
  slug: "link-and-qr",
  title: "Link and QR preview",
  audience: ["adult"],
  jobToBeDone: "Check where a link or QR code goes, before anyone opens it.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"] }],
  mode: "observed-test",
  requiredPermissions: [],
  evidenceMethod: "Reads image pixels and address text locally in this browser.",
  limitations: [
    "Shows one code from a supported image. The image and result are held on this page.",
    "Address structure cannot establish who owns a site, what it does or where it might redirect.",
  ],
  sourceIds: ["SRC-04-QR-PREVIEW", "SRC-04-QR", "SRC-04-URI"],
  reviewStatus: "draft",
  release: "dark",
  realInformation: true,
  dependencies: [],
  supportOwner: "KeepWise",
} satisfies CapabilityManifest;
