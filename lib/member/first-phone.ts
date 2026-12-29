import { checkMember } from "../household/browser-privacy";
import { SLICE, readHouseholdMap, type StoredMap } from "../household/state";
import { MAX_SLICES_CHARS, MEMBER_SLICES_KEY, parseStoredProgress } from "./state";
import { assemblePlan, type FactSet, type FirstPhonePlan as Plan } from "../first-phone/assemble";
import { answersNow, childrenFor } from "../first-phone/browser";
import type { AgeBand, ChildPhone, FirstPhoneChoices } from "../first-phone/choices";
import { onlyWriter } from "../first-phone/lock";
import type { Step } from "../first-phone/facts";
import { CHILD_NUMBERS, PROGRESS_KEY, migrateProgress, openRecord, planKey, sealRecord, type JulyProgress, type PhonePlans, type Progress } from "../first-phone/progress";

/**
 * The saved plan and ticks in this browser: reading them, changing the ticks, and saying whose answers they are.
 * Sends nothing.
 */

/** The plan from this device's answers, or null when there are none. Throws when saved answers can't be read. */
export function readSavedPlan(facts: FactSet<Step>, today: string): Plan<Step> | null {
  const { choices, problem } = answersNow();
  if (problem) throw new Error("Could not read saved choices"); // Never the same as "no answers".
  return choices && assemblePlan(facts, choices, today);
}

export const NO_PLANS: PhonePlans = { version: 3, child: 1, completed: {} };

/** What a page has seen of the saved ticks: false for none, their mark (openRecord), or true for ticks without one. */
export type Known = boolean | string;

/** Reads only. `phoneStepKeys` is every tick a record may hold (allKeys in FirstPhoneWalkthrough). "older" is a record from before plans were numbered. Throws when the record can't be read. */
export function readSavedProgress(phoneStepKeys: string[], phone: ChildPhone): { plans: PhonePlans; older: boolean; known: Known } {
  const raw = window.localStorage.getItem(PROGRESS_KEY);
  if (raw === null) return { plans: NO_PLANS, older: false, known: false };
  const { made, saved: stored } = openRecord(raw);
  const known = made ?? true;
  const saved = parseStoredProgress(stored, { phoneStepKeys });
  if (!saved) throw new Error("Unreadable first-phone progress");
  if (saved.version === 3) return { plans: saved, older: false, known };
  return { plans: migrateProgress(stored as JulyProgress | Progress, phone), older: true, known };
}

export type ProgressChange = (plans: PhonePlans) => PhonePlans;

/** The ticks this page is showing were cleared since: here, in another tab, or by signing out. */
export class ProgressCleared extends Error {}

/**
 * Makes the changes to the record as it is now, so another tab's ticks stay. Throws, with the saved record as it was, when
 * it can't be read or written, when another adult has signed in, or when this browser has no locks. `known` is
 * the record this page has seen: if it isn't there now, somebody cleared or replaced it, and a late save must not bring it
 * back or change the new one. The answer says what to pass as `known` next.
 * `first` runs in the same turn, before the ticks: it may name the child on the answers, and throw ProgressCleared.
 */
export function changeProgress(phoneStepKeys: string[], phone: ChildPhone, changes: readonly ProgressChange[], known: Known, first?: () => void): Promise<{ plans: PhonePlans; known: Known }> {
  return onlyWriter(() => {
    checkMember();
    const before = window.localStorage.getItem(PROGRESS_KEY);
    // A page that saw no ticks may not add to any that are there now: they can be another child's (Astra roll-72 Q02 J01-1).
    if (known === false ? before !== null : before === null || (openRecord(before).made ?? true) !== known) throw new ProgressCleared();
    first?.();
    const plans = changes.reduce((current, change) => change(current), readSavedProgress(phoneStepKeys, phone).plans);
    const raw = before === null ? sealRecord(plans) : sealRecord(plans, openRecord(before).made);
    window.localStorage.setItem(PROGRESS_KEY, raw);
    if (window.localStorage.getItem(PROGRESS_KEY) !== raw) throw new Error("Browser storage did not change");
    return { plans, known: openRecord(raw).made ?? true };
  });
}

/**
 * The number the household map gives the child this plan is for: the one child on the map in the plan's age band,
 * counted as the map counts (personLabel in lib/household/state.ts). Null when the map can't tell: no map, a single
 * child (the map then says "Your child"), no child of that age, or two of the same age.
 */
export function mapChildNumber(map: Pick<StoredMap, "people"> | null, ageBand: AgeBand): number | null {
  const children = map?.people.filter((p) => p.role === "child") ?? [];
  if (children.length < 2) return null;
  const matches = children.filter((p) => p.ageBand === ageBand);
  return matches.length === 1 ? children.indexOf(matches[0]) + 1 : null;
}

/** This browser's household map, read as the household page reads it. Null when there is none or it can't be read. */
export function storedHouseholdMap(): StoredMap | null {
  try {
    checkMember();
    const raw = window.localStorage.getItem(MEMBER_SLICES_KEY);
    if (raw === null || raw.length > MAX_SLICES_CHARS) return null;
    const slices: unknown = JSON.parse(raw);
    const map = typeof slices === "object" && slices !== null ? (slices as Record<string, unknown>)[SLICE] : undefined;
    return map === undefined ? null : readHouseholdMap(map);
  } catch {
    return null;
  }
}

/**
 * Whether these answers can be used with the open child's ticks (Astra R38 J01-1). They can once an adult has said
 * so. Before that, only when nothing could be mixed up: Child 1 is open, nobody has a tick, and the household map has one
 * child at most.
 */
export function answersBelong(plans: PhonePlans, choices: FirstPhoneChoices): boolean {
  const named = childrenFor(choices);
  if (named.includes(plans.child)) return true;
  const ticked = CHILD_NUMBERS.some((n) => (["iphone", "android"] as const).some((phone) =>
    Object.keys(plans.completed[planKey(n, phone)]?.completed ?? {}).length > 0));
  const children = storedHouseholdMap()?.people.filter((p) => p.role === "child").length ?? 0;
  return named.length === 0 && plans.child === 1 && !ticked && children < 2;
}
