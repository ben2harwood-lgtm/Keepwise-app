/**
 * Free Readiness Check data — ported EXACTLY from `10_Free_Readiness_Quiz.html`
 * and brand-mockups/readiness-check.html (spec §7.2).
 *
 * GUARDRAILS baked into the shape:
 * - 8 questions, additive scoring, three calm result bands (good ≤4,
 *   opportunities 5–9, focus ≥10). Do not change the thresholds without updating
 *   `10` — it is the content source of truth.
 * - Child age is captured as a BAND only (Q1), never a date of birth.
 * - NO child-identifiable fields. NO localStorage. The result is a "snapshot",
 *   never a score shown to the user.
 */

export type QuizBand = "good" | "opportunities" | "focus";

export interface QuizQuestion {
  /** Stable key — used for analytics + the no-child-PII test. Never name a child field. */
  key: string;
  q: string;
  /** [label, points] */
  a: [string, number][];
}

export const quizQuestions: QuizQuestion[] = [
  {
    key: "age_band",
    q: "Roughly how old is the child you have most in mind?",
    a: [
      ["5–10", 1],
      ["11–12", 1],
      ["13–14", 1],
      ["15–16", 1],
      ["17–18", 1],
    ],
  },
  {
    key: "device_location",
    q: "Where is their phone or tablet usually used?",
    a: [
      ["Anywhere, including the bedroom overnight", 2],
      ["Bedroom, but not overnight", 1],
      ["Shared family spaces only", 0],
    ],
  },
  {
    key: "account_privacy",
    q: "Are their main accounts set to private / friends-only?",
    a: [
      ["Yes, checked recently", 0],
      ["I think so, not checked", 1],
      ["No, or I don't know", 2],
    ],
  },
  {
    key: "sextortion_talk",
    q: "Have you talked together about sextortion — someone threatening to share a nude unless paid?",
    a: [
      ["Yes, they'd know what to do", 0],
      ["Briefly", 1],
      ["Not yet", 2],
    ],
  },
  {
    key: "ai_images_talk",
    q: "Have you talked about fake, AI-generated nude images (“nudify” apps)?",
    a: [
      ["Yes", 0],
      ["Briefly", 1],
      ["Not yet", 2],
    ],
  },
  {
    key: "online_contacts",
    q: "Do they talk to people they only know online (in games or apps)?",
    a: [
      ["Not that I know of", 0],
      ["Sometimes", 1],
      ["Regularly, or I don't know", 2],
    ],
  },
  {
    key: "ai_companion",
    q: "Do they use any AI “companion” or character-chat apps?",
    a: [
      ["No", 0],
      ["I'm not sure", 1],
      ["Yes", 2],
    ],
  },
  {
    key: "would_tell",
    q: "If something scary happened online, how confident are you they'd tell you?",
    a: [
      ["Very confident", 0],
      ["Fairly", 1],
      ["Not very, or unsure", 2],
    ],
  },
];

export interface QuizResult {
  band: QuizBand;
  label: string;
  /** Brand colour for the band marker. */
  colour: string;
  text: string;
  note: string;
}

/** Map an additive score to a calm result band (spec §7.2 thresholds). */
export function scoreToResult(score: number): QuizResult {
  if (score <= 4) {
    return {
      band: "good",
      label: "In good shape",
      colour: "var(--kw-color-accent)",
      text: "You've got strong foundations — sensible settings and the conversations that matter most seem to be happening. The Household System would mostly fine-tune and cover the newer AI risks.",
      note: "The biggest protective factor of all is a child who'll talk to you — keep that door open.",
    };
  }
  if (score <= 9) {
    return {
      band: "opportunities",
      label: "A few clear opportunities",
      colour: "var(--kw-color-highlight)",
      text: "A solid base with some specific gaps worth closing — most likely a couple of conversations you haven't had yet, and some settings worth a look. All very doable.",
      note: "Your personalised plan would put these in priority order so you know what to do first.",
    };
  }
  return {
    band: "focus",
    label: "Worth a focused look",
    colour: "var(--kw-color-caution)",
    text: "There are some good opportunities to reduce your household's exposure — nothing to panic about, but a focused hour would go a long way, starting with the conversations that protect against the fastest-moving risks.",
    note: "Your personalised plan turns this into three clear first actions, calmly.",
  };
}
