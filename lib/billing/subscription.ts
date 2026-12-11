/**
 * Subscription rules as pure functions (docs/launch/SUBSCRIPTIONS.md, step 2a).
 * No database, provider or clock access here: callers pass times in, so every rule is testable.
 * Nothing in this module grants access or moves money.
 */
export const FIRST_YEAR_DAYS = 365;
export const COMMERCIAL_REFUND_DAYS = 14;
export const COOLING_OFF_DAYS = 14;

/** When founding access opens: the moment the buyer pays (Ben, 11 Dec 2026: charge on the day access starts). */
export function foundingAccessStart(paidAt: Date): Date {
  return paidAt;
}

/**
 * The first renewal of a founding membership: 365 UK calendar days after the UK day access opens, at the
 * same UK clock time. So the date a buyer sees at checkout on a given UK day is the date they get, whatever
 * time of that day they pay and whatever the clocks or a leap day do. The one rule for checkout, binding
 * and the first invoice (lib/billing/subscription-events.ts).
 */
export function foundingFirstRenewal(paidAt: Date): Date {
  const opens = foundingAccessStart(paidAt);
  const day = ukDate(opens);
  const intoDay = opens.getTime() - startOfUkDay(day).getTime();
  const renewalDay = addDays(day, FIRST_YEAR_DAYS);
  // A 25-hour day (clocks back) could push a late payment past midnight: keep it on the renewal day.
  return new Date(Math.min(startOfUkDay(renewalDay).getTime() + intoDay, endOfUkDay(renewalDay).getTime() - 60_000));
}

/** UK calendar date (as at checkout on `now`) of the first renewal for a payment made that UK day. */
export function foundingFirstRenewalDay(now: Date): string {
  return addDays(ukDate(now), FIRST_YEAR_DAYS);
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

/** The instant a UK calendar day starts: 00:00 London time. */
export function startOfUkDay(isoDay: string): Date {
  return endOfUkDay(addDays(isoDay, -1));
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

/**
 * The 14-day cancellation period for any payment, first or renewal: it ends at the end of the 14th UK day
 * after the day of payment (Consumer Contracts Regulations 2013 reg 30 for the first purchase; our own
 * promise, on the same clock, for every renewal). A purchase at 10:00 on 3 December can be cancelled until
 * the end of 17 December.
 */
export function commercialRefundEnds(paidAt: Date): Date {
  return endOfUkDay(addDays(ukDate(paidAt), COMMERCIAL_REFUND_DAYS));
}

export interface PaidPeriod {
  /** When the payment was captured. */
  paidAt: Date;
  /** True for a yearly renewal payment (not the first payment). */
  renewal: boolean;
  refunded: boolean;
}

export type RefundRight = "commercial" | null;

/**
 * Whether this payment can be refunded now. One window for every payment: to the end of the 14th UK day
 * after the day it was paid (commercialRefundEnds). That covers the statutory cancellation period for the
 * first purchase (CCR 2013) and any statutory renewal period (DMCC Act 2024 s265, coolingOffEnds, the same
 * day), so no payment needs a second rule. A refund also ends the membership.
 */
export function refundRight(period: PaidPeriod, now: Date): RefundRight {
  if (period.refunded || period.paidAt.getTime() > now.getTime()) return null;
  return now.getTime() < commercialRefundEnds(period.paidAt).getTime() ? "commercial" : null;
}
