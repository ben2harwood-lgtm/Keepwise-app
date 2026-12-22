"use client";
/**
 * The steps ticked in the family check-in that's under way, so opening a link and coming back keeps your place.
 * Kept in this browser only: step names, whether the steps are open, the day of the first tick and the last check-in's
 * day. Never sent, and not part of the shared plan. Finishing the check-in removes it. The "member:" start matters:
 * sign-out and a change of adult clear those keys (lib/household/browser-privacy.ts).
 */
import { boolean, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import { checkMember } from "./browser-privacy";
import { addDays, type HouseholdMap } from "./state";

export const TICKS_KEY = "member:check-in:v1";
/** Older ticks are from a check-in nobody finished, so it starts again. */
export const TICKS_DAYS = 30;
export const STEPS = ["changed", "again", "practice", "ai", "plan", "phones", "agreement"] as const;
export type Step = (typeof STEPS)[number];
export interface Ticks { v: 1; since: string; day: string; open: boolean; done: Step[] }

const sinceOf = (map: Pick<HouseholdMap, "madeOn" | "checkIns">) => map.checkIns.at(-1) ?? map.madeOn;

export function startTicks(map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): Ticks {
  return { v: 1, since: sinceOf(map), day: today, open: true, done: [] };
}

/** The saved ticks if they belong to this check-in, else null. */
export function readTicks(value: unknown, map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): Ticks | null {
  const ticks = readRecord<Ticks>(value, {
    v: (x: unknown) => x === 1, since: validDay, day: validDay, open: boolean, done: uniqueTextList(oneOf(STEPS), STEPS.length),
  });
  return ticks && ticks.since === sinceOf(map) && ticks.day <= today && today < addDays(ticks.day, TICKS_DAYS) ? ticks : null;
}

export function loadTicks(map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): Ticks | null {
  try {
    checkMember();
    const raw = window.localStorage.getItem(TICKS_KEY);
    return raw === null ? null : readTicks(JSON.parse(raw), map, today);
  } catch { return null; }
}

export function saveTicks(ticks: Ticks | null): boolean {
  try {
    checkMember();
    if (ticks) window.localStorage.setItem(TICKS_KEY, JSON.stringify(ticks));
    else window.localStorage.removeItem(TICKS_KEY);
    return true;
  } catch { return false; }
}
