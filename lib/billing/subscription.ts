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

/** The day the DMCC Act 2024 subscription contract rules start for new contracts (UK calendar). */
export const DMCC_SUBSCRIPTIONS_START = "2027-01-01";

/**
 * The two ends of the period to cancel a payment, for the account and every notice alike (Astra, PR 78 rounds 5–6):
 * - statutory: the law's own end. On time (the cancellation information received by the payment day): the end of the
 *   14th UK day after the payment day. Late: the correction counts only if it is received within the 12 months
 *   beginning with the first day of the period (the day after the payment day). Then:
 *   - a first purchase made before 1 January 2027 (CCR 2013 reg 31(2)): the end of 14 days after the day received;
 *   - a renewal (SI 2026/1275 reg 6(3)(a)), or a first purchase from 1 January 2027 (reg 5(3)(a)): the 14 days begin
 *     with the day received, so they end 13 days after it.
 *   Never received, or received after those 12 months: CCR reg 31(3) ends 12 months after the ordinary end; regs
 *   5(3)(b) and 6(3)(b) end with the 12 months beginning with the ordinary end, one day sooner.
 * - promised: KeepWise's own promise, never earlier than the law: 14 days counted from the day after (receipt or
 *   payment), run to the end of the next working day (commercialRefundEnds); never received, or received after the 12
 *   months, 12 months after its ordinary end, also run to a working day.
 * - correctionLastDay: the last UK calendar day on which receipt can change the deadlines.
 */
export function cancelDeadlines(period: { paidAt: Date; cancelInfoAt: Date | null; renewal?: boolean }): {
  statutory: Date; promised: Date; correctionLastDay: string;
} {
  const paidDay = ukDate(period.paidAt);
  const dmcc = Boolean(period.renewal) || paidDay >= DMCC_SUBSCRIPTIONS_START;
  const statOrdinaryDay = addDays(paidDay, COMMERCIAL_REFUND_DAYS);
  const correctionLastDay = addDays(addMonths(addDays(paidDay, 1), 12), -1);
  const statLongestDay = dmcc ? addDays(addMonths(statOrdinaryDay, 12), -1) : addMonths(statOrdinaryDay, 12);
  const promisedOrdinary = commercialRefundEnds(period.paidAt);
  const promisedLongest = endOfUkDay(workingDayFrom(addMonths(ukDate(new Date(promisedOrdinary.getTime() - 1)), 12)));
  const latest = (...dates: Date[]) => new Date(Math.max(...dates.map((d) => d.getTime())));
  const longest = { correctionLastDay, statutory: endOfUkDay(statLongestDay), promised: latest(promisedLongest, endOfUkDay(statLongestDay)) };
  if (!period.cancelInfoAt) return longest;
  const infoDay = ukDate(period.cancelInfoAt);
  if (infoDay <= paidDay) return { correctionLastDay, statutory: endOfUkDay(statOrdinaryDay), promised: latest(promisedOrdinary, endOfUkDay(statOrdinaryDay)) };
  if (infoDay > correctionLastDay) return longest;
  const statutory = endOfUkDay(addDays(infoDay, dmcc ? COMMERCIAL_REFUND_DAYS - 1 : COMMERCIAL_REFUND_DAYS));
  const late = endOfUkDay(workingDayFrom(addDays(infoDay, COMMERCIAL_REFUND_DAYS)));
  const stat = latest(endOfUkDay(statOrdinaryDay), statutory);
  return { correctionLastDay, statutory: stat, promised: latest(promisedOrdinary, late, stat) };
}

/** When the 14 days to cancel this payment end, as the account honours them: KeepWise's promise (cancelDeadlines). */
export function cancelEnds(period: { paidAt: Date; cancelInfoAt: Date | null; renewal?: boolean }): Date {
  return cancelDeadlines(period).promised;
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
