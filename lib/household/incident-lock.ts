/**
 * The Web Lock that every change to a "Something's happened" record holds, and clearing a browser at sign-out too
 * (Astra roll-31 Q03 J01-9). It is always the innermost one: account (OWNER_KEY), then household (./lock.ts), then the
 * first-phone answers (../first-phone/lock.ts), then this.
 */
export const INCIDENT_LOCK = "keepwise:incidents";
/**
 * Runs `work` while no tab can be part way through saving such a record. A browser without Web Locks never saves one
 * (features/something-happened/browser.ts), so there is nothing to wait for and clearing still works.
 */
export function withIncidentLock<T>(work: () => T): T | Promise<T> {
  const locks = typeof navigator === "undefined" ? undefined : (navigator as { locks?: LockManager }).locks;
  if (!locks) return work();
  return locks.request(INCIDENT_LOCK, async () => work()) as Promise<T>;
}
