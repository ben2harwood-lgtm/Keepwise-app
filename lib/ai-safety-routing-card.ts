/**
 * Draft static data for the AI Safety Course routing card.
 *
 * This file is intentionally NOT wired into a printable public page. It is
 * route-only reference data, held in draft until human route re-check and
 * legal/safeguarding review are complete.
 *
 * Guardrails:
 * - signpost only;
 * - no incident-detail fields;
 * - no uploads or real child content;
 * - no AI judgement or triage engine;
 * - printReady remains false until all route checks are complete.
 */

export const ROUTING_CARD_REVIEW_STATUS =
  "draft_needs_route_recheck_and_human_review" as const;

export type RoutingCardReviewStatus =
  | "needs_safeguarding_review"
  | "needs_legal_and_safeguarding_review"
  | "needs_source_and_safeguarding_review";

export interface RoutingCardEntry {
  routeId: string;
  concernType: string;
  cardWording: string;
  claimIds: string[];
  sourceIds: string[];
  reviewStatus: RoutingCardReviewStatus;
  lastChecked: "";
  reviewer: "";
  printReady: false;
  imageCarveout?: boolean;
}

export const routingCardIntro =
  "If something is already happening, stop the course and use the right route. This card is a signpost, not advice on a live case.";

export const routingCardImageCarveout =
  "For suspected nude or sexual images of under-18s: do not save, screenshot, copy, download, forward, or ask anyone to resend. Use the relevant route instead.";

export const routingCardEntries: RoutingCardEntry[] = [
  {
    routeId: "ROUTE-001",
    concernType: "Immediate danger or crime in progress",
    cardWording:
      "If there is immediate danger or a crime in progress, use 999. Non-emergency police contact is 101.",
    claimIds: ["RTE-001"],
    sourceIds: ["S12"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-002",
    concernType: "Online sexual abuse, grooming, or online sexual communication with a child",
    cardWording:
      "Use CEOP for online sexual abuse, grooming, or online sexual communication with a child. CEOP is not the route for every online harm.",
    claimIds: ["RTE-002"],
    sourceIds: ["S08"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-003",
    concernType: "Nude images of under-18s shared online",
    cardWording:
      "Use the under-18 Report Remove route where eligible. Re-check eligibility, now-18+ routes, and IWF/Childline wording before publication.",
    claimIds: ["RTE-003", "SMI-002", "SMI-006", "GAP-015"],
    sourceIds: ["S09", "S10", "S19", "S20"],
    reviewStatus: "needs_legal_and_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
    imageCarveout: true,
  },
  {
    routeId: "ROUTE-004",
    concernType: "A child wants confidential support",
    cardWording: "Childline is the route for a child who wants confidential support.",
    claimIds: ["RTE-004"],
    sourceIds: ["S10"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-005",
    concernType: "Adult worried about a child",
    cardWording: "NSPCC helpline is the route for an adult worried about a child.",
    claimIds: ["RTE-004"],
    sourceIds: ["S11"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-006",
    concernType: "Fraud or cyber-crime",
    cardWording:
      "Report Fraud is the route in England, Wales, and Northern Ireland; Police Scotland 101 is the route in Scotland unless there is immediate danger.",
    claimIds: ["RTE-005"],
    sourceIds: ["S14", "S12"],
    reviewStatus: "needs_source_and_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-007",
    concernType: "School-linked or peer-community safeguarding concern",
    cardWording:
      "Use the school's Designated Safeguarding Lead or equivalent safeguarding route for school-linked or peer-community concerns.",
    claimIds: ["RTE-006"],
    sourceIds: ["S18"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
  {
    routeId: "ROUTE-008",
    concernType: "Harmful content, wellbeing concern, threats, or coercion",
    cardWording:
      "Stop the interaction and use qualified support or emergency routes depending urgency and facts.",
    claimIds: ["HCM-003", "HCM-005", "RTE-007"],
    sourceIds: ["S07", "S11", "S12", "S18"],
    reviewStatus: "needs_safeguarding_review",
    lastChecked: "",
    reviewer: "",
    printReady: false,
  },
];

export const routingCardBackNotes = [
  "Reassure first; avoid blame.",
  "Do not ask a child to resend suspected nude or sexual images.",
  "Do not use AI to judge a real message, image, or live concern.",
  "For non-image material only, note what can safely be noted without copying illegal or harmful material; this wording requires review before publication.",
  "If unsure and the concern is serious, use a qualified route rather than the course.",
];
