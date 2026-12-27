"use client";
/**
 * The steps ticked in the family check-in that's under way, so opening a link and coming back keeps your place.
 * Kept in this browser only: step names, whether the steps are open, the day it was started and the last check-in's
 * day. Never sent, and not part of the shared plan. Finishing the check-in removes it, and so does reading it once it
 * is too old, damaged or from a check-in that has since been finished. The "member:" start matters:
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

const readShape = (value: unknown) => readRecord<Ticks>(value, {
  v: (x: unknown) => x === 1, since: validDay, day: validDay, open: boolean, done: uniqueTextList(oneOf(STEPS), STEPS.length),
});

/** The saved ticks if they belong to this check-in, else null. */
export function readTicks(value: unknown, map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): Ticks | null {
  const ticks = readShape(value);
  return ticks && ticks.since === sinceOf(map) && ticks.day <= today && today < addDays(ticks.day, TICKS_DAYS) ? ticks : null;
}

function parsed(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return null; }
}

/** Nothing could use this record again. One from a newer check-in or a later day, saved by another tab, is kept. */
function spent(value: unknown, map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): boolean {
  const ticks = readShape(value);
  return !ticks || ticks.since < sinceOf(map) || today >= addDays(ticks.day, TICKS_DAYS);
}

export function loadTicks(map: Pick<HouseholdMap, "madeOn" | "checkIns">, today: string): Ticks | null {
  try {
    checkMember();
    const raw = window.localStorage.getItem(TICKS_KEY);
    if (raw === null) return null;
    const value = parsed(raw);
    const ticks = readTicks(value, map, today);
    if (!ticks && spent(value, map, today)) window.localStorage.removeItem(TICKS_KEY);
    return ticks;
  } catch { return null; }
}

/** The steps with these changes made: true ticks one, false unticks it. */
export type Changes = Partial<Record<Step, boolean>>;
export function withChanges(ticks: Ticks, changes: Changes): Ticks {
  return { ...ticks, done: STEPS.filter(step => changes[step] ?? ticks.done.includes(step)) };
}

export function saveTicks(ticks: Ticks | null): boolean {
  try {
    checkMember();
    if (ticks) window.localStorage.setItem(TICKS_KEY, JSON.stringify(ticks));
    else window.localStorage.removeItem(TICKS_KEY);
    return true;
  } catch { return false; }
}

/**
 * What this page still holds: changes the browser wouldn't save, and whether the steps are open. The card is taken off
 * the page and put back whenever the adult returns to the tab (sharing is checked again), so it can't hold these itself.
 * In memory only, for one adult and one check-in.
 */
export interface Held { changes: Changes; open: boolean }
let held: { by: string; value: Held } | null = null;
const holder = (map: Pick<HouseholdMap, "madeOn" | "checkIns">) => {
  try { return `${checkMember()?.owner ?? ""} ${map.madeOn} ${sinceOf(map)}`; } catch { return null; }
};
export function heldFor(map: Pick<HouseholdMap, "madeOn" | "checkIns">): Held | null {
  return held && held.by === holder(map) ? held.value : null;
}
export function hold(map: Pick<HouseholdMap, "madeOn" | "checkIns">, value: Held | null) {
  const by = holder(map);
  held = by === null || !value ? null : { by, value };
}
