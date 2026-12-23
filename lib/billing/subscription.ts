/**
 * Subscription rules as pure functions (docs/launch/SUBSCRIPTIONS.md, step 2a).
 * No database, provider or clock access here: callers pass times in, so every rule is testable.
 * Nothing in this module grants access or moves money.
 */
export const FIRST_YEAR_DAYS = 365;
export const COMMERCIAL_REFUND_DAYS = 14;
export const COOLING_OFF_DAYS = 14;

/** Stripe can mark a paid annual subscription as trialing to align its first renewal. */
export function isRunningSubscriptionStatus(status: unknown): status is "active" | "trialing" {
  return status === "active" || status === "trialing";
}

/** A provider billing date in the target UTC month. Clamp only this month, never the original anchor. */
export function billingDate(anchor: Date, month: Date, offset: number): Date {
  const year = month.getUTCFullYear();
  const target = month.getUTCMonth() + offset;
  const last = new Date(Date.UTC(year, target + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, target, Math.min(anchor.getUTCDate(), last), anchor.getUTCHours(),
    anchor.getUTCMinutes(), anchor.getUTCSeconds(), anchor.getUTCMilliseconds()));
}

/** Monthly checkout estimates the provider cycle. The verified invoice supplies the actual date. */
export function firstRenewal(paidAt: Date, interval: "month" | "year" = "year"): Date {
  if (interval === "month") return billingDate(paidAt, paidAt, 1);
  const day = ukDate(paidAt);
  const intoDay = paidAt.getTime() - startOfUkDay(day).getTime();
  const renewalDay = addDays(day, FIRST_YEAR_DAYS);
  // A 25-hour day (clocks back) could push a late payment past midnight: keep it on the renewal day.
  return new Date(Math.min(startOfUkDay(renewalDay).getTime() + intoDay, endOfUkDay(renewalDay).getTime() - 60_000));
}

/**
 * The renewal after the one a reminder announces (Sch 23 para 38). Stripe keeps the billing anchor: the
 * anchor's day of the month at its time, or the month's last day when that day doesn't exist, and back to
 * the anchor's day afterwards (31 Jan, 28 Feb, 31 Mar). Monthly plans use the verified UTC cycle start.
 */
export function followingRenewal(renewsAt: Date, monthly: boolean, anchor: Date = renewsAt): Date {
  return billingDate(anchor, renewsAt, monthly ? 1 : 12);
}

import type { Plan } from "../pricing";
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
 * KeepWise gives 14 UK days after capture, rolling forward to a working day anywhere in the UK.
 */
export function commercialRefundEnds(paidAt: Date): Date {
  return refundDayEnds(paidAt);
}

/** How long a live, renewing membership stays open past its last paid period while the renewal payment is taken.
 * Stripe normally charges about an hour after the period starts. The same number is in kws_renewal_grace.sql. */
export const RENEWAL_GRACE_DAYS = 3;

export interface CancellationPeriod {
  /** A prepaid gift is never a renewing subscription, even after commencement. */
  oneOffGift?: boolean;
  paidAt: Date;
  contractMade?: Date;
  renewal?: boolean;
  renewedAt?: Date;
  plan?: Plan;
  /** First compliant electronic send or saved durable copy. Null means no evidence of dispatch. */
  dispatchedAt?: Date | null;
  /** Actual delivery or saved copy. */
  cancelInfoAt: Date | null;
  /** Known compliance or omission, independently of the timing of a later copy. */
  infoDutyMet?: boolean | null;
}

export interface PaidPeriod extends CancellationPeriod {
  renewal: boolean;
  refunded: boolean;
}

/** UK calendar day n months after the given one (the last day of the month when it is shorter). */
function addMonths(isoDay: string, months: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

/** The day the DMCC Act 2024 subscription contract rules start for new contracts (UK calendar). */
export const DMCC_SUBSCRIPTIONS_START = "2027-01-01";

export const underDmcc = (contractMade: Date) => ukDate(contractMade) >= DMCC_SUBSCRIPTIONS_START;

// Twelve months beginning on 29 February include the whole of the following February.
function lastDayOfYearBeginning(day: string): string {
  const anniversary = addMonths(day, 12);
  return day.endsWith("-02-29") ? anniversary : addDays(anniversary, -1);
}

const latest = (a: Date, b: Date) => a > b ? a : b;

/**
 * CCR reg 31 counts from receipt, SCR regs 5–6 count a compliant electronic correction as day one.
 * The contractual benefit runs independently from capture and, if later, actual receipt.
 * Older callers without separate event dates describe simultaneous events. Explicit null is never a send.
 */
export function cancelDeadlines(period: CancellationPeriod) {
  const { paidAt, cancelInfoAt, renewal, infoDutyMet } = period;
  const contract = period.contractMade ?? paidAt;
  const start = renewal ? period.renewedAt ?? paidAt : contract;
  const startDay = ukDate(start);
  const dmcc = !period.oneOffGift && underDmcc(contract);
  const qualifying = !renewal || (dmcc && period.plan !== "family-month");
  const correctionLastDay = lastDayOfYearBeginning(addDays(startDay, 1));
  const ordinary = coolingOffEnds(start);
  const sent = period.dispatchedAt === undefined && !period.contractMade ? cancelInfoAt : period.dispatchedAt;
  const given = dmcc ? sent : cancelInfoAt;
  const givenDay = given && ukDate(given);
  // A later copy does not undo compliance. Without a separate determination,
  // honour the extension unless there is evidence of timely provision.
  const timely = givenDay === startDay;
  const breached = !(infoDutyMet ?? timely);
  let statutory = qualifying ? ordinary : null;
  if (statutory && breached) {
    const normalDay = addDays(startDay, COOLING_OFF_DAYS);
    const lastDay = givenDay && givenDay > startDay && givenDay <= correctionLastDay
      ? addDays(givenDay, dmcc ? COOLING_OFF_DAYS - 1 : COOLING_OFF_DAYS)
      : dmcc ? lastDayOfYearBeginning(normalDay) : addMonths(normalDay, 12);
    statutory = latest(ordinary, endOfUkDay(lastDay));
  }

  const paidEnd = commercialRefundEnds(paidAt);
  const receiptEnd = cancelInfoAt && ukDate(cancelInfoAt) <= correctionLastDay
    ? commercialRefundEnds(cancelInfoAt)
    : endOfUkDay(workingDayFrom(addMonths(ukDate(new Date(paidEnd.getTime() - 1)), 12)));
  // On a leap-year boundary the promise quoted on the last dispatch day can outlast
  // the ordinary twelve-month backstop. Delayed delivery must never shorten it.
  const quoted = sent && ukDate(sent) <= correctionLastDay ? commercialRefundEnds(sent) : paidEnd;
  const promise = latest(latest(paidEnd, receiptEnd), quoted);
  return { statutory, promised: statutory ? latest(promise, statutory) : promise, correctionLastDay,
    extended: statutory !== null && statutory > ordinary };
}

/** Exclusive end of the full refund right, including any longer statutory period. */
export function cancelEnds(period: CancellationPeriod): Date {
  return cancelDeadlines(period).promised;
}

export type RefundRight = "commercial" | null;

export function refundWindow(period: PaidPeriod, now: Date) {
  const { statutory, promised } = cancelDeadlines(period);
  const right: RefundRight = !period.refunded && period.paidAt <= now && now < promised ? "commercial" : null;
  return { right, until: right ? promised : null, statutory };
}

export function refundRight(period: PaidPeriod, now: Date): RefundRight {
  return refundWindow(period, now).right;
}
