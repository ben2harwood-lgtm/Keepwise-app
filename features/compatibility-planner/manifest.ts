import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW111",
  slug: "compatibility-planner",
  title: "Compatibility and device support",
  audience: ["adult"],
  jobToBeDone: "Compare device and home-network options using your own assumptions, and track when your devices are due to stop receiving automatic updates.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "self-reported",
  requiredPermissions: [],
  evidenceMethod: "The planner combines fixed draft provider facts with device, network and cost choices made in the browser.",
  limitations: [
    "The tracker covers four listed Chromebook models. Other models stay unknown.",
    "Draft source notes await independent review. No device, account, router or subscription is inspected or changed.",
    "Costs are your estimates. No prices are looked up and nothing is bought.",
  ],
  sourceIds: ["t12-chromeos-update-policy", "t12-chromeos-update-schedule", "t12-chromeos-extended-updates", "t12-google-family-link", "t12-cloudflare-router", "t12-cloudflare-resolver"],
  reviewStatus: "draft",
  release: "dark",
  dependencies: [],
  supportOwner: "Editorial",
  searchTerms: ["compatibility", "device support", "updates", "Chromebook", "subscription", "cost"],
} satisfies CapabilityManifest;
