/**
 * Plan assembler (Spec 1b; build plan 100 §3.4). Deterministic: a submission +
 * the published block pool → one assembled plan. No LLM, no randomness. Selects
 * blocks whose data-triggers fire, sequences them into the 11 fixed slots, fills
 * the whitelisted placeholders, and emits an audit log (§4.2 subset) sufficient
 * to reconstruct the plan. The emergency slot is always the locked signpost
 * constant, never a selected block.
 */

import { createHash } from "node:crypto";
import type { Block, BlockTrigger, Slot } from "./schema";
import { SLOTS, isSelectable } from "./schema";
import { emergencySlotContent, selectableBlocks } from "./registry";
import { signpostHash } from "../signpost";
import {
  type DomainScore,
  type QuestionnaireAnswers,
  asArray,
  bandLevel,
  domainScore,
  HIGH_STAKES_DK,
  isDontKnow,
  scoreDomains,
} from "./scoring";
import { AGE_BAND_OPTIONS, questionnaireQuestions, type ExposureDomain } from "../questionnaire-data";

export const ENGINE_VERSION = "1b.1";

/**
 * Platform-answer label → library platform slug(s). APP labels with no
 * published guide render the honest generic fallback; DEVICE labels (hardware)
 * only slot when a published guide exists — the "app we don't cover yet"
 * fallback text makes no sense for a smart TV. A label may map to several
 * slugs (a smartphone needs both device-level control guides).
 */
const APP_SLUGS_BY_LABEL: Record<string, string[]> = {
  Snapchat: ["snapchat"],
  TikTok: ["tiktok"],
  Instagram: ["instagram"],
  "Instagram DMs": ["instagram"],
  YouTube: ["youtube"],
  Discord: ["discord"],
  Reddit: ["reddit"],
  Twitch: ["twitch"],
  Pinterest: ["pinterest-bereal"],
  BeReal: ["pinterest-bereal"],
  X: ["x"],
  WhatsApp: ["whatsapp"],
  "iMessage/SMS": ["imessage"],
  Telegram: ["telegram"],
  Signal: ["signal"],
  Roblox: ["roblox"],
  Fortnite: ["fortnite"],
  Minecraft: ["minecraft"],
  "Console online (PS/Xbox)": ["game-consoles"],
  "PC/Steam": ["steam"],
  "Mobile games with chat": ["mobile-games"],
  "ChatGPT/assistants for schoolwork": ["ai-chatbots"],
  "AI built into apps they use": ["ai-chatbots"],
};
const DEVICE_SLUGS_BY_LABEL: Record<string, string[]> = {
  "Own smartphone": ["apple-screen-time", "google-family-link"],
  "Shared phone/tablet": ["apple-screen-time", "google-family-link"],
  "Games console": ["game-consoles"],
  "Smart TV/streaming": ["smart-tv"],
  "VR headset": ["vr"],
  Smartwatch: ["smartwatch"],
};
const APP_KEYS = ["social_platforms", "messaging_apps", "gaming_platforms", "ai_tools"];
const DEVICE_KEY = "devices_used";
const FALLBACK_ID = "platform.fallback-generic.all";

export interface RenderedBlock {
  id: string;
  version: number;
  body: string;
  /** Coarse applicability only; never a child identity or an app-to-child link. */
  ageBands?: string[];
  /** Exact bounded substitutions used for this rendered instance. */
  interpolation?: Record<string, string>;
}
export interface PlanSlot {
  slot: Slot;
  blocks: RenderedBlock[];
}
export interface AssemblyLog {
  engineVersion: string;
  assembledAt: string;
  signpostHash: string;
  /** Enumerated answer options only — the free-text worry box is NEVER logged. */
  answerOptions: Record<string, string | string[]>;
  blocks: {
    id: string;
    version: number;
    contentHash: string;
    sourceFile: string | null;
    reviewBy: string | null;
  }[];
  interpolation: Record<string, string>;
  /** Added in 1b.1; older saved receipts remain readable. */
  renderedBlocks?: {
    slot: Slot;
    id: string;
    version: number;
    bodyHash: string;
    interpolation: Record<string, string>;
    ageBands: string[];
  }[];
}
export interface AssemblyCoverage {
  /** Selected surfaces with neither an applicable guide nor an eligible fallback. */
  missingPlatforms: string[];
  missingPlatformAgeBands: { label: string; ageBands: string[] }[];
  /** Explicitly record the existing five-note limit rather than losing choices. */
  omittedPlatforms: string[];
  omittedPlatformAgeBands: { label: string; ageBands: string[] }[];
}
export interface AssembledPlan {
  /** True if an urgent-concern answer forced signpost-first (see below). */
  interrupt: boolean;
  domains: DomainScore[];
  slots: PlanSlot[];
  /** Ticked platforms served by the generic fallback (no specific guide yet). */
  fallbackPlatforms: string[];
  coverage: AssemblyCoverage;
  log: AssemblyLog;
}

