/**
 * KW-A8D: how long a household membership's access lasts, and when it can be renewed.
 *
 * The access period is a setting, MEMBERSHIP_ACCESS_DAYS, because the founder has not decided it.
 * Unset (or not a whole number from 1 to 9999): access never ends and there is nothing to renew,
 * exactly as before this piece. Set: access ends that many days after payment.
 *
 * Renewal is a one-off repeat payment for the same membership through the existing checkout. Nothing
 * renews by itself. Each payment adds one period that runs on from the later of the payment time and
 * the end of the access already held. The end is worked out from the payment times each time it is
 * read, so the database holds no end date and changing the setting changes every end consistently.
 * Pure functions only: safe for middleware and pages.
 */
export const RENEWAL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

/** The access period in days, or null when access never ends. */
export function membershipAccessDays(value: string | undefined = process.env.MEMBERSHIP_ACCESS_DAYS): number | null {
  return value && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : null;
}

/**
 * When access ends, from the paid times of the base purchase and every paid, unrefunded renewal.
 * null when the setting is off. With the setting on and no readable payment time, access has ended
 * (fail closed: an unreadable record never grants open-ended access).
 */
export function membershipEndsAt(paidTimes: readonly (string | null | undefined)[], days: number | null): string | null {
  if (days === null) return null;
  const times = paidTimes.map((t) => (typeof t === "string" ? Date.parse(t) : NaN)).filter(Number.isFinite).sort((a, b) => a - b);
  if (!times.length) return new Date(0).toISOString();
  let end = -Infinity;
  for (const paid of times) end = Math.max(paid, end) + days * DAY_MS;
  return new Date(end).toISOString();
}

/** Access is open when it never ends, or its end is still ahead. */
export function accessOpen(endsAt: string | null | undefined, now = Date.now()): boolean {
  if (endsAt === null || endsAt === undefined) return true;
  const end = Date.parse(endsAt);
  return Number.isFinite(end) && end > now;
}

/** Renewal is offered only when access has an end, and it has passed or is within the renewal window. */
export function renewalOpen(endsAt: string | null | undefined, now = Date.now()): boolean {
  if (endsAt === null || endsAt === undefined) return false;
  const end = Date.parse(endsAt);
  return !Number.isFinite(end) || end - now <= RENEWAL_WINDOW_DAYS * DAY_MS;
}

/** The end date in plain words, for example "15 November 2027". Shown only when the setting is on. */
export function endDateWords(endsAt: string | Date): string {
  return new Date(endsAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });
}
