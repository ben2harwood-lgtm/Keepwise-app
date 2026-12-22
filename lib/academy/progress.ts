/**
 * The "academy-progress" member slice (Team 11, Tier 2: browser storage; Children's Code).
 *
 * Kept in this browser only, inside the member slices record. What is kept: which academy activities the household
 * marked finished, and the day. Not who did it, no answers from the practice rounds, no scores, no names.
 * Written only when someone presses "Mark this activity done".
 */
import { readRecord, oneOf, validDay } from "../../contracts/primitives";
import { ACTIVITY_IDS } from "./activity-ids";

export const ACADEMY_SLICE = "academy-progress";
export const MAX_ACADEMY_CHARS = 7800;
export type AcademyProgress = { version: 1; done: Record<string, string> };
export const EMPTY_ACADEMY: AcademyProgress = { version: 1, done: {} };

/** "<track>/<activity>" for every activity that exists. */
export const ACTIVITY_KEYS: readonly string[] = Object.entries(ACTIVITY_IDS).flatMap(([track, ids]) => ids.map((id) => `${track}/${id}`));

export function readAcademyProgress(value: unknown): AcademyProgress | null {
  const stored = readRecord<AcademyProgress>(value, {
    version: oneOf([1]),
    done: (done) => {
      if (typeof done !== "object" || done === null || Array.isArray(done)) return false;
      const prototype = Object.getPrototypeOf(done);
      if (prototype !== Object.prototype && prototype !== null) return false;
      const keys = Reflect.ownKeys(done);
      return keys.length <= ACTIVITY_KEYS.length && keys.every((key) => {
        const property = Object.getOwnPropertyDescriptor(done, key);
        return typeof key === "string" && ACTIVITY_KEYS.includes(key) && !!property?.enumerable && "value" in property && validDay(property.value);
      });
    },
  });
  return stored && JSON.stringify(stored).length <= MAX_ACADEMY_CHARS ? stored : null;
}

export function markActivity(progress: AcademyProgress, key: string, done: boolean, day: string): AcademyProgress {
  if (!ACTIVITY_KEYS.includes(key) || !validDay(day)) return progress;
  const next = { ...progress.done };
  if (done) next[key] = next[key] ?? day; else delete next[key];
  return { version: 1, done: next };
}

export const doneIn = (progress: AcademyProgress, track: string) => Object.keys(progress.done).filter((k) => k.startsWith(`${track}/`)).length;
