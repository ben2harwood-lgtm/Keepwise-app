/**
 * Draft static data for the AI Safety Course Readiness Self-Check.
 *
 * This file is intentionally NOT wired into a public route or the library hub.
 * It is a navigation tool only: selections in, module/asset suggestion out, and
 * route-out if something is already happening.
 *
 * Guardrails:
 * - no additive points;
 * - no child profile;
 * - no free-text incident input;
 * - no uploads or child content;
 * - no storage, AI judgement, diagnosis, or verdict engine.
 */

export const SELF_CHECK_REVIEW_STATUS =
  "draft_needs_wording_and_safeguarding_review" as const;

export type SelfCheckQuestionKind = "age" | "rule" | "worry" | "asset" | "live";

export interface SelfCheckOption {
  id: string;
  label: string;
  moduleId?: string;
  assetId?: string;
  scenarioFamily?: string;
  liveRouteId?: string;
}

export interface SelfCheckQuestion {
  id: string;
  kind: SelfCheckQuestionKind;
  prompt: string;
  options: SelfCheckOption[];
}

export interface SelfCheckModule {
  id: string;
  title: string;
  claimIds: string[];
}

export interface SelfCheckAsset {
  id: string;
  title: string;
  claimIds: string[];
}

export interface SelfCheckLiveRoute {
  id: string;
  title: string;
  result: string;
  claimIds: string[];
  imageCarveout?: boolean;
}

export const selfCheckModules: SelfCheckModule[] = [
  {
    id: "module-private",
    title: "Module 2: Private Stays Private",
    claimIds: ["PRI-001", "PRI-002", "PRI-004"],
  },
  {
    id: "module-tool-not-person",
    title: "Module 3: Tool, Not Person",
    claimIds: ["AIC-001", "AIC-003", "HAW-002"],
  },
  {
    id: "module-verify",
    title: "Module 4: Verify Before Trust",
    claimIds: ["VBT-001", "VBT-002", "HCM-004"],
  },
  {
    id: "module-schoolwork",
    title: "Module 5: Schoolwork Boundaries",
    claimIds: ["ORW-001", "ORW-003", "VBT-002"],
  },
  {
    id: "module-media",
    title: "Module 6: Synthetic Media, Consent, And Image Risk",
    claimIds: ["SMI-001", "SMI-002", "SMI-004", "SMI-006"],
  },
  {
    id: "module-pressure",
    title: "Module 7: Contact, Pressure, Scams, And Routing",
    claimIds: ["GRM-001", "GRM-003", "SCF-001", "SCF-003"],
  },
];

export const selfCheckAssets: SelfCheckAsset[] = [
  {
    id: "asset-agreement",
    title: "Family AI Safety Agreement",
    claimIds: ["PRI-002", "VBT-001", "AIC-005", "RTE-007"],
  },
  {
    id: "asset-private",
    title: "Private Stays Private card",
    claimIds: ["PRI-001", "PRI-002"],
  },
  {
    id: "asset-tool-not-person",
    title: "Tool, Not Person script",
    claimIds: ["AIC-001", "AIC-003", "HAW-002"],
  },
  {
    id: "asset-verify",
    title: "Verify Before Trust sheet",
    claimIds: ["VBT-001", "VBT-002", "HCM-004"],
  },
  {
    id: "asset-schoolwork",
    title: "Schoolwork Ask-First sheet",
    claimIds: ["ORW-001", "ORW-003", "VBT-002"],
  },
  {
    id: "asset-media",
    title: "Synthetic-media rules card",
    claimIds: ["SMI-001", "SMI-002", "SMI-004", "SMI-006"],
  },
  {
    id: "asset-pressure",
    title: "Contact and scams pause card",
    claimIds: ["GRM-001", "SCF-001", "SCF-003"],
  },
  {
    id: "asset-routing",
    title: "Incident-routing card",
    claimIds: ["RTE-001", "RTE-002", "RTE-003", "RTE-004", "RTE-005", "RTE-006"],
  },
];

export const selfCheckLiveRoutes: SelfCheckLiveRoute[] = [
  {
    id: "route-none",
    title: "Planning ahead",
    result: "Continue to the module and asset suggestion.",
    claimIds: [],
  },
  {
    id: "route-danger",
    title: "Immediate danger",
    result: "End the self-check. Use the emergency signpost and the 999 route.",
    claimIds: ["RTE-001"],
  },
  {
    id: "route-sexual-coercion-image",
    title: "Sexual contact, coercion, image pressure, or online sexual abuse",
    result:
      "End the self-check. Use CEOP, Report Remove/IWF/Childline where eligible, school DSL, or police routing as appropriate.",
    claimIds: ["RTE-002", "RTE-003", "RTE-006", "GAP-015"],
    imageCarveout: true,
  },
  {
    id: "route-fraud",
    title: "Fraud, money, codes, or account access",
    result:
      "End the self-check. Use Report Fraud in England, Wales and Northern Ireland, Police Scotland 101 in Scotland, bank/platform routes, or 999 if immediate danger.",
    claimIds: ["RTE-001", "RTE-005"],
  },
  {
    id: "route-school",
    title: "School-linked or peer-linked concern",
    result:
      "End the self-check. Use the school DSL or equivalent route, plus emergency or specialist routes if urgent, sexual, or coercive.",
    claimIds: ["RTE-006", "RTE-007"],
  },
  {
    id: "route-wellbeing",
    title: "Wellbeing or harmful content concern",
    result:
      "End the self-check. Use Childline, NSPCC, school DSL, platform report, police, or 999 depending urgency and facts.",
    claimIds: ["RTE-001", "RTE-004", "RTE-006", "RTE-007"],
  },
];

