/**
 * Diagnostic questionnaire data — ported from `01_Readiness_Report_System.md` §2.2
 * (spec §7.4). 25 structured questions, parent-answered, ~5–7 minutes.
 *
 * GUARDRAILS baked into the shape (spec §2 data guardrails, §9):
 * - NO child-identifiable fields AT ALL (the optional child-first-name question
 *   was REMOVED 2026-07-04 under the automated architecture — blueprint 99 §6,
 *   audit findings F5/F35: "we never ask for your child's name" is now true
 *   without exception). The only free-text is the final parent-worry box, which
 *   is `optional` + `pii` and carries the "no names/school/incident detail"
 *   notice. There is no DOB / school / screenshot / upload field anywhere —
 *   asserted by the no-child-PII test, which scans every `key` against `lib/pii.ts`.
 * - Child age is captured as a BAND only (Q1), never a date of birth.
 * - This is an "educational readiness" diagnostic — `01` §2.3 forbids the words
 *   diagnosis / risk score / danger score / safeguarding assessment / prediction.
 *
 * This file is DATA, not a scoring engine. Answers drive deterministic
 * block-assembly of a plan from per-block editor-published content (spec §7.5 as
 * rewritten); no model output reaches a customer plan.
 */

/** The six exposure domains (`01` §2.3). Each question feeds one or more. */
export type ExposureDomain =
  | "device-settings"
  | "contact-platform"
  | "image-location"
  | "threat-awareness"
  | "ai-exposure"
  | "family-readiness";

export type QuestionType =
  | "single" // pick one
  | "multi" // tick all that apply
  | "ageband" // pick one canonical age band (drives the plan's /library/age/[band])
  | "text"; // free text — only ever optional + pii

export interface QuestionnaireQuestion {
  /** Stable key — analytics + the no-child-PII test. NEVER name a child field. */
  key: string;
  /** Section label A–F from `01` §2.2. */
  section: "A" | "B" | "C" | "D" | "E" | "F";
  /** The question as shown to the parent. */
  q: string;
  type: QuestionType;
  /** Choice labels (for single/multi/ageband). Omitted for free text. */
  options?: string[];
  /** Exposure domains this answer feeds (`01` §2.3 mapping). */
  domains?: ExposureDomain[];
  /** True for the two skippable fields (Q3 name, Q25 free text). */
  optional?: boolean;
  /** True for the only fields that could carry identifying detail (Q3, Q25). */
  pii?: boolean;
  /** Extra notice rendered under the field (the free-text guardrail line). */
  notice?: string;
}

/** Canonical age bands — display label → band slug used in /library/age/[band]. */
export const AGE_BAND_OPTIONS: { label: string; band: string }[] = [
  { label: "5–10", band: "5-10" },
  { label: "11–12", band: "11-12" },
  { label: "13–14", band: "13-14" },
  { label: "15–16", band: "15-16" },
  { label: "17–18", band: "17-18" },
];

/** Map a Q1 display label back to its band slug (for the plan deep-link). */
export function bandSlugFromLabel(label: string): string | undefined {
  return AGE_BAND_OPTIONS.find((o) => o.label === label)?.band;
}