export function evaluateTrigger(t: BlockTrigger, answers: QuestionnaireAnswers): boolean {
  const a = answers[t.key];
  const vals = asArray(a);
  const needles = Array.isArray(t.value) ? t.value : t.value != null ? [t.value] : [];
  if (t.key === "age_band") {
    const canonical = selectedAgeBands(answers).map((band) => band.label);
    const wanted = needles.map((value) =>
      AGE_BAND_OPTIONS.find((band) => band.band === value || band.label === value)?.label ?? value);
    if (t.op === "answered") return canonical.length > 0;
    if (t.op === "dontKnow") return false;
    return wanted.some((value) => canonical.includes(value));
  }
  switch (t.op) {
    case "answered":
      return vals.length > 0 && vals.some((v) => v !== "");
    case "dontKnow":
      return isDontKnow(a) || vals.some(isDontKnow);
    case "equals":
      return typeof a === "string" && a === t.value;
    case "includes":
      return needles.some((n) => vals.includes(n));
    case "oneOf":
      return typeof a === "string" && needles.includes(a);
    default:
      return false;
  }
}

function selectedAgeBands(answers: QuestionnaireAnswers) {
  const requested = asArray(answers.age_band);
  return AGE_BAND_OPTIONS.filter((band) => requested.includes(band.band) || requested.includes(band.label));
}

/** Intersect declared applicability with age predicates on the SAME band. */
function applicableAgeBands(block: Block, answers: QuestionnaireAnswers) {
  const agePredicates = block.triggers.filter((trigger) => trigger.key === "age_band");
  return selectedAgeBands(answers).filter((band) =>
    (block.ageBands.includes("all") || block.ageBands.includes(band.band)) &&
    agePredicates.every((trigger) => evaluateTrigger(trigger, { age_band: band.label })));
}

/** Matching the same service through a messaging label does not invent answers:
 * this projection is only for platform-guide predicates, never scoring or logs. */
function guideAnswers(answers: QuestionnaireAnswers): QuestionnaireAnswers {
  const aliases: Record<string, string> = { Snapchat: "Snapchat", Discord: "Discord", "Instagram DMs": "Instagram" };
  const equivalents = asArray(answers.messaging_apps).flatMap((label) => aliases[label] ? [aliases[label]] : []);
  return { ...answers, social_platforms: [...new Set([...asArray(answers.social_platforms), ...equivalents])] };
}

/** All predicates AND age applicability must pass. Generic blocks can also
 * support a legacy partial example; the customer adapter requires valid bands. */
export function blockFires(block: Block, answers: QuestionnaireAnswers): boolean {
  const requested = selectedAgeBands(answers);
  if (requested.length ? applicableAgeBands(block, answers).length === 0 : !block.ageBands.includes("all")) return false;
  const matchingAnswers = block.blockType === "platform" ? guideAnswers(answers) : answers;
  return block.triggers.every((trigger) => evaluateTrigger(trigger, matchingAnswers));
}

/**
 * Urgent-concern interrupt (100 §3.4 step 3). The prevention diagnostic captures
 * NO "it's happening now" field by design — live incidents route to /emergency,
 * not into a plan. The hook is wired and ready; it returns false until/unless a
 * field ever captures an active concern, at which point the assembler would put
 * the signpost above the standard flow.
 */
export function hasUrgentConcern(_answers: QuestionnaireAnswers): boolean {
  return false;
}

function fill(body: string, ctx: Record<string, string>): string {
  return body.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) => ctx[key] ?? "");
}

interface TickedSurface {
  label: string;
  slug: string | null;
  kind: "app" | "device";
}

/** Everything the parent ticked, mapped to slugs. Apps without a slug still
 *  appear (they get the honest fallback); devices only appear per mapped slug. */
