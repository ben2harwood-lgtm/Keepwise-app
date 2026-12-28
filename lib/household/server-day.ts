"use client";

/**
 * How far this device's clock is ahead of the server's, as of the last account check in this page. Records kept on the
 * device are dated and deleted by the calendar, so a wrong clock must not delete one early or keep one too long.
 */
let ahead = 0;
let known = false;
/** An answer that took longer than this says too little about what the time is now. */
const SLOW_MS = 15_000;

/** `asked` is this device's own time when the server was asked. A phone can sleep before the answer arrives. */
export function trustServerTime(now: number | undefined, asked: number): void {
  if (typeof now !== "number" || !Number.isFinite(now) || Math.abs(Date.now() - asked) > SLOW_MS) return;
  ahead = Date.now() - now;
  known = true;
}

/** Whether the server has said what the time is. Nothing is deleted on this device's word alone while it could still be asked. */
export const serverTimeKnown = () => known;

/** The adult's own date by the server's clock, or by this device's if the server hasn't answered. */
export function trustedToday(): string {
  const now = new Date(Date.now() - ahead);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
