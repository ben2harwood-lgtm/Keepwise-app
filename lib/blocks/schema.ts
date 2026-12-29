/**
 * Block-assembly SCHEMA (Spec 1a; build plan 100 §3.2–§3.4). The automated plan
 * is assembled from human-published content BLOCKS — every block written,
 * source-checked, dated and published ONCE by an editor; a deterministic engine
 * (Spec 1b) selects and sequences them per household. No LLM at runtime.
 *
 * This module defines the block contract and its validators. Two safety
 * properties live here, not in prose:
 *  1. The `emergency` slot / `signpost` type is RESERVED for the hash-pinned
 *     locked constant in `lib/signpost.ts` — a crisis block can never be an
 *     ordinary editable file (see `validateBlock`).
 *  2. Block bodies may interpolate ONLY the whitelisted placeholders
 *     (`checkInterpolation`) — no free-text, no child-identifiable values.
 */

import { AGE_BANDS } from "../content";
import type { ExposureDomain } from "../questionnaire-data";

export const BLOCK_TYPES = [
  "open", // summary openers/closers
  "map", // exposure-map notes
  "action", // top-3 / next-month action verdicts
  "platform", // platform-setting blocks
  "concern", // concern digests
  "band", // age-band skeletons
  "conversation", // this-week conversation
  "calm", // don't-panic
  "task", // find-this-out
  "fixed", // headers/footers furniture
  "signpost", // RESERVED — the locked constant, never a file block
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

/** The 11 fixed report slots (100 §3.1; order is the render order). */
export const SLOTS = [
  "summary",
  "top3",
  "exposure-map",
  "platform-notes",
  "this-week-conversation",
  "settings-checklist",
  "family-agreement",
  "emergency", // served ONLY by the locked signpost constant
  "dont-panic",
  "next-month",
  "footer",
] as const;
export type Slot = (typeof SLOTS)[number];

export const BLOCK_STATUSES = ["draft", "published", "withdrawn"] as const;
export type BlockStatus = (typeof BLOCK_STATUSES)[number];

/** The six exposure domains (01 §2.3; mirrors questionnaire-data). */
export const EXPOSURE_DOMAINS: readonly ExposureDomain[] = [
  "device-settings",
  "contact-platform",
  "image-location",
  "threat-awareness",
  "ai-exposure",
  "family-readiness",
] as const;

/** A selection predicate expressed as DATA, not code (100 §3.3). */
export interface BlockTrigger {
  /** A questionnaire question key (lib/questionnaire-data.ts). */
  key: string;
  /** How the answer is tested. */
  op: "equals" | "includes" | "oneOf" | "answered" | "dontKnow";
  /** Comparison value(s) for equals/includes/oneOf. */
  value?: string | string[];
}

export interface BlockMeta {
  /** `class.topic.agetier`, e.g. `action.sextortion-talk.13-18`. */
  id: string;
  version: number;
  status: BlockStatus;
  blockType: BlockType;
  slot: Slot;
  /** Canonical bands this block serves, or `["all"]`. */
  ageBands: string[];
  platforms: string[];
  concerns: string[];
  domains: ExposureDomain[];
  /** Selection predicates (all must pass unless empty = evergreen). */
  triggers: BlockTrigger[];
  /** Sequencing weight within a slot (higher = earlier). */
  weight: number;
  /** Block ids this pairs with (e.g. an action ↔ its conversation). */
  pairsWith: string[];
  /** Provenance: the library MDX this was sliced from (null if fresh). */
  sourceFile: string | null;
  sources: string[];
  publishedBy: string | null;
  checkedBy: string | null;
  /** ISO date. */
  publishedAt: string | null;
  /** ISO date the block must be re-reviewed by (100 §3.3 cadence). */
  reviewBy: string | null;
}

export interface Block extends BlockMeta {
  body: string;
}

/**
 * Topics/concerns that force the mandatory second-reviewer rule (100 §162 /
 * 101 Spec 1c). Matched against the id's topic segment, the `concerns[]`, AND
 * the body — so a block whose danger lives only in its prose still trips the
 * gate even if its id/concerns were mislabelled. Deliberately broad: erring
 * toward "needs a second pair of eyes" is the safe failure.
 */
export const HIGH_RISK_MARKERS = [
  "sextortion",
  "grooming",
  "self-harm",
  "selfharm",
  "suicide",
  "coercion",
  "fake-image",
  "fake-images",
  "nudify",
  "csae",
  "csam",
  "abuse",
  "blackmail",
] as const;

/**
 * The same markers read as words, with their ordinary forms and synonyms (Astra roll-96 Q12, J01-6): the text is lower
 * cased and every run of spaces, hyphens, underscores, slashes and other separators read as one space, so "self harm",
 * "self_harm" and "Self-Harm" all match, and "suicidal thoughts", "deepfake images" and "sexually exploited" do too.
 * Publication (lib/blocks/publish.ts) and selection (reviewersOk) both read isHighRisk, so they enforce the same rule.
 */
const HIGH_RISK_WORDS: readonly RegExp[] = [
  / (?:sext|ext)ort\w* /, / groom(?:ing|ed|er|ers|s)? /, / self ?harm\w* /, / suicid\w* /, / coerc\w* /,
  / deep ?fake\w* /, / fake (?:\w+ )?(?:image|images|photo|photos|picture|pictures|pics|video|videos|nudes?) /, / nudif\w* /,
  / csae /, / csam /, / cse /, / abus\w* /, / blackmail\w* /,
  / unaliv\w* /, / kill(?:ing|s|ed)? (?:my|him|her|them|your|one)? ?sel(?:f|ves) /, / end (?:it all|(?:my|his|her|their|your) (?:own )?life) /,
  / overdos\w* /, / rap(?:e|ed|es|ing|ist|ists) /, / molest\w* /, / sexual(?:ly)? (?:assault\w*|abus\w*|exploit\w*|harm\w*) /,
  / (?:child )?sexual exploitation /, / indecent (?:image|images|photo|photos|picture|pictures|video|videos) /,
  / intimate image\w* /, / nudes? /, / naked (?:image|images|photo|photos|picture|pictures|pics|video|videos|selfies?) /,
];

/** Lower case, every run of non-letters and non-digits as one space, with a space at each end. */
function riskText(text: string): string {
  return ` ${text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

/** True if a block is high-risk (id topic, declared concerns, or body text). */
export function isHighRisk(
  meta: Pick<BlockMeta, "id" | "concerns" | "blockType" | "slot">,
  body = "",
): boolean {
  // The crisis signpost is the highest-risk content of all — but it is never a
  // file block; this is belt-and-braces with the reservation below.
  if (meta.blockType === "signpost" || meta.slot === "emergency") return true;
  const topic = (meta.id?.split(".")[1] ?? "").toLowerCase();
  const haystack = [topic, ...(meta.concerns ?? []).map((c) => c.toLowerCase()), body.toLowerCase()];
  return haystack.some((h) => HIGH_RISK_MARKERS.some((m) => h.includes(m)) ||
    HIGH_RISK_WORDS.some((pattern) => pattern.test(riskText(h))));
}

/** True if a published block satisfies the reviewer rules: it has both a named
 *  author and checker, and — if high-risk — they are DISTINCT people. */
export function reviewersOk(meta: Partial<BlockMeta>, body = ""): boolean {
  const pub = (meta.publishedBy ?? "").trim().toLowerCase();
  const chk = (meta.checkedBy ?? "").trim().toLowerCase();
  if (!pub || !chk) return false;
  if (isHighRisk(meta as Pick<BlockMeta, "id" | "concerns" | "blockType" | "slot">, body)) {
    return pub !== chk;
  }
  return true;
}

/** The ONLY placeholders a block body may interpolate (100 §3.4 gate). */
export const ALLOWED_PLACEHOLDERS = ["ageBands", "platformName", "siblingCount"] as const;

const ID_RE = /^[a-z]+\.[a-z0-9-]+\.[a-z0-9-]+$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PLACEHOLDER_RE = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;

/** Disallowed `{{token}}` placeholders found in a block body. */
export function checkInterpolation(body: string): string[] {
  const bad: string[] = [];
  let m: RegExpExecArray | null;
  PLACEHOLDER_RE.lastIndex = 0;
  while ((m = PLACEHOLDER_RE.exec(body)) !== null) {
    if (!(ALLOWED_PLACEHOLDERS as readonly string[]).includes(m[1])) bad.push(m[1]);
  }
  return bad;
}

/**
 * Validate a block's metadata + body. Returns a list of human-readable errors
 * (empty = valid). Structural only — staleness is a SELECTION concern, see
 * `isSelectable`.
 */
export function validateBlock(meta: Partial<BlockMeta>, body: string): string[] {
  const e: string[] = [];
  const id = meta.id ?? "(missing id)";

  if (!meta.id || !ID_RE.test(meta.id)) {
    e.push(`${id}: id must match class.topic.agetier (lowercase, dot-separated)`);
  }
  if (!meta.blockType || !(BLOCK_TYPES as readonly string[]).includes(meta.blockType)) {
    e.push(`${id}: blockType must be one of ${BLOCK_TYPES.join("/")}`);
  } else if (meta.id && meta.id.split(".")[0] !== meta.blockType) {
    e.push(`${id}: id prefix "${meta.id.split(".")[0]}" must equal blockType "${meta.blockType}"`);
  }

  // Reserved: crisis content is the locked constant, never a file block.
  if (meta.blockType === "signpost" || meta.slot === "emergency") {
    e.push(`${id}: the emergency slot / signpost block is RESERVED for lib/signpost.ts (the hash-pinned locked constant) — it cannot be an editable file block`);
  }

  if (!meta.slot || !(SLOTS as readonly string[]).includes(meta.slot)) {
    e.push(`${id}: slot must be one of ${SLOTS.join("/")}`);
  }
  if (!meta.status || !(BLOCK_STATUSES as readonly string[]).includes(meta.status)) {
    e.push(`${id}: status must be draft/published/withdrawn`);
  }
  if (typeof meta.version !== "number" || meta.version < 1) {
    e.push(`${id}: version must be a positive number`);
  }
  if (typeof meta.weight !== "number") {
    e.push(`${id}: weight must be a number`);
  }

  const bands = meta.ageBands ?? [];
  for (const b of bands) {
    if (b !== "all" && !(AGE_BANDS as readonly string[]).includes(b)) {
      e.push(`${id}: ageBand "${b}" is not a canonical band or "all"`);
    }
  }
  for (const d of meta.domains ?? []) {
    if (!(EXPOSURE_DOMAINS as readonly string[]).includes(d)) {
      e.push(`${id}: domain "${d}" is not one of the six exposure domains`);
    }
  }
  for (const t of meta.triggers ?? []) {
    if (!t.key) e.push(`${id}: a trigger is missing its questionnaire key`);
    if (!["equals", "includes", "oneOf", "answered", "dontKnow"].includes(t.op)) {
      e.push(`${id}: trigger op "${t.op}" is invalid`);
    }
  }

  // A PUBLISHED block must carry its accountability + review fields.
  if (meta.status === "published") {
    if (!meta.publishedBy) e.push(`${id}: published block needs publishedBy`);
    if (!meta.checkedBy) e.push(`${id}: published block needs checkedBy`);
    if (!meta.publishedAt || !ISO_DATE_RE.test(meta.publishedAt)) {
      e.push(`${id}: published block needs an ISO publishedAt (YYYY-MM-DD)`);
    }
    if (!meta.reviewBy || !ISO_DATE_RE.test(meta.reviewBy)) {
      e.push(`${id}: published block needs an ISO reviewBy (YYYY-MM-DD)`);
    }
    // The mandatory second-reviewer rule is an INVARIANT, not just a check at
    // the publish transition: a high-risk block published with a single
    // reviewer must never even load (registry throws), let alone be assembled.
    if (meta.publishedBy && meta.checkedBy && !reviewersOk(meta, body)) {
      e.push(
        `${id}: HIGH-RISK block must have a distinct second reviewer — publishedBy (${meta.publishedBy}) and checkedBy (${meta.checkedBy}) cannot be the same`,
      );
    }
  }

  const badTokens = checkInterpolation(body);
  if (badTokens.length) {
    e.push(`${id}: body interpolates non-whitelisted placeholder(s): ${badTokens.join(", ")} (allowed: ${ALLOWED_PLACEHOLDERS.join(", ")})`);
  }

  return e;
}

/**
 * A block is SELECTABLE by the assembler only if it is published and its review
 * date has not passed (100 §3.4 gate + §3.6 health). Draft, withdrawn and stale
 * blocks are never assembled into a customer plan.
 */
export function isSelectable(block: Block, asOf: Date = new Date()): boolean {
  if (block.status !== "published") return false;
  if (!block.reviewBy) return false;
  // Defence in depth: even a hand-built block that dodged validateBlock can
  // never be selected into a plan if a high-risk block lacks a distinct
  // second reviewer (100 §162 mandatory-second-reviewer).
  if (!reviewersOk(block, block.body)) return false;
  return new Date(block.reviewBy + "T23:59:59Z").getTime() >= asOf.getTime();
}

/** Published-but-stale blocks — the input to the content-health gate (§3.6). */
export function isStale(block: Block, asOf: Date = new Date()): boolean {
  return block.status === "published" && (!block.reviewBy || !isSelectable(block, asOf));
}
