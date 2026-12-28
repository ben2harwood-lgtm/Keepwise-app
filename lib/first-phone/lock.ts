import { PROGRESS_KEY } from "./progress";

/**
 * One writer at a time for the first-phone answers and ticks, in every tab of this browser. Reading and then writing
 * isn't safe on its own: two tabs can both report a save while one undoes the other (Astra R38 J01-2).
 */
export async function onlyWriter<T>(work: () => T): Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : navigator.locks;
  if (!locks) throw new Error("This browser can't keep two tabs apart");
  return await locks.request(PROGRESS_KEY, async () => work()) as T;
}

/**
 * The same, for work that must happen even when the browser has no locks or refuses one. `alone` tells the work whether
 * this tab holds the lock. Work nobody has just asked for must not replace anything saved without it (Q18 J01-1).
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
