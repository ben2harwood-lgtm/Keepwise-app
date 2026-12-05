/**
 * Draft internal data model for the AI Safety Course Stay Current stream.
 *
 * This file is intentionally NOT wired into a public route, email sender, or
 * briefing composer. It defines the review-gated workflow only.
 *
 * Guardrails:
 * - candidate updates are internal;
 * - parent-facing publication requires source IDs, claim IDs, owner, date checked,
 *   and review decision;
 * - route/legal/safeguarding updates require the relevant human review;
 * - no automatic customer send.
 */

export const UPDATE_STREAM_REVIEW_STATUS =
  "draft_internal_workflow_not_public" as const;

export type UpdateStatus =
  | "candidate"
  | "source_checked"
  | "needs_legal_review"
  | "needs_safeguarding_review"
  | "approved"
  | "published"
  | "corrected"
  | "retired";

export type ChangeType =
  | "route"
  | "legal"
  | "safeguarding"
  | "platform"
  | "schoolwork"
  | "policy"
  | "course_wording"
  | "asset_wording"
  | "briefing";

export type ReviewRequirement =
  | "source_only"
  | "founder_wording"
  | "legal"
  | "safeguarding"
  | "legal_and_safeguarding";

export interface UpdateStatusRule {
  status: UpdateStatus;
  parentFacing: boolean;
  meaning: string;
}

export interface ChangeTypeRule {
  changeType: ChangeType;
  minimumReview: ReviewRequirement;
  notes: string;
}

export interface UpdateBacklogItem {
  id: string;
  topic: string;
  changeTypes: ChangeType[];
  reviewRequired: ReviewRequirement;
  affectedClaimIds: string[];
  affectedAssets: string[];
  status: "candidate";
}

export const updateStatusRules: UpdateStatusRule[] = [
  {
    status: "candidate",
    parentFacing: false,
    meaning: "Possible change noticed; source re-check has not completed.",
  },
  {
    status: "source_checked",
    parentFacing: false,
    meaning: "Named reviewer checked source(s), but wording is not approved.",
  },
  {
    status: "needs_legal_review",
    parentFacing: false,
    meaning: "Legal wording, law/policy interpretation, or image-risk wording needs review.",
  },
  {
    status: "needs_safeguarding_review",
    parentFacing: false,
    meaning: "Route, harm, school, or child-safety wording needs safeguarding review.",
  },
  {
    status: "approved",
    parentFacing: true,
    meaning: "Human review gates are complete and parent-facing wording may publish.",
  },
  {
    status: "published",
    parentFacing: true,
    meaning: "Update has been added to a page, briefing, asset, module, or email.",
  },
  {
    status: "corrected",
    parentFacing: true,
    meaning: "Published update was corrected and the correction is retained.",
  },
  {
    status: "retired",
    parentFacing: false,
    meaning: "Update is no longer current or has been superseded.",
  },
];

export const changeTypeRules: ChangeTypeRule[] = [
  {
    changeType: "route",
    minimumReview: "safeguarding",
    notes:
      "CEOP, Report Remove, Childline, NSPCC, police, Report Fraud, and school DSL wording need safeguarding review; image/offence wording may also need legal review.",
  },
  {
    changeType: "legal",
    minimumReview: "legal",
    notes:
      "Law, duties, offences, exam malpractice, and policy interpretation need legal review before publication.",
  },
  {
    changeType: "safeguarding",
    minimumReview: "safeguarding",
    notes:
      "Contact pressure, coercion, self-harm, eating-disorder, sexual content, threat, and school response wording need safeguarding review.",
  },
  {
    changeType: "platform",
    minimumReview: "source_only",
    notes:
      "Setting paths, feature rollouts, and account types require current source check; add safeguarding review if harm or route wording changes.",
  },
  {
    changeType: "schoolwork",
    minimumReview: "source_only",
    notes:
      "JCQ, DfE, school-policy baseline, and assessment wording require current source check and wording review as needed.",
  },
  {
    changeType: "policy",
    minimumReview: "source_only",
    notes:
      "Government or regulator policy statements require source check and may need legal review if course wording interprets duties.",
  },
  {
    changeType: "course_wording",
    minimumReview: "founder_wording",
    notes: "Module script wording follows the highest review level of the affected claims.",
  },
  {
    changeType: "asset_wording",
    minimumReview: "founder_wording",
    notes: "Worksheet/card wording follows the highest review level of the affected claims.",
  },
  {
    changeType: "briefing",
    minimumReview: "founder_wording",
    notes:
      "Monthly briefing requires human editorial review; add legal or safeguarding review if sensitive wording changes.",
  },
];

