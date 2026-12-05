import { id, list, validDay, versionTag } from "../../../contracts/primitives";

type RuleKind = "request" | "context";

export interface RuleRecord {
  readonly id: string;
  readonly version: string;
  readonly status: string;
  readonly language: string;
  readonly kind: string;
  readonly patterns: readonly { readonly actions: readonly string[]; readonly objects: readonly string[] }[];
  readonly adviceVersion: string;
  readonly explanationId: string;
  readonly actionId: string;
}

export interface RulePack {
  readonly version: string;
  readonly status: string;
  readonly language: string;
  readonly rules: readonly RuleRecord[];
}

/** The caller supplies only metadata, drawn from the same advice release as the display copy. */
export interface AdvicePack {
  readonly version: string;
  readonly status: string;
  readonly blocks: readonly {
    readonly id: string;
    readonly version: string;
    readonly actionId: string;
    readonly status: string;
    readonly reviewer: { readonly id: string; readonly role: string } | null;
    readonly reviewedOn: string | null;
    readonly expiresOn: string | null;
  }[];
}

type AdviceBlock = AdvicePack["blocks"][number];

export interface CompiledRule {
  id: string;
  kind: RuleKind;
  pattern: RegExp;
  adviceVersion: string;
  explanationId: string;
  actionId: string;
  advice: AdviceBlock | undefined;
}

const WORD = "[\\p{L}\\p{M}\\p{N}'-]";
const SPACE = "(?:[ \\t\\u00a0]{1,8}|[ \\t\\u00a0]{0,4}(?:\\r\\n|\\n|\\r)[ \\t\\u00a0]{0,4})";
const OBJECT_GAP = `${SPACE}(?:(?:me|us)${SPACE})?(?:(?:my|our|your|the|a|their|some|this|that)${SPACE})?`;
const AMOUNT = "[$£€][0-9]{1,8}(?:[.,][0-9]{2})?";
const PHRASE = /^[a-z]+(?:['-][a-z]+| [a-z]+)*$/;

function isObjectPhrase(phrase: unknown): phrase is string {
  return phrase === "@amount" || isPhrase(phrase);
}

function isPhrase(phrase: unknown): phrase is string {
  return typeof phrase === "string" && phrase.length <= 60 && PHRASE.test(phrase);
}

function alternatives(phrases: readonly string[]): string {
  const longestFirst = [...phrases].sort((first, second) => second.length - first.length);
  return `(?:${longestFirst.map((phrase) => phrase === "@amount" ? AMOUNT : phrase.replace(/ /g, SPACE)).join("|")})`;
}

function compileRule(rule: RuleRecord, advice: AdviceBlock | undefined): CompiledRule | null {
  if (!id(rule.id) || !versionTag(rule.version) || !versionTag(rule.adviceVersion) || !id(rule.explanationId) || !id(rule.actionId)
    || rule.language !== "en" || (rule.kind !== "request" && rule.kind !== "context")
    || !Array.isArray(rule.patterns) || rule.patterns.length < 1 || rule.patterns.length > 6) return null;
  const variants = [];
  for (const { actions, objects } of rule.patterns) {
    if (!list(isPhrase, 24, 1)(actions) || !list(isObjectPhrase, 24)(objects)
      || (rule.kind === "context") !== (objects.length === 0)) return null;
    const object = objects.length ? OBJECT_GAP + alternatives(objects) : "";
    variants.push(alternatives(actions) + object);
  }
  return {
    id: rule.id,
    kind: rule.kind,
    pattern: new RegExp(`(?<!${WORD})(?:${variants.join("|")})(?!${WORD})`, "giu"),
    adviceVersion: rule.adviceVersion,
    explanationId: rule.explanationId,
    actionId: rule.actionId,
    advice,
  };
}

export function compileRules(rules: RulePack, advice: AdvicePack, mode: "published" | "development"): CompiledRule[] | null {
  const eligible = (status: string) => status === "published" || (mode === "development" && status === "draft");
  if (!versionTag(rules.version) || !versionTag(advice.version) || rules.language !== "en"
    || !eligible(rules.status) || !eligible(advice.status) || rules.rules.length > 16 || advice.blocks.length > 24
    || new Set(rules.rules.map((rule) => rule.id)).size !== rules.rules.length
    || new Set(advice.blocks.map((block) => block.id)).size !== advice.blocks.length) return null;

  const adviceById = new Map(advice.blocks.map(({ id, actionId, version, status, reviewer, reviewedOn, expiresOn }) => [
    id, { id, actionId, version, status, reviewer: reviewer && { id: reviewer.id, role: reviewer.role }, reviewedOn, expiresOn },
  ]));
  const compiled: CompiledRule[] = [];
  for (const rule of rules.rules) {
    if (!eligible(rule.status)) continue;
    const usable = compileRule(rule, adviceById.get(rule.explanationId));
    if (!usable) return null;
    compiled.push(usable);
  }
  return compiled.some((rule) => rule.kind === "request") ? compiled : null;
}

export function hasCurrentAdvice(
  rule: CompiledRule, today: string, mode: "published" | "development",
): boolean {
  const block = rule.advice;
  if (!block || rule.adviceVersion !== block.version || rule.actionId !== block.actionId || !validDay(today)) return false;
  if (block.expiresOn !== null && (!validDay(block.expiresOn) || block.expiresOn <= today)) return false;
  if (block.status === "draft" && mode === "development") return true;
  return block.status === "published" && id(block.reviewer?.id)
    && typeof block.reviewer?.role === "string" && Boolean(block.reviewer.role.trim()) && validDay(block.reviewedOn) && block.reviewedOn <= today
    && (block.expiresOn === null || block.expiresOn > block.reviewedOn);
}
