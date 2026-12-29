"use client";
/**
 * The steps ticked in the family check-in that's under way, so opening a link and coming back keeps your place.
 * Kept in this browser only, never sent, and not part of the shared plan. No names or answers: which steps are ticked,
 * whether they're open, the day of the first tick, which plan and check-in they belong to, which children (by number or
 * random tag) the phone step covered, and a random code for the last save. The "member:" start matters: sign-out and a change of adult clear those keys
 * (lib/household/browser-privacy.ts).
 *
 * What's stored is the only copy. A tick that can't be saved at once isn't kept anywhere to try later: the box goes back
 * to what's stored and says so. Several windows can be open, and any of them may show an older plan, so every save and
 * delete takes its turn (Web Locks), looks at what is stored at that moment, and does nothing if it no longer fits.
 * A browser without Web Locks can't take turns, so it offers no ticks and stores none.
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
/**
 * `plan` is the plan's own random tag. `since` is the last check-in, or the day the plan was made while `first` is true.
 * `day` is the first tick. `rev` is new with every write, so a delete can tell the record it was meant for from a later
 * one that says the same.
 */
export interface Ticks { v: 3; plan: string; since: string; first: boolean; day: string; rev: string; open: boolean; done: Step[]; kids: string[] }

type Home = Pick<HouseholdMap, "madeOn" | "checkIns" | "people">;

type Which = Pick<Ticks, "plan" | "since" | "first">;
/** The tag of the adult who made the plan, given when it's made (startMap). Plans from before that have none. */
const planOf = (map: Pick<HouseholdMap, "people">) => map.people.find(p => p.role === "you")?.k ?? "";
/** Each check-in has its own: finishing one always changes it, so its ticks can never be taken for the next one's. */
const mine = (map: Home): Which => ({ plan: planOf(map), since: map.checkIns.at(-1) ?? map.madeOn, first: map.checkIns.length === 0 });
/** The same, as text: changes when the plan or the check-in does. */
export const checkInId = (map: Home) => JSON.stringify(mine(map));
/**
 * Is `kept`, from a stored record or this window, `now`'s check-in? A plan made before plans had tags is given one when
 * sharing starts, so no tag then a tag is still one plan. A plan made today always has one, so this can't match it to
 * ticks left by an earlier plan, except one made that same day by the version before.
 */
const same = (kept: Which, now: Which) => (kept.plan === now.plan || kept.plan === "") && kept.since === now.since && kept.first === now.first;
const over = (day: string, today: string) => today >= addDays(day, TICKS_DAYS);

/** The children whose phones the phone step covers. */
export const phoneKids = (map: Pick<HouseholdMap, "people">): string[] =>
  map.people.filter(p => p.role === "child" && p.devices.some(d => PHONES.includes(d))).map(p => p.k ?? p.id).sort();

const newRev = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), byte => byte.toString(16).padStart(2, "0")).join("");
export function startTicks(map: Home, today: string): Ticks {
  return { v: 3, ...mine(map), day: today, rev: newRev(), open: true, done: [], kids: [] };
}

const readShape = (value: unknown) => readRecord<Ticks>(value, {
  v: (x: unknown) => x === 3, plan: x => x === "" || text(20)(x), since: validDay, first: boolean, day: validDay, rev: text(20), open: boolean,
  done: uniqueTextList(oneOf(STEPS), STEPS.length), kids: list(text(20), 20),
});
function shapeOf(raw: string): Ticks | null {
  try { return readShape(JSON.parse(raw)); } catch { return null; }
}

/**
 * What a stored record is to this check-in. "ahead": this check-in's, but first ticked later than this device's day, so
 * one of the two dates is wrong. Nobody can tell if it's too old, so it isn't shown or changed, and only the adult can delete it, with "Clear my ticks".
 * "useless": damaged, too old, or from another check-in or plan, whatever its date.
 */
export type Stored = { kind: "ticks"; ticks: Ticks } | { kind: "ahead" | "useless" };
export function readTicks(value: unknown, map: Home, today: string): Stored {
  const ticks = readShape(value);
  if (!ticks || !same(ticks, mine(map)) || over(ticks.day, today)) return { kind: "useless" };
  return ticks.day > today ? { kind: "ahead" } : { kind: "ticks", ticks };
}

