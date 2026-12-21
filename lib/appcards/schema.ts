/**
 * KW-APPCARDS: the app and AI-companion card template and its validator (docs/APP-CARDS.md).
 *
 * A card says what an app is, who uses it, the settings a parent can look at, what to ask their child, when its
 * sources were last read and when it expires. Every setting names the dated sources it comes from and is shown as
 * "check in the app": a source being read or fetched is never the same as the setting being checked on the
 * family's own version, so the only basis allowed today is "source-only".
 */

export const CARD_KINDS = ["game", "social", "video", "messaging", "ai"] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** How we know a setting. Only "source-only" exists: nobody at Keepwise checks settings on a family's device. */
export type SettingBasis = "source-only";

export interface CardSource {
  id: string;
  title: string;
  publisher: string;
  /** https only. */
  url: string;
  /** Date the page was read, YYYY-MM-DD. */
  accessed: string;
  /** The repository file that records this source and date (a guide or source record). */
  repoRef: string;
}

export interface CardSetting {
  name: string;
  /** Where to look in the app, in the app maker's words. */
  where: string;
  /** What the setting does, as the source describes it. */
  what: string;
  /** Ids of this card's sources that the setting comes from. */
  sources: string[];
  basis: SettingBasis;
}

export interface AppCard {
  slug: string;
  name: string;
  kind: CardKind;
  whatItIs: string;
  whoUsesIt: string;
  settings: CardSetting[];
  askYourChild: string[];
  /** When this card's sources were last read, YYYY-MM-DD. */
  lastChecked: string;
  /** After this date the card is withdrawn until rechecked, YYYY-MM-DD. */
  expiresOn: string;
  sources: CardSource[];
}

/** A card may not live longer than this after its sources were last read. */
export const MAX_LIFE_DAYS = 120;
/** Within this many days of expiry a card shows "due for recheck". */
export const RECHECK_DAYS = 21;

/** Prices, buying and plan language never appear on a card. */
export const PRICING_TEXT = /£|\$|€|\bbuy\b|\bbuying\b|\bprices?\b|\bpricing\b|\bsubscribe\b|\bupgrade\b|\bcheckout\b|\bdiscount\b|\bfamily plus\b|\bworth\b|data-kw-buy/i;
/** Cards never claim that an app maker or anyone else endorses, approves or certifies them. */
export const ENDORSEMENT_TEXT = /\bendors\w*|\bapproved by\b|\bofficial partner|\bin partnership with\b|\bcertified\b|\baccredited\b|\brecommended by\b|\bverified\b|\bofficially\b/i;
/** Launch rule 4 words. */
export const PROMISE_TEXT = /\bsafe\b|\bprotected\b|\bguarantee/i;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !DAY.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

const text = (value: unknown) => typeof value === "string" && value.trim().length >= 2;

/** Every piece of copy on a card, for the wording checks. */
export function cardText(card: AppCard): string[] {
  return [card.name, card.whatItIs, card.whoUsesIt, ...card.askYourChild,
    ...card.settings.flatMap((s) => [s.name, s.where, s.what]),
    ...card.sources.flatMap((s) => [s.title, s.publisher])];
}

/** @returns problems; an empty list means the card may be shown (subject to the trust rules in trust.ts). */
export function validateCard(input: unknown): string[] {
  const card = input as AppCard;
  const at = typeof card?.slug === "string" ? card.slug : "(no slug)";
  const problems: string[] = [];
  const add = (p: string) => problems.push(`${at}: ${p}`);
  if (!card || typeof card !== "object") return [`${at}: not an object`];
  if (!SLUG.test(card.slug ?? "")) add("slug must be lower-case words joined by hyphens");
  for (const field of ["name", "whatItIs", "whoUsesIt"] as const) if (!text(card[field])) add(`${field} is required`);
  if (!CARD_KINDS.includes(card.kind)) add(`kind must be one of ${CARD_KINDS.join(", ")}`);
  if (!isDay(card.lastChecked)) add("lastChecked must be a date (YYYY-MM-DD)");
  if (!isDay(card.expiresOn)) add("expiresOn must be a date (YYYY-MM-DD)");
  if (isDay(card.lastChecked) && isDay(card.expiresOn)) {
    const life = daysBetween(card.lastChecked, card.expiresOn);
    if (life <= 0) add("expiresOn must be after lastChecked");
    if (life > MAX_LIFE_DAYS) add(`expiresOn must be within ${MAX_LIFE_DAYS} days of lastChecked`);
  }

  const ids = new Set<string>();
  if (!Array.isArray(card.sources) || card.sources.length === 0) add("at least one dated source is required");
  for (const s of Array.isArray(card.sources) ? card.sources : []) {
    const sid = s?.id ?? "(no id)";
    if (!SLUG.test(s?.id ?? "")) add(`source ${sid}: id must be lower-case words joined by hyphens`);
    if (ids.has(s?.id)) add(`source ${sid}: duplicate id`);
    ids.add(s?.id);
    if (!text(s?.title)) add(`source ${sid}: title is required`);
    if (!text(s?.publisher)) add(`source ${sid}: publisher is required`);
    if (!text(s?.repoRef)) add(`source ${sid}: repoRef (the repository file recording it) is required`);
    let url: URL | null = null;
    try { url = new URL(s?.url); } catch { url = null; }
    if (!url || url.protocol !== "https:" || url.username || url.password) add(`source ${sid}: url must be https`);
    if (!isDay(s?.accessed)) add(`source ${sid}: accessed must be a date (YYYY-MM-DD)`);
    else if (isDay(card.lastChecked) && s.accessed > card.lastChecked) add(`source ${sid}: accessed after lastChecked`);
  }

  if (!Array.isArray(card.settings) || card.settings.length === 0) add("at least one setting is required");
  for (const s of Array.isArray(card.settings) ? card.settings : []) {
    const name = s?.name ?? "(no name)";
    for (const field of ["name", "where", "what"] as const) if (!text(s?.[field])) add(`setting ${name}: ${field} is required`);
    if (s?.basis !== "source-only") add(`setting ${name}: basis must be "source-only" (check in the app)`);
    if (!Array.isArray(s?.sources) || s.sources.length === 0) add(`setting ${name}: name at least one source`);
    for (const id of Array.isArray(s?.sources) ? s.sources : []) if (!ids.has(id)) add(`setting ${name}: unknown source ${id}`);
  }

  if (!Array.isArray(card.askYourChild) || card.askYourChild.length === 0) add("at least one question to ask your child is required");
  for (const q of Array.isArray(card.askYourChild) ? card.askYourChild : []) {
    if (!text(q) || !q.trim().endsWith("?")) add(`ask your child: "${q}" must be a question`);
  }

  if (problems.length === 0) {
    for (const line of cardText(card)) {
      if (PRICING_TEXT.test(line)) add(`pricing or buying text: "${line}"`);
      if (ENDORSEMENT_TEXT.test(line)) add(`endorsement or verification claim: "${line}"`);
      if (PROMISE_TEXT.test(line)) add(`promise word: "${line}"`);
    }
  }
  return problems;
}
