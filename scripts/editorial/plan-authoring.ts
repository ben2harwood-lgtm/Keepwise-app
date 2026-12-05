/**
 * AUTHORING AID ONLY (status change 2026-07-04, blueprint `99` §6): the runtime
 * LLM plan-delivery path is RETIRED under the automated block-assembly
 * architecture (spec §7.5 as rewritten). Customer plans are assembled
 * deterministically from per-block human-published content — no model output
 * reaches a customer plan. This module survives solely as an internal tool for
 * DRAFTING candidate content blocks that a human then edits and publishes into
 * the block library. Do not wire it into any delivery path.
 *
 * (Original purpose: spec §7.5 step 1; source prompt: `07_Report_Generation_Prompt.md`.
 * `draftPlan()` only ever produced a `draft`; that invariant still holds.)
 *
 * It is NOT a scoring engine (`01` §2.3 / `07` forbid building one pre-stabilisation):
 * the model maps answers → exposure bands → top-three → deep-links, guided by the
 * prompt; the human edits before publish. The deterministic helpers here only
 * prepare prompt INPUT (a live slug table + the ticked-platform links), so the
 * draft can't invent slugs or miss a platform the parent uses.
 *
 * Server-only (uses ANTHROPIC_API_KEY). Like `lib/db.ts`, it degrades gracefully:
 * with no key set, `draftPlan()` returns null and callers fall back to the manual
 * bootstrap (`07` §How-to: export to the PDF template). Keeps CI / local green.
 */

import { allContent, byType, AGE_BANDS } from "../../lib/content";
import {
  questionnaireQuestions,
  bandSlugFromLabel,
  type QuestionnaireQuestion,
} from "../../lib/questionnaire-data";

/** A submitted questionnaire's answers, keyed by question `key`. */
export type QuestionnaireAnswers = Record<string, string | string[] | undefined>;

export interface PlanDraft {
  /** The 11-section plan MDX, ready for the admin edit pass. */
  contentMdx: string;
  /** The "[REVIEW NOTES — not for the parent]" block (bands assigned + flags). */
  reviewNotes: string;
}

const MODEL = "claude-opus-4-8";
const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";

/**
 * The emergency signpost lives in lib/signpost.ts as a hash-pinned locked
 * constant (spec §7.5 rewrite; blueprint 99 §2.3). Imported from the runtime lib.
 */
import { SIGNPOST } from "../../lib/signpost";

/** Build the live slug table for the prompt from the current MDX library. */
export function buildSlugTable(): string {
  const platforms = byType("platform").map((d) => d.slug);
  const playbooks = byType("playbook").map((d) => d.slug);
  const modules = byType("module").map((d) => d.slug);
  return [
    `- Age bands: /library/age/{${AGE_BANDS.join(" | ")}}`,
    `- Platforms — /library/platforms/{slug}: ${platforms.join(", ")}`,
    `- Playbooks — /library/playbooks/{slug}: ${playbooks.join(", ")}`,
    `- Modules — /library/playbooks/{slug}: ${modules.join(", ")}`,
    `- Other: /library/conversations · /library/family-agreement · /library/whats-changing`,
  ].join("\n");
}

/**
 * Map the platform/gaming options a parent could tick to the library platform
 * slug that covers each, where one exists. Drives the "link each of these" hint.
 * Kept narrow on purpose — anything not mapped is left to the model's judgement.
 */
const PLATFORM_SLUG_BY_LABEL: Record<string, string> = {
  Snapchat: "snapchat",
  TikTok: "tiktok",
  Instagram: "instagram",
  YouTube: "youtube",
  Discord: "discord",
  Reddit: "reddit",
  Twitch: "twitch",
  Pinterest: "pinterest-bereal",
  BeReal: "pinterest-bereal",
  WhatsApp: "whatsapp",
  Roblox: "roblox",
  Fortnite: "fortnite",
  Minecraft: "minecraft",
  "Console online (PS/Xbox)": "game-consoles",
  "PC/Steam": "steam",
  "ChatGPT/assistants for schoolwork": "ai-chatbots",
  "AI built into apps they use": "ai-chatbots",
};

/** Deep-link hints derived from the answers — prompt input, not a verdict. */
export function recommendedLinks(answers: QuestionnaireAnswers): {
  ageBandLink: string | null;
  platformSlugs: string[];
} {
  const bandLabel = answers["age_band"];
  const band =
    typeof bandLabel === "string" ? bandSlugFromLabel(bandLabel) : undefined;
  const ageBandLink = band ? `/library/age/${band}` : null;

  const live = new Set(byType("platform").map((d) => d.slug));
  const ticked = new Set<string>();
  for (const key of ["social_platforms", "messaging_apps", "gaming_platforms", "ai_tools"]) {
    const v = answers[key];
    const labels = Array.isArray(v) ? v : v ? [v] : [];
    for (const label of labels) {
      const slug = PLATFORM_SLUG_BY_LABEL[label];
      if (slug && live.has(slug)) ticked.add(slug);
    }
  }
  return { ageBandLink, platformSlugs: [...ticked] };
}

