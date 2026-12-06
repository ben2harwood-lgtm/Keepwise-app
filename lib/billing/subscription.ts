/**
 * Subscription rules as pure functions (docs/launch/SUBSCRIPTIONS.md, step 2a).
 * No database, provider or clock access here: callers pass times in, so every rule is testable.
 * Nothing in this module grants access or moves money.
 */
import { FOUNDING_ACCESS_START } from "../pricing";

const DAY_MS = 86_400_000;
export const FIRST_YEAR_DAYS = 365;
export const COMMERCIAL_REFUND_DAYS = 14;
export const COOLING_OFF_DAYS = 14;

/** When founding access opens: the founding start, or the payment time if later. */
export function foundingAccessStart(paidAt: Date, start = FOUNDING_ACCESS_START): Date {
  const opens = new Date(`${start}T00:00:00Z`);
  return paidAt.getTime() > opens.getTime() ? paidAt : opens;
}

/** The first renewal of a founding membership: 365 days after access opens. */
export function foundingFirstRenewal(paidAt: Date, start = FOUNDING_ACCESS_START): Date {
  return new Date(foundingAccessStart(paidAt, start).getTime() + FIRST_YEAR_DAYS * DAY_MS);
}

/** Calendar date (yyyy-mm-dd) of an instant in the UK. */
export function ukDate(at: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(at);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The instant a UK calendar day ends: 00:00 London time on the next day (GMT or BST). */
export function endOfUkDay(isoDay: string): Date {
  const [y, m, d] = isoDay.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d + 1);
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", hourCycle: "h23" }).format(new Date(utcMidnight));
  return new Date(hour === "01" ? utcMidnight - 3_600_000 : utcMidnight);
}

/** UK calendar day n days after the given one. */
function addDays(isoDay: string, days: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Statutory renewal cooling-off (DMCC Act 2024 s265(2)): ends at the end of the 14th day beginning
 * with the day after the renewal day, counted on the UK calendar.
 */
export function coolingOffEnds(renewedAt: Date): Date {
  return endOfUkDay(addDays(ukDate(renewedAt), COOLING_OFF_DAYS));
}

/** Our commercial promise: a full refund within 14 days (to the instant) of a payment. */
export function commercialRefundEnds(paidAt: Date): Date {
  return new Date(paidAt.getTime() + COMMERCIAL_REFUND_DAYS * DAY_MS);
}

export interface PaidPeriod {
  /** When the payment was captured. */
  paidAt: Date;
  /** True for a yearly renewal payment (not the first payment). */
  renewal: boolean;
  refunded: boolean;
}

export type RefundRight = "commercial" | "cooling-off" | null;

/**
 * Which right, if any, lets this payment be refunded now. Either is enough. A renewal inside the
 * statutory period cancels at once (cancelNow); a commercial refund also ends the membership.
 */
export function refundRight(period: PaidPeriod, now: Date): RefundRight {
  if (period.refunded || period.paidAt.getTime() > now.getTime()) return null;
  if (now.getTime() <= commercialRefundEnds(period.paidAt).getTime()) return "commercial";
  if (period.renewal && now.getTime() < coolingOffEnds(period.paidAt).getTime()) return "cooling-off";
  return null;
}
