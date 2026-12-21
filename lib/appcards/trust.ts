/**
 * KW-APPCARDS trust pipeline. Decides, from a card and the source watcher's state, whether the card is shown,
 * shown as due for recheck, or withdrawn (hidden). It never edits a card: a person rechecks and either confirms the
 * changed source (scripts/appcards-watch.mjs --confirm URL) or corrects the card and moves its dates on.
 */
import { daysBetween, RECHECK_DAYS, validateCard, type AppCard, type CardSource } from "./schema";

/** The baseline is the first fetch or the last human-confirmed hash. */
export interface WatchedSource {
  baseline: string;
  current: string;
  fetchedOn: string;
  compared?: boolean;
  confirmedOn?: string;
}
export interface WatchState { sources: Record<string, WatchedSource> }

export type WithdrawReason = "invalid" | "expired" | "source-changed";
export type CardStatus =
  | { state: "live" }
  | { state: "recheck-due"; by: string }
  | { state: "withdrawn"; reasons: WithdrawReason[] };

export function sourceChanged(source: CardSource, watch: WatchState): boolean {
  const seen = watch.sources[source.url];
  return Boolean(seen && seen.current !== seen.baseline);
}

export function cardStatus(card: AppCard, watch: WatchState, today: string): CardStatus {
  const reasons: WithdrawReason[] = [];
  if (validateCard(card).length) reasons.push("invalid");
  if (!(today <= card.expiresOn)) reasons.push("expired");
  if (Array.isArray(card.sources) && card.sources.some((s) => sourceChanged(s, watch))) reasons.push("source-changed");
  if (reasons.length) return { state: "withdrawn", reasons };
  if (daysBetween(today, card.expiresOn) <= RECHECK_DAYS) return { state: "recheck-due", by: card.expiresOn };
  return { state: "live" };
}

export interface Partition {
  shown: { card: AppCard; status: Exclude<CardStatus, { state: "withdrawn" }> }[];
  withdrawn: { slug: string; reasons: WithdrawReason[] }[];
}

/** Withdrawn cards are left out entirely; the page lists only the cards still shown. */
export function partitionCards(cards: readonly AppCard[], watch: WatchState, today: string): Partition {
  const out: Partition = { shown: [], withdrawn: [] };
  for (const card of cards) {
    const status = cardStatus(card, watch, today);
    if (status.state === "withdrawn") out.withdrawn.push({ slug: card.slug, reasons: status.reasons });
    else out.shown.push({ card, status });
  }
  return out;
}

/**
 * What can be said about a source: the date it was read (recorded with the card) or, once the watcher has fetched
 * it and found it unchanged, the fetch date. Neither is a check of the setting in the app.
 */
export function sourceNote(source: CardSource, watch: WatchState): { kind: "read" | "fetched"; date: string } {
  const seen = watch.sources[source.url];
  if (seen && (seen.compared || seen.confirmedOn) && seen.current === seen.baseline && seen.fetchedOn > source.accessed) {
    return { kind: "fetched", date: seen.fetchedOn };
  }
  return { kind: "read", date: source.accessed };
}
