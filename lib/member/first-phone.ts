import { checkMember } from "../household/browser-privacy";
import { SLICE, readHouseholdMap, type StoredMap } from "../household/state";
import { MAX_SLICES_CHARS, MEMBER_SLICES_KEY, parseStoredProgress } from "./state";
import { assemblePlan, type FactSet, type FirstPhonePlan as Plan } from "../first-phone/assemble";
import { answersFor, readAnswers, storedAnswers } from "../first-phone/browser";
import type { AgeBand, ChildPhone } from "../first-phone/choices";
import type { Step } from "../first-phone/facts";
import { CHILD_NUMBERS, PROGRESS_KEY, migrateProgress, planKey, type PhonePlans } from "../first-phone/progress";

/**
 * The saved plan and ticks in this browser: reading them, changing the ticks, and saying whose answers they are.
 * Sends nothing.
 */

/** The plan from this device's answers, or null when there are none. Throws when saved answers can't be read. */
export function readSavedPlan(facts: FactSet<Step>, today: string): Plan<Step> | null {
  const saved = readAnswers();
  if (saved) return assemblePlan(facts, saved, today);
  if (storedAnswers().state === "blocked") throw new Error("Could not read saved choices"); // Never the same as "no answers".
  return null;
}

export const NO_PLANS: PhonePlans = { version: 3, child: 1, completed: {} };

/** Reads only. `phoneStepKeys` is every tick a record may hold (allKeys in FirstPhoneWalkthrough). "older" is a record from before plans were numbered. Throws when the record can't be read. */
export function readSavedProgress(phoneStepKeys: string[], phone: ChildPhone): { plans: PhonePlans; older: boolean } {
  const raw = window.localStorage.getItem(PROGRESS_KEY);
  if (raw === null) return { plans: NO_PLANS, older: false };
  const saved = parseStoredProgress(JSON.parse(raw), { phoneStepKeys });
  if (!saved) throw new Error("Unreadable first-phone progress");
  if (saved.version === 3) return { plans: saved, older: false };
  return { plans: migrateProgress(JSON.parse(raw), phone), older: true };
}

export type ProgressChange = (plans: PhonePlans) => PhonePlans;

/**
 * One writer at a time, in every tab of this browser. Reading and then writing isn't safe on its own: two tabs can both
 * report a save while one undoes the other (Astra R38 J01-2).
 */
async function onlyWriter<T>(work: () => T): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) throw new Error("This browser can't keep two tabs apart");
  return await locks.request(PROGRESS_KEY, async () => work()) as T;
}

/**
 * Makes the changes to the record as it is now, so another tab's ticks stay. Throws, with the saved record as it was, when
 * it can't be read or written, or when this browser has no locks.
 */
export function changeProgress(phoneStepKeys: string[], phone: ChildPhone, changes: readonly ProgressChange[]): Promise<PhonePlans> {
  return onlyWriter(() => {
    const plans = changes.reduce((current, change) => change(current), readSavedProgress(phoneStepKeys, phone).plans);
    const raw = JSON.stringify(plans);
    window.localStorage.setItem(PROGRESS_KEY, raw);
    if (window.localStorage.getItem(PROGRESS_KEY) !== raw) throw new Error("Browser storage did not change");
    return plans;
  });
}

/** For replacing or clearing the whole record. Without locks no tab can save ticks, so there is nobody to wait for. */
export async function withoutTicking<T>(work: () => T): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks ? onlyWriter(work) : work();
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
 * Whether the answers on show can be used with the open child's ticks (Astra R38 J01-1). They can once an adult has said
 * so. Before that, only when nothing could be mixed up: Child 1 is open, nobody has a tick, and the household map has one
 * child at most.
 */
export function answersBelong(plans: PhonePlans): boolean {
  if (answersFor().includes(plans.child)) return true;
  const ticked = CHILD_NUMBERS.some((n) => (["iphone", "android"] as const).some((phone) =>
    Object.keys(plans.completed[planKey(n, phone)]?.completed ?? {}).length > 0));
  const children = storedHouseholdMap()?.people.filter((p) => p.role === "child").length ?? 0;
  return answersFor().length === 0 && plans.child === 1 && !ticked && children < 2;
}
