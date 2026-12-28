/** The Web Lock that every change to the household record holds across this browser's tabs (Astra R40 J01-1, Q18 J01-13). */
export const HOUSEHOLD_LOCK = "keepwise-household";
/**
 * Runs a check-and-write while holding HOUSEHOLD_LOCK, so a save, restore or clear in another tab of this browser waits
 * for it (Astra R40 J01-1). Where the browser has no Web Locks, it runs at once, as one step with nothing awaited inside.
 * `work`'s checks and writes must be one synchronous step. It may return a promise only to take the first-phone writers'
 * turn inside this lock (lib/first-phone/lock inTurn); the lock is held until that promise settles. Never ask for this
 * lock again inside it: the second request would wait for the first for ever.
 */
export function withHouseholdLock<T>(work: () => T): T | Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : (navigator as { locks?: { request?: unknown } }).locks;
  if (!locks || typeof locks.request !== "function") return work();
  return (locks as LockManager).request(HOUSEHOLD_LOCK, { mode: "exclusive" }, () => work());
}
