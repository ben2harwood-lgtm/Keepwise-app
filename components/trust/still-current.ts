import { useEffect, useState } from "react";

/** Whether a check dated `on`, due again on `dueOn`, is still current on `today` (all YYYY-MM-DD). */
export function stillCurrent(on: string, dueOn: string, today: string): boolean {
  return on <= today && today <= dueOn;
}

const DAY_MS = 86_400_000;
/**
 * The longest single wait. A timer can fire late, or not at all, while the computer sleeps, so the answer is looked at
 * again at least once a minute rather than trusting one long timer to the boundary.
 */
const LONGEST_WAIT = 60_000;

/** What watchStillCurrent needs from the browser, so a test can stand in for it. */
export interface CheckClock {
  now(): number;
  document: Pick<Document, "addEventListener" | "removeEventListener" | "visibilityState">;
  window: Pick<Window, "addEventListener" | "removeEventListener">;
  setTimeout(run: () => void, ms: number): unknown;
  clearTimeout(timer: unknown): void;
}

/**
 * Tells `set` whether the check is current now, and again whenever that can have changed (Astra roll-65 Q01 J01-2 and
 * Q02 J01-2): at the start of the day after `dueOn` (UTC, the rule's day), waiting at most a minute at a time so a
 * timer held up by sleep can't leave it showing, and whenever the reader comes back to the
 * page: the tab shown again (visibilitychange), the window focused, or the page restored from the browser's history
 * cache (pageshow, which also fires after a back-forward cache restore, when no effect runs again). Returns the
 * function that stops watching.
 */
export function watchStillCurrent(on: string, dueOn: string, set: (current: boolean) => void, clock: CheckClock): () => void {
  let timer: unknown;
  const check = () => {
    clock.clearTimeout(timer);
    timer = undefined;
    const now = clock.now();
    const today = new Date(now).toISOString().slice(0, 10);
    const current = stillCurrent(on, dueOn, today);
    set(current);
    // The next moment the answer changes: the day it starts if it hasn't yet, the day after it's due if it's current.
    const next = today < on ? Date.parse(`${on}T00:00:00Z`) : current ? Date.parse(`${dueOn}T00:00:00Z`) + DAY_MS : NaN;
    if (Number.isFinite(next)) timer = clock.setTimeout(check, Math.min(Math.max(next - now, 0), LONGEST_WAIT));
  };
  const visible = () => {
    if (clock.document.visibilityState !== "hidden") check();
  };
  check();
  clock.document.addEventListener("visibilitychange", visible);
  clock.window.addEventListener("focus", check);
  clock.window.addEventListener("pageshow", check);
  return () => {
    clock.clearTimeout(timer);
    clock.document.removeEventListener("visibilitychange", visible);
    clock.window.removeEventListener("focus", check);
    clock.window.removeEventListener("pageshow", check);
  };
}

/**
 * What the reader's browser has found about a check, kept up to date (watchStillCurrent): "unknown" until it has
 * looked, which is all a page sent from the server or read without JavaScript ever has, then "current" or "overdue".
 * Anything that shows a check date shows it only once this is "current" (Astra roll-101 Q01 J01-2, Q02 J01-1).
 */
export type CheckState = "unknown" | "current" | "overdue";

export function useCheckState(on: string, dueOn: string): CheckState {
  const [state, setState] = useState<CheckState>("unknown");
  useEffect(() => watchStillCurrent(on, dueOn, (current) => setState(current ? "current" : "overdue"), {
    now: () => Date.now(),
    document,
    window,
    setTimeout: (run, ms) => window.setTimeout(run, ms),
    clearTimeout: (timer) => window.clearTimeout(timer as number),
  }), [on, dueOn]);
  return state;
}
