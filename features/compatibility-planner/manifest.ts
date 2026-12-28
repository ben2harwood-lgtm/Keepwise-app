import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW111",
  slug: "compatibility-planner",
  title: "Chromebook updates and filter planner",
  audience: ["adult"],
  jobToBeDone: "See until when Google lists automatic updates for your Chromebook, and compare its account controls with a home-network filter using your own cost estimates.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The planner combines Google's and Cloudflare's documentation, read on 28 December 2026, with device, network and cost choices made in the browser.",
  limitations: [
    "Update dates cover four Acer Chromebook model families listed by Google. For any other device the date stays unknown.",
    "It reads Google’s and Cloudflare’s own documentation only. No device, account, router or subscription is inspected or changed.",
    "Costs are your estimates. No prices are looked up and nothing is bought.",
  ],
  sourceIds: ["t12-chromeos-update-policy", "t12-chromeos-update-schedule", "t12-chromeos-extended-updates", "t12-chromebook-extended-updates-help", "t12-google-family-link", "t12-cloudflare-router", "t12-cloudflare-resolver"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Editorial",
  searchTerms: ["Chromebook", "updates", "update schedule", "device support", "filter", "Family Link", "router", "cost"],
} satisfies CapabilityManifest;
