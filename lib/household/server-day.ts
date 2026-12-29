"use client";

/**
 * What the server said the time was at the last account check in this page, and this page's own steady timer at that
 * moment. Records kept on the device are deleted by the calendar, so the day never comes from the device's clock, which
 * can be wrong or changed at any time (Astra roll-31 Q03 J01-8). The steady timer can't be set by anyone.
 */
let anchor: { now: number; timer: number; clock: number } | null = null;
/** An answer that took longer than this says too little about what the time is now. */
const SLOW_MS = 15_000;
/** The steady timer can stand still while a phone sleeps. Then it and the clock no longer agree, and neither is believed. */
const DRIFT_MS = 60_000;

/**
 * `asked` and `clock` are `performance.now()` and `Date.now()` when the server was asked. No time in the answer, or no
 * answer, leaves nothing to go by. A phone that slept while the answer was on its way leaves nothing new: the timer stood
 * still, so the answer looks quick, but its time is old (Astra roll-61 Q01 J01-3).
 */
export function trustServerTime(now: number | undefined, asked: number, clock: number): void {
  if (typeof now !== "number" || !Number.isFinite(now)) { anchor = null; return; }
  const timer = performance.now();
  const today = Date.now();
  if (timer - asked > SLOW_MS || Math.abs(today - clock - (timer - asked)) > DRIFT_MS) return;
  anchor = { now, timer, clock: today };
}

function serverNow(): number | null {
  if (!anchor) return null;
  const passed = performance.now() - anchor.timer;
  if (Math.abs(Date.now() - anchor.clock - passed) > DRIFT_MS) anchor = null;
  return anchor && anchor.now + passed;
}

function day(time: number): string {
  const date = new Date(time);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** The adult's own date by the server's clock. Null when it can't be told: then nothing may be deleted for its age. */
export function serverDay(): string | null {
  const now = serverNow();
  return now === null ? null : day(now);
}

/** The date to show and count from: the server's if it is known, or this device's. Never use it to delete anything. */
export const shownDay = (): string => serverDay() ?? day(Date.now());