/** The phone step's tick covered these children only. If they've changed since, it's asked again. */
export const kidsChanged = (ticks: Ticks | null, kids: string[]) => !!ticks?.kids.length && ticks.kids.join() !== kids.join();
export function settled(ticks: Ticks | null, kids: string[]): Ticks | null {
  return ticks && kidsChanged(ticks, kids) ? { ...ticks, done: ticks.done.filter(step => step !== "phones") } : ticks;
}

/** Ticks are offered only where windows can take turns to save them. */
export const canTick = () => typeof navigator !== "undefined" && !!navigator.locks;
/** Longer than any save or delete takes. After this the page says it didn't work. */
const TURN_MS = 5_000;
async function inTurn<T>(work: () => T): Promise<T> {
  // Nothing is ever saved without Web Locks, so a delete there has no other window's save to run into.
  if (!canTick()) return work();
  const waiting = new AbortController();
  const timer = setTimeout(() => waiting.abort(), TURN_MS);
  // Once its turn comes the work can't be stopped part of the way: a late abort does nothing.
  try { return await navigator.locks.request(TICKS_KEY, { signal: waiting.signal }, () => work()) as T; }
  finally { clearTimeout(timer); }
}

/** The household plan in this browser now, or null if there is none. */
type Plan = NonNullable<ReturnType<typeof readHouseholdMap>>;
function storedPlan(): Plan | null {
  const slices = JSON.parse(window.localStorage.getItem(MEMBER_SLICES_KEY) ?? "null") as Record<string, unknown> | null;
  const map = slices?.[SLICE];
  return map === undefined ? null : readHouseholdMap(map);
}
/** Is the check-in this window shows still the one in the stored plan? */
const current = (plan: Plan | null, map: Home): plan is Plan =>
  !!plan && plan.madeOn === map.madeOn && same(mine(map), mine(plan));

/** What's stored now. `raw` is kept so a clear can tell whether another window has changed it since. */
export interface Loaded { ticks: Ticks | null; raw: string | null; ahead: boolean }
export const NOTHING: Loaded = { ticks: null, raw: null, ahead: false };
export function loadTicks(map: Home, today: string): Loaded {
  try {
    checkMember();
    const raw = window.localStorage.getItem(TICKS_KEY);
    if (raw === null) return NOTHING;
    const found = readTicks(shapeOf(raw), map, today);
    return { raw, ticks: found.kind === "ticks" ? found.ticks : null, ahead: found.kind === "ahead" };
  } catch { return NOTHING; }
}

/**
 * "older": this window shows an older check-in. "children": the children with phones aren't the ones it shows.
 * "ahead": the ticks stored are dated later than this device's day.
 */
export type Saved = "saved" | "failed" | "older" | "children" | "ahead";
let latest: Promise<unknown> = Promise.resolve();
let underWay: Partial<Record<Step, boolean>> = {};
/** Settles once the saves this page has started are over, however they went. */
export const saving = () => latest;
/** The changes those saves are making. Kept here because the card can be taken off the page and put back meanwhile. */
export const savingSteps = () => underWay;
/** Tick or untick one step in what's stored now, or change nothing. */
export function saveTick(map: Home, step: Step, on: boolean, today: string): Promise<Saved> {
  underWay = { ...underWay, [step]: on };
  const save = saveStep(map, step, on, today).finally(() => {
    underWay = Object.fromEntries(Object.entries(underWay).filter(([other]) => other !== step));
  });
  latest = Promise.all([latest, save]);
  return save;
}
async function saveStep(map: Home, step: Step, on: boolean, today: string): Promise<Saved> {
  if (!canTick()) return "failed";
  try {
    return await inTurn((): Saved => {
      checkMember();
      const plan = storedPlan();
      if (!current(plan, map)) return "older";
      const covered = phoneKids(map);
      if (step === "phones" && phoneKids(plan).join() !== covered.join()) return "children";
      const raw = window.localStorage.getItem(TICKS_KEY);
      const found = raw === null ? null : readTicks(shapeOf(raw), map, today);
      if (found?.kind === "ahead") return "ahead";
      const now = found?.kind === "ticks" ? found.ticks : startTicks(map, today);
      const next: Ticks = { ...now, rev: newRev(), open: true, done: STEPS.filter(s => s === step ? on : now.done.includes(s)),
        kids: step === "phones" ? (on ? covered : []) : now.kids };
      if (next.done.length) window.localStorage.setItem(TICKS_KEY, JSON.stringify(next));
      else window.localStorage.removeItem(TICKS_KEY);
      return "saved";
    });
  } catch { return "failed"; }
}

