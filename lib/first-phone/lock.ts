import { PROGRESS_KEY } from "./progress";

/** False in a browser without Web Locks. Nothing is ever kept there, because two tabs could undo each other (Q16 J01-3). */
export const locksHere = (): boolean => typeof navigator !== "undefined" && !!navigator.locks;

/**
 * One writer at a time for the first-phone answers and ticks, in every tab of this browser. Reading and then writing
 * isn't safe on its own: two tabs can both report a save while one undoes the other (Astra R38 J01-2).
 */
export async function onlyWriter<T>(work: () => T): Promise<T> {
  if (!locksHere()) throw new Error("This browser can't keep two tabs apart");
  return await navigator.locks.request(PROGRESS_KEY, async () => work()) as T;
}

/**
 * The same, for work that must happen even when the browser has no locks or refuses one. `alone` tells the work whether
 * this tab holds the lock. Without it, nothing saved may be replaced (Q18 J01-1, Q16 J01-3).
 */
export async function inTurn<T>(work: (alone: boolean) => T): Promise<T> {
  let begun = false;
  try {
    return await onlyWriter(() => { begun = true; return work(true); });
  } catch (error) {
    if (begun) throw error;
    return work(false);
  }
}
