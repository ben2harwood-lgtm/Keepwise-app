/** Whether a household change was stored. A promise while another tab may hold the household lock; at once without locks. */
export type Saving = boolean | Promise<boolean>;

/** Goes on only once the change is known to be stored, or not. */
export function afterSave<T>(saving: Saving, next: (saved: boolean) => T): T | Promise<T> {
  return typeof saving === "boolean" ? next(saving) : saving.then(next);
}

/** One write, now or once it is its turn, and what follows it either way. */
export function settle<T, R>(write: () => T | Promise<T>, done: (value: T) => R, failed: (error: unknown) => R): R | Promise<R> {
  try {
    const value = write();
    return value instanceof Promise ? value.then(done).catch(failed) : done(value);
  } catch (error) { return failed(error); }
}