export const questionnaireQuestions: QuestionnaireQuestion[] = [
  // ── Section A — Household context (no child identifiers) ──
  {
    key: "age_band",
    section: "A",
    q: "Which age band is the child this report is about?",
    type: "ageband",
    options: AGE_BAND_OPTIONS.map((o) => o.label),
  },
  {
    key: "household_children",
    section: "A",
    q: "How many children in the household use connected devices?",
    type: "single",
    options: ["1", "2", "3+"],
  },
  // (Q3, the optional child first name, was removed 2026-07-04 — no
  //  child-identifiable data, no exceptions. Plans personalise by age band.)

  // ── Section B — Devices & access ──
  {
    key: "devices_used",
    section: "B",
    q: "What does the child use?",
    type: "multi",
    options: [
      "Own smartphone",
      "Shared phone/tablet",
      "Own laptop/PC",
      "Games console",
      "Smart TV/streaming",
      "VR headset",
      "Smartwatch",
    ],
    domains: ["device-settings"],
  },
  {
    key: "device_location",
    section: "B",
    q: "Where are devices mostly used?",
    type: "single",
    options: [
      "Anywhere incl. bedroom overnight",
      "Bedroom but not overnight",
      "Shared family spaces only",
    ],
    domains: ["device-settings"],
  },
  {
    key: "settings_setup",
    section: "B",
    q: "Who set up the device privacy/parental settings?",
    type: "single",
    options: [
      "No one / not sure",
      "Came as default",
      "I set them up",
      "We set them up together",
    ],
    domains: ["device-settings"],
  },

  // ── Section C — Platforms & messaging ──
  {
    key: "social_platforms",
    section: "C",
    q: "Which social/video platforms does the child use?",
    type: "multi",
    options: [
      "Snapchat",
      "TikTok",
      "Instagram",
      "YouTube",
      "Discord",
      "BeReal",
      "X",
      "Reddit",
      "Twitch",
      "Pinterest",
      "Other",
      "None that I know of",
    ],
    domains: ["contact-platform"],
  },
  {
    key: "messaging_apps",
    section: "C",
    q: "Which messaging apps?",
    type: "multi",
    options: [
      "WhatsApp",
      "Snapchat",
      "iMessage/SMS",
      "Instagram DMs",
      "Discord",
      "Telegram",
      "Signal",
      "In-game chat",
      "Don't know",
    ],
    domains: ["contact-platform"],
  },
  {
    key: "disappearing_modes",
    section: "C",
    q: "Does the child use disappearing/secret-message modes?",
    type: "single",
    options: ["Yes", "No", "Don't know"],
    domains: ["contact-platform"],
  },
  {
    key: "accounts_private",
    section: "C",
    q: "Are their accounts set to private/friends-only?",
    type: "single",
    options: ["Yes, checked recently", "Think so, not checked", "No", "Don't know"],
    domains: ["device-settings", "contact-platform"],
  },

  // ── Section D — Gaming & AI ──
  {
    key: "gaming_platforms",
    section: "D",
    q: "Which gaming platforms?",
    type: "multi",
    options: [
      "Roblox",
      "Fortnite",
      "Minecraft",
      "Console online (PS/Xbox)",
      "PC/Steam",
      "Mobile games with chat",
      "None",
    ],
    domains: ["contact-platform"],
  },
  {
    key: "online_only_contacts",
    section: "D",
    q: "Does the child talk to people they only know online (games/apps)?",
    type: "single",
    options: ["Regularly", "Sometimes", "Rarely", "Not that I know of", "Don't know"],
    domains: ["contact-platform"],
  },
  {
    key: "ai_tools",
    section: "D",
    q: "Which AI tools does the child use?",
    type: "multi",
    options: [
      "ChatGPT/assistants for schoolwork",
      "AI image generators",
      'AI "companion"/character chat apps',
      "AI built into apps they use",
      "None that I know of",
      "Don't know",
    ],
    domains: ["ai-exposure"],
  },
  {
    key: "tried_ai_apps",
    section: "D",
    q: "Have you tried the AI apps your child uses yourself?",
    type: "single",
    options: ["Yes", "No", "N/A"],
    domains: ["ai-exposure"],
  },

  // ── Section E — Exposure awareness (the threat-readiness core) ──
  {
    key: "location_sharing",
    section: "E",
    q: "Location sharing — does the child share live location publicly or with non-close contacts?",
    type: "single",
    options: ["Yes", "No", "Don't know"],
    domains: ["image-location"],
  },
  {
    key: "image_permanence",
    section: "E",
    q: "Image sharing — how confident are you the child understands that any photo can be copied or altered?",
    type: "single",
    options: ["Very", "Somewhat", "Not very", "Not at all/Don't know"],
    domains: ["image-location"],
  },
  {
    key: "talked_sextortion",
    section: "E",
    q: "Has the household talked about sextortion (someone threatening to share a nude unless paid)?",
    type: "single",
    options: ["Clearly, child knows what to do", "Briefly", "Not yet"],
    domains: ["threat-awareness"],
  },
  {
    key: "talked_fake_images",
    section: "E",
    q: 'Has the household talked about fake/AI-generated nude images ("nudify" apps)?',
    type: "single",
    options: ["Yes", "Briefly", "Not yet"],
    domains: ["threat-awareness"],
  },
  {
    key: "talked_grooming",
    section: "E",
    q: "Has the household talked about grooming / being asked to move to a private app?",
    type: "single",
    options: ["Yes", "Briefly", "Not yet"],
    domains: ["threat-awareness"],
  },
  {
    key: "talked_scams",
    section: "E",
    q: 'Has the household talked about scams (fake tickets, jobs asking for upfront money, "money-mule" account use)?',
    type: "single",
    options: ["Yes", "Briefly", "Not yet"],
    domains: ["threat-awareness"],
  },
  {
    key: "talked_ai_companions",
    section: "E",
    q: "Has the household talked about AI companion apps not being a real friend or therapist?",
    type: "single",
    options: ["Yes", "Briefly", "Not yet"],
    domains: ["threat-awareness", "ai-exposure"],
  },

  // ── Section F — Family readiness ──
  {
    key: "family_rules",
    section: "F",
    q: "Do you have any agreed family rules about devices/apps?",
    type: "single",
    options: ["Written/clear", "Informal", "None"],
    domains: ["family-readiness"],
  },
  {
    key: "would_tell_you",
    section: "F",
    q: "If something scary happened online, how confident are you the child would tell you?",
    type: "single",
    options: ["Very", "Fairly", "Not very", "Unsure"],
    domains: ["family-readiness"],
  },
  {
    key: "knows_core_rule",
    section: "F",
    q: "Does the child know the single most important rule — if threatened or blackmailed, stop, don't pay, don't delete, tell a trusted adult?",
    type: "single",
    options: ["Yes", "Partly", "No/Don't know"],
    domains: ["threat-awareness", "family-readiness"],
  },
  {
    key: "priority_note",
    section: "F",
    q: "Anything specific you'd like this report to prioritise?",
    type: "text",
    optional: true,
    pii: true,
    notice:
      "Please don't include names, your child's school, or details of any live incident — if something is happening right now, see the emergency signpost.",
  },
];

/** Just the keys — used by the no-child-PII guardrail test. */
export const questionnaireKeys = questionnaireQuestions.map((q) => q.key);