export const selfCheckQuestions: SelfCheckQuestion[] = [
  {
    id: "SELF-AGE",
    kind: "age",
    prompt: "Which age band are you planning for?",
    options: [
      { id: "age-9-11", label: "9-11" },
      { id: "age-12-14", label: "12-14" },
      { id: "age-15-17", label: "15-17" },
    ],
  },
  {
    id: "SELF-RULE",
    kind: "rule",
    prompt: "Which household rule do you most want to settle this week?",
    options: [
      {
        id: "rule-private",
        label: "Private stays private",
        moduleId: "module-private",
        assetId: "asset-private",
      },
      {
        id: "rule-tool-not-person",
        label: "Tool, not person",
        moduleId: "module-tool-not-person",
        assetId: "asset-tool-not-person",
      },
      {
        id: "rule-verify",
        label: "Verify before trust",
        moduleId: "module-verify",
        assetId: "asset-verify",
      },
      {
        id: "rule-schoolwork",
        label: "Schoolwork ask-first",
        moduleId: "module-schoolwork",
        assetId: "asset-schoolwork",
      },
      {
        id: "rule-media",
        label: "Image and media boundaries",
        moduleId: "module-media",
        assetId: "asset-media",
      },
      {
        id: "rule-pressure",
        label: "Contact, pressure and scams",
        moduleId: "module-pressure",
        assetId: "asset-pressure",
      },
    ],
  },
  {
    id: "SELF-WORRY",
    kind: "worry",
    prompt: "Which situation do you feel least ready to explain calmly?",
    options: [
      {
        id: "worry-homework",
        label: "AI homework answer",
        moduleId: "module-verify",
        scenarioFamily: "Confident AI answer",
      },
      {
        id: "worry-privacy",
        label: "Chatbot privacy",
        moduleId: "module-private",
        scenarioFamily: "Private disclosure into chatbot",
      },
      {
        id: "worry-companion",
        label: "AI companion use",
        moduleId: "module-tool-not-person",
        scenarioFamily: "Companion-style attachment",
      },
      {
        id: "worry-media",
        label: "Fake image or voice",
        moduleId: "module-media",
        scenarioFamily: "Convincing generated media",
      },
      {
        id: "worry-contact",
        label: "Unknown contact pressure",
        moduleId: "module-pressure",
        scenarioFamily: "Move-apps secrecy pressure",
      },
      {
        id: "worry-money",
        label: "Urgent money or code request",
        moduleId: "module-pressure",
        scenarioFamily: "Urgent money or code request",
      },
      {
        id: "worry-content",
        label: "Upsetting content",
        moduleId: "module-pressure",
        scenarioFamily: "Upsetting or harmful content",
      },
    ],
  },
  {
    id: "SELF-ASSET",
    kind: "asset",
    prompt: "Which asset would help you finish the next conversation?",
    options: selfCheckAssets.map((asset) => ({
      id: asset.id,
      label: asset.title,
      assetId: asset.id,
    })),
  },
  {
    id: "SELF-LIVE",
    kind: "live",
    prompt: "Is something already happening now?",
    options: [
      {
        id: "live-no",
        label: "No, I am planning ahead",
        liveRouteId: "route-none",
      },
      {
        id: "live-danger",
        label: "Yes, there may be immediate danger",
        liveRouteId: "route-danger",
      },
      {
        id: "live-sexual-coercion-image",
        label:
          "Yes, this involves sexual contact, coercion, image pressure, or online sexual abuse",
        liveRouteId: "route-sexual-coercion-image",
      },
      {
        id: "live-fraud",
        label: "Yes, this involves fraud, money, codes, or account access",
        liveRouteId: "route-fraud",
      },
      {
        id: "live-school",
        label: "Yes, this is school-linked or peer-linked",
        liveRouteId: "route-school",
      },
      {
        id: "live-wellbeing",
        label: "Yes, I am worried about wellbeing or harmful content",
        liveRouteId: "route-wellbeing",
      },
    ],
  },
];

export const selfCheckPlanningResultTemplate =
  "Start with {primary_module}. It matches the household rule you want to settle this week: {selected_rule}. Print or complete {primary_asset}, then use {support_module_or_scenario} if you want a practice example before the conversation.";

export const selfCheckRouteOutTemplate =
  "Stop the self-check and use the routing page. This tool does not ask follow-up questions about live situations.";

export const selfCheckImageCarveout =
  "Do not save, screenshot, copy, download, forward, or ask a child to resend suspected nude or sexual images of under-18s.";

export const selfCheckFooter =
  "This self-check is for education and planning. It does not assess a child, judge a live situation, monitor anyone, or guarantee outcomes. If something is happening now, stop using the self-check and use the emergency signpost.";
