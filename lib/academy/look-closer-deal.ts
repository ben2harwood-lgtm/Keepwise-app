/**
 * Dealing the "Look closer" cards. Kept apart from the cards themselves (lib/academy/look-closer.ts), which the page
 * passes in for signed-in members, so the academy's lessons never sit in a client script anyone can download.
 */
import type { Step } from "../../components/course/types";
import type { TrackId } from "./tracks";

export type ChoiceStep = Extract<Step, { kind: "choice" }>;
export interface Card { id: string; track: TrackId; activity: string; step: ChoiceStep }
/** One age's cards, as the page passes them to the player. */
export interface CardTrack { id: TrackId; name: string; cards: readonly Card[] }

export const ROUND_SIZE = 3;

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