/** Render the questionnaire answers human-readably for the prompt's ANSWERS block. */
export function renderAnswers(answers: QuestionnaireAnswers): string {
  const lines: string[] = [];
  for (const question of questionnaireQuestions) {
    const v = answers[question.key];
    if (v === undefined || (Array.isArray(v) && v.length === 0) || v === "") continue;
    const value = Array.isArray(v) ? v.join(", ") : v;
    lines.push(`${labelFor(question)}: ${value}`);
  }
  return lines.join("\n");
}

function labelFor(question: QuestionnaireQuestion): string {
  // The free-text worry box is flagged so the model treats it carefully (Q3 name field removed 2026-07-04).
  const suffix = question.pii ? " [optional, parent-supplied — use sparingly / redact if it carries identifying or incident detail]" : "";
  return `${question.q}${suffix}`;
}

/** The stable instruction half of the `07` prompt (everything but the answers). */
export function planSystemPrompt(): string {
  return `You are drafting a calm, prevention-focused household online-safety report for a UK parent of a child/teenager (5–18), to be reviewed and edited by a human before it is sent. Follow these rules exactly.

ROLE & TONE
- Calm, premium, practical, parent-literate. Never alarmist, clinical, school-policy-like, or like spyware.
- Prevention, not panic. Be as clear about what is already fine as about what to change.
- Plain English. No jargon. Short sentences.

HARD RULES (do not break)
- This is an "educational readiness report", not a safeguarding assessment, diagnosis, risk prediction, or guarantee of safety. Say so.
- Use ONLY this language for findings: "exposure indicator", "priority area", "confidence level", "action priority", "lower/moderate/higher exposure". NEVER use: diagnosis, risk score, danger score, safety score, safeguarding assessment, prediction.
- Never claim the product or any action "keeps the child safe", "prevents" a harm, "protects" the child, or detects/monitors anything. Frame actions as "reduces exposure", "helps you prepare", "is the step recommended by [UK authority]". Never call anything "coaching".
- Never tell the parent to handle a live incident themselves. For anything acute, point to the emergency signpost only.
- A "Don't know" answer must NEVER increase the exposure band. It produces a LOW confidence level and a "find this out this week" action.
- Never advise saving, screenshotting, copying, downloading or forwarding a nude or sexual image of an under-18. Evidence advice may cover messages, usernames and account details only; image takedown goes through Report Remove.
- Do not invent statistics. Keep any fact general and attribute to a UK authority (Ofcom, NSPCC, CEOP/NCA, IWF). Use only the FACTS block below for specifics.
- Do not include the child's name unless one is provided; if provided, use it sparingly.

LIBRARY DEEP-LINKS (this plan is rendered at /library/start — link into the library, don't just describe it)
- Use Markdown links with the relative paths below; the app resolves them. A plan that only names a guide in prose is a failed draft.
- Open by linking the buyer's age-band hub: [their age-band pack](/library/age/BAND).
- Top three (sec 2) and revisit list (sec 10): link each action to its threat playbook and/or platform guide.
- Platform notes + settings checks (secs 4 & 6): link every ticked platform to its guide.
- Conversation (sec 5): link the conversation library. Family-agreement (sec 7): link the builder.
- Use ONLY the slugs in the table below. If a guide you want does not exist there, describe it in words — NEVER invent a slug or URL.

SLUG TABLE (the only valid library links)
${buildSlugTable()}

STRUCTURE (produce all 11 sections, in this order)
1. Your summary — 4–6 sentences: overall picture, the single biggest opportunity, and genuine reassurance about what's already good.
2. Your top three priority actions — exactly three. For each: What · Why it matters · Do this (one concrete step) · ~Time · a deep-link to the relevant library page. Choose by: higher exposure x cheap/fast fix x serious linked threat.
3. Your household exposure map — a table of the six domains (Device & settings; Contact & platform; Image & location; Threat awareness; AI exposure; Family readiness), each with exposure band (Lower/Moderate/Higher), confidence (High/Med/Low), and a one-line note. For any Higher domain, deep-link the single most relevant playbook or guide.
4. Platform-specific notes — ONLY for platforms the parent ticked. For each: the 1–2 settings/behaviours that matter most, the official how-to source name, and a deep-link to that platform's guide.
5. The conversation to have this week — one specific scripted opener matched to the biggest gap, with a deep-link to /library/conversations.
6. Settings & account checks — a short checklist of the exact settings to verify, by platform ticked, each linking to that platform's guide.
7. Family-agreement recommendations — 3–5 suited to the age band, with a deep-link to /library/family-agreement.
8. Emergency signpost — insert the SIGNPOST block verbatim.
9. What not to panic about — explicitly de-escalate 2–3 things this parent may be over-worried about, based on their answers.
10. What to revisit next month — the medium-priority gaps not in the top three, each deep-linked to the relevant playbook or guide.
11. Keep going — your library and updates — point the parent into the library to work through the medium-priority actions surfaced (reference the COUNT), starting with their age-band pack and the "do-it-this-weekend" bundle. Note their first year of updates — monthly briefings and refreshed guides at [what's changing](/library/whats-changing) — is included with the System; "Stay Current" (£29/year, cancel anytime) keeps it current after that year. It is education/planning/signposting, not monitoring or crisis help.

SCORING GUIDE (apply; show your working ONLY in the final "[REVIEW NOTES — not for the parent]" block)
- Device & settings: own phone + bedroom overnight + settings not checked/Don't know + not private => Higher.
- Contact & platform: Snapchat/Discord present + talks to online-only contacts + disappearing modes => raises exposure.
- Image & location: public location share or low image-permanence understanding => raises exposure.
- Threat awareness: each "Not yet" on the sextortion/fake-image/grooming/scams/AI-companion questions and "No/Don't know" on the core-rule question => raises this domain; it feeds heavily into the top three.
- AI exposure: companion/character apps used, or "Don't know" on AI tools => Moderate/Low-confidence.
- Family readiness: strong disclosure trust + the core rule known => Lower exposure; flag trust as the biggest protective factor.

FACTS YOU MAY USE (do not exceed these; keep general)
- Sextortion mainly targets teenage boys 14–17; the protective message is "stop, don't pay, don't delete, tell a trusted adult, you won't be in trouble". (NCA)
- Any photo can be altered into a fake nude by an app; it's never the victim's fault; making one of a classmate is a crime. (IWF / in England and Wales, the Protection of Children Act 1978)
- "Move to another/private/disappearing app" is the key grooming warning sign. (NSPCC) Snapchat is the most-cited grooming platform.
- Legitimate jobs never ask for upfront money; "easy money for using your bank account" is money-mule recruitment. (NCA/Action Fraud)
- AI companion apps are not a real friend or therapist; for distress, talk to a person or a helpline. (Internet Matters)

SIGNPOST (insert verbatim into section 8)
${SIGNPOST}

OUTPUT
- The 11 sections in Markdown, ready for a human to review and lightly edit.
- Then a short "[REVIEW NOTES — not for the parent]" block: the exposure bands you assigned and why, anything you were unsure about, and any answer that looked like it might contain identifying or incident detail the human should redact.`;
}

