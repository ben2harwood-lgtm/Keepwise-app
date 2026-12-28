"use client";

/**
 * How far this device's clock is ahead of the server's, as of the last account check in this page. Records kept on the
 * device are dated and deleted by the calendar, so a wrong clock must not delete one early or keep one too long.
 */
let ahead = 0;

export function trustServerTime(now: number | undefined): void {
  if (typeof now === "number" && Number.isFinite(now)) ahead = Date.now() - now;
}

/** The adult's own date by the server's clock, or by this device's if the server hasn't answered. */
export function trustedToday(): string {
  const now = new Date(Date.now() - ahead);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