export const updateBacklog: UpdateBacklogItem[] = [
  {
    id: "SCU-BACKLOG-001",
    topic: "Under-18 image-risk routes and Report Remove eligibility",
    changeTypes: ["route", "legal", "safeguarding"],
    reviewRequired: "legal_and_safeguarding",
    affectedClaimIds: ["SMI-002", "SMI-006", "RTE-003", "RTE-007", "GAP-015"],
    affectedAssets: ["Synthetic-media rules card", "Incident-routing card", "Scenario Trainer"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-002",
    topic: "CEOP route scope and wording",
    changeTypes: ["route", "safeguarding"],
    reviewRequired: "safeguarding",
    affectedClaimIds: ["RTE-002", "RTE-007"],
    affectedAssets: ["Incident-routing card", "Module 7", "Scenario Trainer"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-003",
    topic: "Report Fraud and Police Scotland routing",
    changeTypes: ["route"],
    reviewRequired: "safeguarding",
    affectedClaimIds: ["RTE-005", "SCF-001", "SCF-004"],
    affectedAssets: ["Contact and scams pause card", "Incident-routing card", "Module 7"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-004",
    topic: "DfE product-safety guidance title, URL, and status",
    changeTypes: ["policy"],
    reviewRequired: "source_only",
    affectedClaimIds: ["AIC-001", "PRI-003", "ORW-002", "RTE-008"],
    affectedAssets: ["Claim Register", "Module scripts", "Tool specs"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-005",
    topic: "Current JCQ AI-in-assessments guidance",
    changeTypes: ["schoolwork"],
    reviewRequired: "source_only",
    affectedClaimIds: ["ORW-003", "VBT-002", "GAP-010"],
    affectedAssets: ["Schoolwork Ask-First sheet", "Module 5", "Readiness Self-Check"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-006",
    topic: "Ofcom child-protection duties and codes",
    changeTypes: ["legal", "policy"],
    reviewRequired: "legal",
    affectedClaimIds: ["HCM-002", "RTE-008"],
    affectedAssets: ["What's changing page", "Module 7", "Stay Current briefing"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-007",
    topic: "Platform AI companion or chatbot age restrictions",
    changeTypes: ["platform", "safeguarding"],
    reviewRequired: "safeguarding",
    affectedClaimIds: ["AIC-001", "AIC-003", "AIC-005", "GAP-006"],
    affectedAssets: ["Module 3", "Tool, Not Person script", "Stay Current briefing"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-008",
    topic: "Platform-specific AI privacy and retention setting changes",
    changeTypes: ["platform"],
    reviewRequired: "source_only",
    affectedClaimIds: ["PRI-001", "PRI-004", "GAP-006", "GAP-008"],
    affectedAssets: ["Private Stays Private card", "Module 2", "Stay Current briefing"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-009",
    topic: "Synthetic-media tool or law changes",
    changeTypes: ["legal", "safeguarding"],
    reviewRequired: "legal_and_safeguarding",
    affectedClaimIds: ["SMI-002", "SMI-003", "SMI-004", "GAP-003"],
    affectedAssets: ["Module 6", "Synthetic-media rules card", "Scenario Trainer"],
    status: "candidate",
  },
  {
    id: "SCU-BACKLOG-010",
    topic: "School DSL wording and current KCSIE edition",
    changeTypes: ["safeguarding", "schoolwork"],
    reviewRequired: "safeguarding",
    affectedClaimIds: ["RTE-006", "RTE-008"],
    affectedAssets: ["Incident-routing card", "Module 7", "Readiness Self-Check"],
    status: "candidate",
  },
];

export const updateStreamPublicationRule =
  "Only approved or published updates may be used in parent-facing pages, briefings, assets, or emails. Candidate updates remain internal.";
