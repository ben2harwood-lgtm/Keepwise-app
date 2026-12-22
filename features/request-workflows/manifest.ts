import type { CapabilityManifest } from "../../contracts/capability";

export const manifest = {
  id: "KW012",
  slug: "request-workflows",
  title: "Check a request",
  audience: ["adult"],
  jobToBeDone: "Work out what you are being asked to do and find an independent way to check it.",
  applicability: [{ platform: "web", versions: [], locales: ["en-GB"], region: "GB" }],
  mode: "guide",
  requiredPermissions: [],
  evidenceMethod: "Guidance follows predefined options you select.",
  limitations: [
    "The guide makes no calls, sends nothing and keeps no record of your choices.",
    "It cannot confirm who sent a request, who owns a bank account or whether an offer will be fulfilled.",
  ],
  sourceIds: [
    "h3-companies-house",
    "h3-ncsc-shopping",
    "h3-trading-standards-price",
    "h3-take-five-purchase",
    "h3-take-five-invoice",
    "h3-take-five-impersonation",
    "h3-report-fraud-recruitment",
    "h3-report-fraud-rental",
    "h3-fca-firm-checker",
  ],
  // Withdrawn 21 Dec 2026 (focused release): replaced by request-check (held), as its how-to-check-it step.
  reviewStatus: "withdrawn",
  release: "dark",
  dependencies: [],
  supportOwner: "Editorial",
} satisfies CapabilityManifest;