/** Build the user-turn content: the parent's answers + the derived link hints. */
export function planUserPrompt(answers: QuestionnaireAnswers): string {
  const { ageBandLink, platformSlugs } = recommendedLinks(answers);
  const hints = [
    ageBandLink ? `Age-band hub to open with: ${ageBandLink}` : null,
    platformSlugs.length
      ? `Platforms the parent ticked that have a guide (link each in sections 4 & 6): ${platformSlugs
          .map((s) => `/library/platforms/${s}`)
          .join(", ")}`
      : null,
  ]
    .filter(Boolean)
    .join("\n");

  return `PARENT'S ANSWERS\n${renderAnswers(answers)}\n\nDERIVED LINK HINTS (use these so no ticked platform is missed; still apply your own judgement)\n${hints}`;
}

/** Split the model output into the parent-facing plan and the review notes. */
function splitOutput(text: string): PlanDraft {
  const marker = "[REVIEW NOTES";
  const i = text.indexOf(marker);
  if (i === -1) return { contentMdx: text.trim(), reviewNotes: "" };
  return {
    contentMdx: text.slice(0, i).trim(),
    reviewNotes: text.slice(i).trim(),
  };
}

/**
 * Draft a plan via Claude. Returns null when ANTHROPIC_API_KEY is unset (caller
 * falls back to the manual bootstrap). Throws on a hard API error or a refusal —
 * the caller leaves the plan as `draft` for the admin to handle. NEVER marks a
 * plan delivered.
 */
export async function draftPlan(
  answers: QuestionnaireAnswers,
): Promise<PlanDraft | null> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  // Touch allContent() so an empty/broken library fails loudly here rather than
  // producing a plan that links nowhere.
  if (allContent().length === 0) {
    throw new Error("draftPlan: content library is empty — cannot build a plan");
  }

  const res = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "high" },
      system: planSystemPrompt(),
      messages: [{ role: "user", content: planUserPrompt(answers) }],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`draftPlan: Anthropic API ${res.status} — ${detail.slice(0, 500)}`);
  }

  const data = (await res.json()) as {
    stop_reason?: string;
    content?: { type: string; text?: string }[];
  };

  if (data.stop_reason === "refusal") {
    throw new Error("draftPlan: model declined the request — leave as draft for manual handling");
  }

  const text = (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text as string)
    .join("");

  if (!text.trim()) {
    throw new Error("draftPlan: empty draft returned");
  }

  return splitOutput(text);
}
