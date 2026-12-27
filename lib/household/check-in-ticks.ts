"use client";
/**
 * The steps ticked in the family check-in that's under way, so opening a link and coming back keeps your place.
 * Kept in this browser only, never sent, and not part of the shared plan. No names or answers: which steps are ticked,
 * whether they're open, the day of the first tick, which check-in they belong to, and which children (by number or
 * random tag) the phone step covered. The "member:" start matters: sign-out and a change of adult clear those keys
 * (lib/household/browser-privacy.ts).
 *
 * Several windows can be open, and any of them may show an older plan. So every write and delete waits its turn
 * (Web Locks, where the browser has them), looks at what is stored at that moment, and does nothing if this window's
 * check-in isn't the stored plan's.
 */
import { boolean, list, oneOf, readRecord, text, uniqueTextList, validDay } from "../../contracts/primitives";
import { MEMBER_SLICES_KEY } from "../member/state";
import { checkMember } from "./browser-privacy";
import { PHONES } from "./catalogue";
import { SLICE, addDays, readHouseholdMap, type HouseholdMap } from "./state";

export const TICKS_KEY = "member:check-in:v1";
/** Older ticks are from a check-in nobody finished, so it starts again. */
export const TICKS_DAYS = 30;
export const STEPS = ["changed", "again", "practice", "ai", "plan", "phones", "agreement"] as const;
export type Step = (typeof STEPS)[number];
/** `since` is the last check-in, or the day the plan was made while `first` is true. `day` is the first tick. */
export interface Ticks { v: 2; since: string; first: boolean; day: string; open: boolean; done: Step[]; kids: string[] }

type When = Pick<HouseholdMap, "madeOn" | "checkIns">;
type Home = When & Pick<HouseholdMap, "people">;

/** Each check-in has its own: finishing one always changes it, so its ticks can never be taken for the next one's. */
const mine = (map: When) => ({ since: map.checkIns.at(-1) ?? map.madeOn, first: map.checkIns.length === 0 });
const same = (a: { since: string; first: boolean }, b: { since: string; first: boolean }) => a.since === b.since && a.first === b.first;
/** Also over when the first tick is dated days ahead: the device's date was wrong then, or is now. One day is a tab open past midnight. */
const over = (day: string, today: string) => today >= addDays(day, TICKS_DAYS) || day > addDays(today, 1);

/** The children whose phones the phone step covers. */
export const phoneKids = (map: Pick<HouseholdMap, "people">): string[] =>
  map.people.filter(p => p.role === "child" && p.devices.some(d => PHONES.includes(d))).map(p => p.k ?? p.id).sort();

export function startTicks(map: When, today: string): Ticks {
  return { v: 2, ...mine(map), day: today, open: true, done: [], kids: [] };
}

const readShape = (value: unknown) => readRecord<Ticks>(value, {
  v: (x: unknown) => x === 2, since: validDay, first: boolean, day: validDay, open: boolean,
  done: uniqueTextList(oneOf(STEPS), STEPS.length), kids: list(text(20), 20),
});
function shapeOf(raw: string): Ticks | null {
  try { return readShape(JSON.parse(raw)); } catch { return null; }
}

/** The saved ticks if they belong to this check-in and aren't too old, else null. */
export function readTicks(value: unknown, map: When, today: string): Ticks | null {
  const ticks = readShape(value);
  return ticks && same(ticks, mine(map)) && !over(ticks.day, today) ? ticks : null;
}

/** The phone step's tick covered these children only. If they've changed since, it's asked again. */
export const kidsChanged = (ticks: Ticks | null, kids: string[]) => !!ticks?.kids.length && ticks.kids.join() !== kids.join();
export function settled(ticks: Ticks | null, kids: string[]): Ticks | null {
  return ticks && kidsChanged(ticks, kids) ? { ...ticks, done: ticks.done.filter(step => step !== "phones") } : ticks;
}

/** Changes not saved yet: true ticks a step, false unticks it. `day` is the first of them and never moves. */
export type Changes = Partial<Record<Step, boolean>>;
export interface Pending { day: string; changes: Changes; kids: string[] }
export function withPending(ticks: Ticks | null, pending: Pending | null, map: Home, today: string): Ticks | null {
  if (!pending || over(pending.day, today)) return ticks;
  const base = settled(ticks, phoneKids(map)) ?? startTicks(map, pending.day);
  const { phones } = pending.changes;
  // A phone tick waiting since before the children changed isn't a review of the ones there now.
  const covers = pending.kids.join() === phoneKids(map).join();
  const changes = phones && !covers ? { ...pending.changes, phones: false } : pending.changes;
  return { ...base, day: pending.day < base.day ? pending.day : base.day,
    done: STEPS.filter(step => changes[step] ?? base.done.includes(step)),
    kids: phones ? pending.kids : phones === false ? [] : base.kids };
}

const inTurn = async <T>(work: () => T): Promise<T> =>
  typeof navigator !== "undefined" && navigator.locks ? await navigator.locks.request(TICKS_KEY, () => work()) as T : work();

