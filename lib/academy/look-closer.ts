/**
 * "Look closer" practice (wave 3, item 10): short, repeatable rounds made from the academy's Spot the fakes choice
 * steps (lib/academy/tracks.ts). Nothing new is written here: the cards are the academy's own made-up cases, so they
 * keep its review and its rules. The rounds practise slowing down and checking the source. They never claim to tell
 * whether a real message is fake. Nothing chosen is saved or sent.
 */
import type { Step } from "../../components/course/types";
import { TRACKS, type TrackId } from "./tracks";

export type ChoiceStep = Extract<Step, { kind: "choice" }>;
export interface Card { id: string; track: TrackId; activity: string; step: ChoiceStep }

export const ROUND_SIZE = 3;

/** Steps that lean on an earlier one ("the same serum"), so they make no sense dealt on their own. By title. */
const LINKED = new Set([
  "When a friend is the source", "No label at all", "A trickier one", "When you can’t see the address",
  "A friend’s offer", "A bargain", "No app this time",
  "Your housemates already paid", "Who first?", "A code on a call", "A message inside your bank app", "Your bank warns you", "Before you read on", "Search for the gig",
]);

/** Every choice step in a Spot the fakes activity of an age track, in academy order (the age choice lists ages only). */
export const CARDS: readonly Card[] = TRACKS.filter((track) => track.id !== "adults").flatMap((track) => track.activities
  .filter((activity) => activity.pillar === "spot")
  .flatMap((activity) => activity.practice.flatMap((step, i) => step.kind === "choice" && !LINKED.has(step.title)
    ? [{ id: `${track.id}/${activity.id}/${i}`, track: track.id, activity: activity.id, step }] : [])));

/** Tracks that have at least one card, for the fixed age choice. */
export const CARD_TRACKS = TRACKS.filter((t) => CARDS.some((c) => c.track === t.id));

export function cardsFor(track: TrackId): Card[] {
  return CARDS.filter((c) => c.track === track);
}

/**
 * A shuffled deck.
 * `random` is a number in [0, 1) per swap; tests pass a fixed sequence.
 */
export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** The next round: up to ROUND_SIZE cards from `offset` in the deck, wrapping round so a short deck still fills it. */
export function roundFrom<T>(deck: readonly T[], offset: number): T[] {
  if (deck.length === 0) return [];
  const size = Math.min(ROUND_SIZE, deck.length);
  return Array.from({ length: size }, (_, i) => deck[(offset + i) % deck.length]);
}