/** Remember that the steps were set aside, if there are ticks to remember it with. */
export async function saveAside(map: Home, today: string): Promise<void> {
  if (!canTick()) return;
  try {
    await inTurn(() => {
      checkMember();
      const raw = window.localStorage.getItem(TICKS_KEY);
      if (raw === null || !current(storedPlan(), map)) return;
      const found = readTicks(shapeOf(raw), map, today);
      if (found.kind === "ticks") window.localStorage.setItem(TICKS_KEY, JSON.stringify({ ...found.ticks, rev: newRev(), open: false }));
    });
  } catch { /* The steps open again next time. No tick is lost. */ }
}

/** The stored record as it is, for Clear's snapshot (Astra H07 J01-3). False when the browser won't say. */
export function ticksRevision(): string | null | false {
  try { return window.localStorage.getItem(TICKS_KEY); } catch { return false; }
}
/** "changed": what's stored isn't what was to be deleted, so it was left. "failed" covers every other reason it may still be there. */
export type Cleared = "cleared" | "changed" | "failed";
async function remove(meant: (raw: string) => boolean): Promise<Cleared> {
  try {
    checkMember();
    if (window.localStorage.getItem(TICKS_KEY) === null) return "cleared";
    return await inTurn((): Cleared => {
      checkMember();
      const raw = window.localStorage.getItem(TICKS_KEY);
      if (raw === null) return "cleared";
      if (!meant(raw)) return "changed";
      window.localStorage.removeItem(TICKS_KEY);
      return window.localStorage.getItem(TICKS_KEY) === null ? "cleared" : "failed";
    });
  } catch { return "failed"; }
}
/** Delete this exact record, and never one another window has saved since. */
export const clearTicks = (expected: string | null) => remove(raw => raw === expected);
/** Delete ticks nothing can use again: too old, damaged, or from another check-in or plan. Never ones dated ahead. */
export const tidyTicks = (map: Home, today: string) => remove(raw => current(storedPlan(), map) && readTicks(shapeOf(raw), map, today).kind === "useless");
/** Delete the ticks of a check-in that has just been finished. */
export const clearFinished = (finished: Home) => remove(raw => { const ticks = shapeOf(raw); return !!ticks && same(ticks, mine(finished)); });
/**
 * Ticks go with their plan: delete any that aren't the stored plan's, whether there's no plan now or another has been made
 * since. True once they're gone. What's left then, if anything, belongs to the plan that's stored.
 */
export async function clearWithPlan(): Promise<boolean> {
  openHere = null;
  return await remove(raw => {
    const slices = JSON.parse(window.localStorage.getItem(MEMBER_SLICES_KEY) ?? "null") as Record<string, unknown> | null;
    if (slices?.[SLICE] === undefined) return true;
    const plan = storedPlan();
    // Whose ticks they are can't be told, so nothing is deleted and the page says they may still be here.
    if (!plan) throw new Error("Unreadable plan");
    const ticks = shapeOf(raw);
    return !ticks || (ticks.plan !== planOf(plan) && !same(ticks, mine(plan)));
  }) !== "failed";
}

/**
 * Whether the steps are open on this page. The card is taken off the page and put back whenever the adult returns to the
 * tab (sharing is checked again), so it can't hold this itself. In memory only, for one adult and one check-in. No ticks.
 */
let openHere: { by: string; open: boolean } | null = null;
const by = (map: Home) => `${checkMember()?.owner ?? ""} ${checkInId(map)}`;
export function keepOpen(map: Home, open: boolean): void {
  try { openHere = { by: by(map), open }; } catch { /* Nothing is kept for a page that is closing. */ }
}
export function openFor(map: Home): boolean | null {
  try { return openHere?.by === by(map) ? openHere.open : null; } catch { return null; }
}