/** Is the check-in this window shows still the one in the stored plan? */
function upToDate(map: When): boolean {
  const slices = JSON.parse(window.localStorage.getItem(MEMBER_SLICES_KEY) ?? "null") as Record<string, unknown> | null;
  const stored = readHouseholdMap(slices?.[SLICE]);
  return !!stored && stored.madeOn === map.madeOn && same(mine(stored), mine(map));
}

/** What's stored now. `raw` is kept so a later clear can tell whether another window has changed it. */
export function loadTicks(map: When, today: string): { ticks: Ticks | null; raw: string | null } {
  try {
    checkMember();
    const raw = window.localStorage.getItem(TICKS_KEY);
    return { raw, ticks: raw === null ? null : readTicks(shapeOf(raw), map, today) };
  } catch { return { raw: null, ticks: null }; }
}

/** Delete ticks nothing can use again: too old, damaged or from another check-in. Returns the record if it wouldn't go. */
export async function tidyTicks(map: When, today: string): Promise<string | null> {
  let raw: string | null = null;
  try {
    return await inTurn(() => {
      checkMember();
      const found = window.localStorage.getItem(TICKS_KEY);
      if (found === null || !upToDate(map) || readTicks(shapeOf(found), map, today)) return null;
      raw = found;
      window.localStorage.removeItem(TICKS_KEY);
      return null;
    });
  } catch { return raw; }
}

export type Cleared = "cleared" | "changed" | "failed";
/** Delete this exact record, and never one another window has saved since. */
export async function clearTicks(expected: string | null): Promise<Cleared> {
  try {
    return await inTurn(() => {
      checkMember();
      const raw = window.localStorage.getItem(TICKS_KEY);
      if (raw === null) return "cleared";
      if (raw !== expected) return "changed";
      window.localStorage.removeItem(TICKS_KEY);
      return "cleared";
    });
  } catch { return "failed"; }
}

/** Delete the ticks of a check-in that has just been finished. Returns the record if it wouldn't go. */
export async function clearFinished(finished: When): Promise<string | null> {
  let raw: string | null = null;
  try {
    return await inTurn(() => {
      checkMember();
      const found = window.localStorage.getItem(TICKS_KEY);
      const ticks = found === null ? null : shapeOf(found);
      if (!ticks || !same(ticks, mine(finished))) return null;
      raw = found;
      window.localStorage.removeItem(TICKS_KEY);
      return null;
    });
  } catch { return raw; }
}

/** Ticks go with the plan. Does nothing while a plan is stored, such as one another window has just made. */
export async function clearWithPlan(): Promise<boolean> {
  try {
    return await inTurn(() => {
      checkMember();
      if (window.localStorage.getItem(TICKS_KEY) === null) return true;
      const slices = JSON.parse(window.localStorage.getItem(MEMBER_SLICES_KEY) ?? "null") as Record<string, unknown> | null;
      if (slices?.[SLICE] === undefined) window.localStorage.removeItem(TICKS_KEY);
      return true;
    });
  } catch { return false; }
}

/**
 * What this page still holds: changes not saved yet, and whether the steps are open. The card is taken off the page and
 * put back whenever the adult returns to the tab (sharing is checked again), so it can't hold these itself. In memory
 * only, for one adult and one check-in.
 */
export interface Held { pending: Pending | null; failed: boolean; open: boolean | null }
let held: { by: string; value: Held } | null = null;
export function heldFor(map: When, today: string): Held {
  let by = "";
  try { by = `${checkMember()?.owner ?? ""} ${map.madeOn} ${JSON.stringify(mine(map))}`; } catch { /* Nothing is kept for a page that is closing. */ }
  if (held?.by !== by) held = { by, value: { pending: null, failed: false, open: null } };
  const { value } = held;
  if (value.pending && over(value.pending.day, today)) Object.assign(value, { pending: null, failed: false });
  return value;
}

export type Saved = { result: "saved"; ticks: Ticks; raw: string } | { result: "failed" | "newer" };
/** Save the changes this page holds on top of what's stored now: another window may have ticked something since. */
export async function saveHeld(map: Home, today: string): Promise<Saved> {
  const mineNow = heldFor(map, today);
  try {
    return await inTurn((): Saved => {
      checkMember();
      if (!upToDate(map)) return { result: "newer" };
      const { pending } = mineNow;
      const raw = window.localStorage.getItem(TICKS_KEY);
      const stored = raw === null ? null : readTicks(shapeOf(raw), map, today);
      const ticks = withPending(stored, pending, map, today);
      if (!ticks) return { result: "failed" };
      const next = { ...ticks, open: mineNow.open ?? ticks.open };
      const text = JSON.stringify(next);
      window.localStorage.setItem(TICKS_KEY, text);
      Object.assign(mineNow, { pending: null, failed: false });
      return { result: "saved", ticks: next, raw: text };
    });
  } catch {
    mineNow.failed = mineNow.pending !== null;
    return { result: "failed" };
  }
}
