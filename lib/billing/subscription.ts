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

/** UK calendar date of the first renewal for a payment made now (the date checkout shows: foundingFirstRenewal). */
export function foundingFirstRenewalDay(now: Date): string {
  return ukDate(foundingFirstRenewal(now));
}

import { addDays, endOfUkDay, refundDayEnds, startOfUkDay, ukBankHolidays, ukDate, workingDayFrom, UK_EXTRA_BANK_HOLIDAYS } from "./uk-days.mjs";
// The UK calendar rules (days, bank holidays in every nation, working days) live in uk-days.mjs, shared with the
// local stand-in.
export { endOfUkDay, startOfUkDay, ukBankHolidays, ukDate, workingDayFrom, UK_EXTRA_BANK_HOLIDAYS };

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
 * promise, on the same clock, for every renewal), or the next working day when that day is a weekend or a bank
 * holiday anywhere in the UK. A purchase at 10:00 on Thursday 3 December 2026 can be cancelled until the end of Thursday 17 December;
 * one on Friday 11 December, until the end of Tuesday 29 December (25 and 28 are bank holidays).
 */
export function commercialRefundEnds(paidAt: Date): Date {
  return refundDayEnds(paidAt);
}

export interface PaidPeriod {
  /** When the payment was captured. */
  paidAt: Date;
  /** True for a yearly renewal payment (not the first payment). */
  renewal: boolean;
  refunded: boolean;
  /**
   * When the cancellation information for this payment reached the buyer on a durable medium: the purchase
   * confirmation for the first payment, the post-renewal notice for a renewal (lib/notices, recorded with
   * kws_note_cancel_info). Null until then: the period to cancel runs on (cancelEnds).
   */
  cancelInfoAt: Date | null;
}

/** UK calendar day n months after the given one (the last day of the month when it is shorter). */
function addMonths(isoDay: string, months: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/**
 * When the 14 days to cancel this payment end, with the extension the law gives when the buyer was not sent the
 * cancellation information (Consumer Contracts Regulations 2013 reg 31; the same shape for a missed post-renewal
 * notice): sent on time, the end of the 14th UK day after the payment day (commercialRefundEnds); sent later, the
 * end of the 14th UK day after the day it was sent, if that is later; never sent, 12 months after the ordinary end.
 */
export function cancelEnds(period: Pick<PaidPeriod, "paidAt" | "cancelInfoAt">): Date {
  const ordinary = commercialRefundEnds(period.paidAt);
  const lastDay = ukDate(new Date(ordinary.getTime() - 1));
  const longest = endOfUkDay(workingDayFrom(addMonths(lastDay, 12)));
  if (!period.cancelInfoAt) return longest;
  if (ukDate(period.cancelInfoAt) <= ukDate(period.paidAt)) return ordinary;
  const late = endOfUkDay(workingDayFrom(addDays(ukDate(period.cancelInfoAt), COMMERCIAL_REFUND_DAYS)));
  return new Date(Math.min(longest.getTime(), Math.max(ordinary.getTime(), late.getTime())));
}

export type RefundRight = "commercial" | null;

/**
 * Whether this payment can be refunded now, in full. One rule for every payment: until cancelEnds (the end of the
 * 14th UK day after the day it was paid, or later when the cancellation information was sent late or not at all).
 * That covers the statutory cancellation period for the first purchase (CCR 2013) and any statutory renewal period
 * (DMCC Act 2024 s265, coolingOffEnds, the same day), so no payment needs a second rule. A refund also ends the
 * membership.
 */
export function refundRight(period: PaidPeriod, now: Date): RefundRight {
  if (period.refunded || period.paidAt.getTime() > now.getTime()) return null;
  return now.getTime() < cancelEnds(period).getTime() ? "commercial" : null;
}