function tickedPlatforms(answers: QuestionnaireAnswers): TickedSurface[] {
  const surfaces = new Map<string, TickedSurface & { labels: Set<string> }>();
  const add = (label: string, slug: string | null, kind: "app" | "device") => {
    const key = slug ?? label;
    const existing = surfaces.get(key);
    if (existing) {
      existing.labels.add(label);
      // A device selection still needs device guidance even if also ticked as a game.
      if (kind === "device") existing.kind = "device";
    } else surfaces.set(key, { label, slug, kind, labels: new Set([label]) });
  };
  for (const key of APP_KEYS) {
    for (const label of [...new Set(asArray(answers[key]))].sort(compareText)) {
      if (/^none/i.test(label) || isDontKnow(label)) continue;
      const slugs = APP_SLUGS_BY_LABEL[label];
      if (slugs) for (const slug of slugs) add(label, slug, "app");
      else add(label, null, "app");
    }
  }
  for (const label of [...new Set(asArray(answers[DEVICE_KEY]))].sort(compareText)) {
    const slugs = DEVICE_SLUGS_BY_LABEL[label];
    if (slugs) for (const slug of slugs) add(label, slug, "device");
    else add(label, null, "device");
  }
  return [...surfaces.values()].map(({ labels, slug, kind }) => ({
    label: [...labels].sort(compareText).join(" / "), slug, kind,
  })).sort((a, b) => compareText(a.slug ?? a.label, b.slug ?? b.label));
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Registry rejects duplicate ids in production. Keep test/provider ordering
 * irrelevant too, and refuse conflicting bytes for the same content version. */
function uniqueEligiblePool(blocks: Block[], asOf: Date): Block[] {
  const byId = new Map<string, Block>();
  for (const block of [...blocks].filter((candidate) => isSelectable(candidate, asOf))
    .sort((a, b) => compareText(a.id, b.id) || b.version - a.version)) {
    const prior = byId.get(block.id);
    if (!prior) byId.set(block.id, block);
    else if (prior.version === block.version && JSON.stringify(prior) !== JSON.stringify(block)) {
      throw new Error("Conflicting content for the same block version.");
    }
  }
  return [...byId.values()];
}

export function assemblePlan(
  answers: QuestionnaireAnswers,
  opts: { asOf?: Date; pool?: Block[] } = {},
): AssembledPlan {
  const asOf = opts.asOf ?? new Date();
  const scores = scoreDomains(answers);
  // `pool` override is a test seam only — production always uses the registry's
  // published, in-date, reviewer-valid selection.
  const pool = uniqueEligiblePool(opts.pool ?? selectableBlocks(asOf), asOf);
  const fired = pool.filter((b) => blockFires(b, answers));

  const requestedBands = selectedAgeBands(answers);
  const ageLabel = requestedBands.map((band) => band.label).join(", ");
  const siblingCount = typeof answers.household_children === "string" ? answers.household_children : "";
  const baseCtx = { ageBands: ageLabel, siblingCount, platformName: "" };
  const used: Block[] = [];
  const render = (b: Block, extra: Record<string, string> = {}, assignedBands?: string[]): RenderedBlock => {
    used.push(b);
    const bands = applicableAgeBands(b, answers).filter((band) => !assignedBands || assignedBands.includes(band.band));
    const interpolation = { ...baseCtx, ageBands: bands.map((band) => band.label).join(", "), ...extra };
    let body = fill(b.body, interpolation);
    if (requestedBands.length > 1 && bands.length > 0 &&
        (bands.length < requestedBands.length || !b.ageBands.includes("all") ||
          b.triggers.some((trigger) => trigger.key === "age_band"))) {
      body = `Applies to ages ${interpolation.ageBands}.\n\n${body}`;
    }
    // The existing fallback has no platformName placeholder: make its scope
    // explicit rather than printing identical unnamed copies for several apps.
    if (b.id === FALLBACK_ID && extra.platformName) body = `**${extra.platformName}**\n\n${body}`;
    return { id: b.id, version: b.version, body, ageBands: bands.map((band) => band.band), interpolation };
  };

  const ofType = (t: Block["blockType"]) => fired.filter((b) => b.blockType === t);
  const byWeight = (a: Block, b: Block) => b.weight - a.weight || compareText(a.id, b.id);

  // Top-3 actions: sort by (max domain band level desc, weight desc); ≤2 per domain.
  const actionLevel = (b: Block): number =>
    Math.max(0, ...b.domains.map((d) => bandLevel(domainScore(scores, d as ExposureDomain)?.band ?? "Lower")));
  const actions = [...ofType("action")].sort((a, b) => actionLevel(b) - actionLevel(a) || byWeight(a, b));
  const top3: Block[] = [];
  const perDomain = new Map<string, number>();
  for (const a of actions) {
    const dom = a.domains[0] ?? "family-readiness";
    if ((perDomain.get(dom) ?? 0) >= 2) continue;
    top3.push(a);
    perDomain.set(dom, (perDomain.get(dom) ?? 0) + 1);
    if (top3.length >= 3) break;
  }
  // (100 §3.4: prefer ≥1 ten-minute technical action when device-settings ≥ Moderate —
  //  applied once device-settings action blocks exist in the pool.)

  // This-week conversation: action #1's paired conversation, else best fired convo.
  const convos = [...ofType("conversation")].sort(byWeight);
  let convo: Block | null = null;
  if (top3[0]) for (const pid of top3[0].pairsWith) { const c = convos.find((x) => x.id === pid); if (c) { convo = c; break; } }
  if (!convo) convo = convos[0] ?? null;

  // Platform notes (cap 5): highest-priority applicable guides, stable ties.
  // Fallbacks obey the same publication, dates, predicates and age rules.
  const platformGuides = ofType("platform").filter((b) => b.id !== FALLBACK_ID).sort(byWeight);
  const fallback = fired.find((b) => b.id === FALLBACK_ID) ?? null;
  const platformNotes: RenderedBlock[] = [];
  const fallbackPlatforms: string[] = [];
  const coverage: AssemblyCoverage = {
    missingPlatforms: [], missingPlatformAgeBands: [], omittedPlatforms: [], omittedPlatformAgeBands: [],
  };
  // A service can need several age-specific guide variants. Greedily choose
  // the variant covering most remaining bands, then weight/id, so an adequate
  // all-band guide is used once instead of duplicating narrower variants.
  const surfaces = tickedPlatforms(answers).map((surface) => {
    const remaining = new Set(requestedBands.length ? requestedBands.map((band) => band.band) : ["all"]);
    const matchingBands = (block: Block) => requestedBands.length
      ? applicableAgeBands(block, answers).map((band) => band.band).filter((band) => remaining.has(band))
      : block.ageBands.includes("all") && remaining.has("all") ? ["all"] : [];
    const candidates = surface.slug ? platformGuides.filter((block) => block.platforms.includes(surface.slug!)) : [];
    const chosen: { block: Block; bands: string[]; isFallback: boolean }[] = [];
    while (remaining.size) {
      const next = candidates.map((block) => ({ block, bands: matchingBands(block) }))
        .filter((candidate) => candidate.bands.length)
        .sort((a, b) => b.bands.length - a.bands.length || byWeight(a.block, b.block))[0];
      if (!next) break;
      chosen.push({ ...next, isFallback: false });
      next.bands.forEach((band) => remaining.delete(band));
    }
    if (surface.kind === "app" && fallback) {
      const bands = matchingBands(fallback);
      if (bands.length) {
        chosen.push({ block: fallback, bands, isFallback: true });
        bands.forEach((band) => remaining.delete(band));
      }
    }
    return { ...surface, chosen, missingBands: [...remaining],
      priority: Math.max(-1, ...chosen.filter((item) => !item.isFallback).map((item) => item.block.weight)) };
  }).sort((a, b) => b.priority - a.priority || compareText(a.slug ?? a.label, b.slug ?? b.label));
  for (const surface of surfaces) {
    if (surface.missingBands.length) {
      coverage.missingPlatforms.push(surface.label);
      coverage.missingPlatformAgeBands.push({ label: surface.label,
        ageBands: surface.missingBands.filter((band) => band !== "all") });
    }
    for (const choice of surface.chosen) {
      if (platformNotes.length >= 5) {
        coverage.omittedPlatforms.push(surface.label);
        coverage.omittedPlatformAgeBands.push({ label: surface.label,
          ageBands: choice.bands.filter((band) => band !== "all") });
        continue;
      }
      platformNotes.push(render(choice.block, { platformName: surface.label }, choice.bands));
      if (choice.isFallback) fallbackPlatforms.push(surface.label);
    }
  }
  coverage.missingPlatforms = [...new Set(coverage.missingPlatforms)];
  coverage.omittedPlatforms = [...new Set(coverage.omittedPlatforms)];

  // Next-month: later actions + all fired tasks (high-stakes Don't-know first).
  const taskHighStakes = (b: Block) => b.triggers.some((t) => t.op === "dontKnow" && HIGH_STAKES_DK.has(t.key));
  const tasks = [...ofType("task")].sort((a, b) => (taskHighStakes(b) ? 1 : 0) - (taskHighStakes(a) ? 1 : 0) || byWeight(a, b));
  const laterActions = actions.filter((a) => !top3.includes(a));

  // A map narrative block that claims a band in its id (map.<domain>.<band>)
  // may only render when the scored table agrees — the narrative must never
  // contradict the exposure map it sits under, whatever its triggers say.
  const BAND_CLAIMS: Record<string, "Lower" | "Moderate" | "Higher"> = {
    lower: "Lower",
    moderate: "Moderate",
    higher: "Higher",
  };
  const mapBandAgrees = (b: Block): boolean => {
    const claimed = BAND_CLAIMS[b.id.split(".")[2] ?? ""];
    if (!claimed) return true; // no band claim in the id — triggers alone decide
    return b.domains.some((d) => domainScore(scores, d as ExposureDomain)?.band === claimed);
  };
  const map = [...ofType("map")].filter(mapBandAgrees).sort(byWeight);
  const open = [...ofType("open")].sort(byWeight)[0] ?? null;
  const calm = [...ofType("calm")].sort(byWeight).slice(0, 3);
  const bands = [...ofType("band")].sort(byWeight);
  const footer = [...ofType("fixed")].filter((b) => b.slot === "footer").sort(byWeight);
  // Concern digests (100 §3.2 row 5): ~150-word "fuller picture" cross-refs for
  // the concerns this household actually triggered, appended to next-month.
  // Capped so a many-concern household does not get a wall of digests.
  const concerns = [...ofType("concern")].sort(byWeight).slice(0, 3);

  const bySlot: Record<Slot, RenderedBlock[]> = {
    summary: open ? [render(open)] : [],
    top3: top3.map((b) => render(b)),
    "exposure-map": map.map((b) => render(b)),
    "platform-notes": platformNotes,
    "this-week-conversation": convo ? [render(convo)] : [],
    "settings-checklist": [], // derived from platform blocks in Spec 1f (render layer)
    "family-agreement": bands.map((b) => render(b)),
    emergency: [{ id: "signpost", version: 1, body: emergencySlotContent() }],
    "dont-panic": calm.map((b) => render(b)),
    "next-month": [...laterActions, ...tasks, ...concerns].map((b) => render(b)),
    footer: footer.map((b) => render(b)),
  };

  const slots: PlanSlot[] = SLOTS.map((slot) => ({ slot, blocks: bySlot[slot] }));

  // Audit log — enumerated answers only (the free-text worry box is excluded).
  const answerOptions: Record<string, string | string[]> = {};
  for (const question of questionnaireQuestions) {
    if (question.type === "text" || question.pii) continue;
    const value = answers[question.key];
    if (value === undefined) continue;
    if (question.key === "age_band") {
      answerOptions.age_band = Array.isArray(value) ? requestedBands.map((band) => band.label) : ageLabel;
    } else if (question.type === "multi") {
      answerOptions[question.key] = (question.options ?? []).filter((option) => asArray(value).includes(option));
    } else if (typeof value === "string" && question.options?.includes(value)) {
      answerOptions[question.key] = value;
    }
  }

  const seenBlocks = new Set<string>();
  const log: AssemblyLog = {
    engineVersion: ENGINE_VERSION,
    assembledAt: asOf.toISOString(),
    signpostHash: signpostHash(),
    answerOptions,
    blocks: used
      .filter((b) => (seenBlocks.has(b.id) ? false : (seenBlocks.add(b.id), true)))
      .map((b) => ({
        id: b.id,
        version: b.version,
        contentHash: createHash("sha256").update(b.body, "utf8").digest("hex"),
        sourceFile: b.sourceFile,
        reviewBy: b.reviewBy,
      })),
    interpolation: { ageBands: ageLabel, siblingCount },
    renderedBlocks: slots.flatMap((section) => section.blocks.map((block) => ({
      slot: section.slot, id: block.id, version: block.version,
      bodyHash: createHash("sha256").update(block.body, "utf8").digest("hex"),
      interpolation: block.interpolation ?? {}, ageBands: block.ageBands ?? [],
    }))),
  };

  return { interrupt: hasUrgentConcern(answers), domains: scores, slots, fallbackPlatforms, coverage, log };
}
