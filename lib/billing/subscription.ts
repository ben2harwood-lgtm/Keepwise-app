/**
 * Subscription rules as pure functions (docs/launch/SUBSCRIPTIONS.md, step 2a). Every reminder, renewal, cancellation and
 * refund date comes from here. The database works out the few it needs with the same rules (kwn_sending_fixes.sql section 1).
 * tests/fixtures/renewal-dates.json holds the expected dates, and both are tested against it: change all three together.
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

/** The nth renewal of a monthly membership, 1 for the first. As kwn_monthly_renewal. */
export const monthlyRenewal = (contract: Date, n: number) => billingDate(contract, contract, n);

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
  /** A Family Plus upgrade: a change the member chose within the same contract, never an automatic renewal (s265(3)). */
  upgrade?: boolean;
  /** First electronic send or saved durable copy. Null means no evidence of dispatch. */
  dispatchedAt?: Date | null;
  /** Actual delivery or saved copy. */
  cancelInfoAt: Date | null;
  /** What a person found when they checked the information given (kwn_note_info_duty). Null: nobody has. */
  infoDutyMet?: boolean | null;
  /** With infoDutyMet false: when the first compliant correction went, or null for none yet. Left out, a later dispatch counts as it. */
  correctedAt?: Date | null;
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

/**
 * The UK days before a renewal on which its reminders arrive. Yearly members get both, monthly members the final one. The
 * final one leaves two clear days before the last day to cancel, because the law asks for a reasonable time before that
 * day (DMCC Act 2024 s259(4)). As kwn_reminder_days. The public words are in lib/notices/schedule.ts.
 */
export const REMINDER_DAYS = { early: { first: 30, last: 8 }, final: { first: 7, last: 3 } } as const;

export function reminderDays(stage: keyof typeof REMINDER_DAYS, renewsAt: Date): { first: string; last: string } {
  const day = ukDate(renewsAt); const { first, last } = REMINDER_DAYS[stage];
  return { first: addDays(day, -first), last: addDays(day, -last) };
}

/** The last UK day to cancel a renewal so that nobody owes it: the day before it. */
export const lastCancellationDay = (renewsAt: Date) => addDays(ukDate(renewsAt), -1);

/**
 * The number of the latest monthly renewal, up to this one, that needs a reminder, or 0 (DMCC Act 2024 s258): the last one in
 * each six months. The first six months start the day after the contract, the next the day after that renewal. Counted in
 * UK days, so it isn't always every sixth. As kwn_last_reminder_renewal.
 */
export function lastReminderRenewal(contract: Date, renewsAt: Date): number {
  const months = (renewsAt.getUTCFullYear() - contract.getUTCFullYear()) * 12 + renewsAt.getUTCMonth() - contract.getUTCMonth();
  for (let found = 0; ;) {
    const start = addDays(ukDate(monthlyRenewal(contract, found)), 1);
    const later = addMonths(start, 6);
    // Six months from the 5th end on the 4th. From 31 August they end on the last day of February.
    const end = later.slice(8) === start.slice(8) ? addDays(later, -1) : later;
    let next = found + 7;
    while (ukDate(monthlyRenewal(contract, next)) > end) next -= 1;
    if (next > months) return found;
    found = next;
  }
}

/**
 * The last UK day of the right to cancel when a renewal's reminder was missed: twelve months beginning the day after the
 * renewal (SI 2026/1275 reg 24). As kwn_missed_right_ends. It is honoured by hand: docs/launch/BREACH_CANCELLATION.md.
 */
export const missedReminderRightEnds = (renewedAt: Date) => lastDayOfYearBeginning(addDays(ukDate(renewedAt), 1));

const latest = (a: Date, b: Date) => a > b ? a : b;

/**
 * CCR reg 31 counts from receipt, SCR regs 5–6 count a compliant electronic correction as day one.
 * The contractual benefit runs independently from capture and, if later, actual receipt.
 * Older callers without separate event dates describe simultaneous events. Explicit null is never a send.
 *
 * Only infoDutyMet says whether the duty was met. Without it nobody knows, so `statutory` is the latest day the law could
 * give the member, and the words must not say that we broke a duty or met it. An upgrade starts no legal period of its own:
 * the original contract keeps its rights, on its own payment.
 */
export function cancelDeadlines(period: CancellationPeriod) {
  const { paidAt, cancelInfoAt, renewal, infoDutyMet } = period;
  const contract = period.contractMade ?? paidAt;
  const start = period.upgrade ? paidAt : renewal ? period.renewedAt ?? paidAt : contract;
  const startDay = ukDate(start);
  const dmcc = !period.oneOffGift && underDmcc(contract);
  const qualifying = !period.upgrade && (!renewal || (dmcc && period.plan !== "family-month"));
  const correctionLastDay = missedReminderRightEnds(start);
  const ordinary = coolingOffEnds(start);
  const sent = period.dispatchedAt === undefined && !period.contractMade ? cancelInfoAt : period.dispatchedAt;
  const corrected = infoDutyMet === false ? period.correctedAt : undefined;
  const given = corrected !== undefined ? corrected : dmcc ? sent : cancelInfoAt;
  const givenDay = given && ukDate(given);
  const longer = !(infoDutyMet ?? givenDay === startDay);
  let statutory = qualifying ? ordinary : null;
  if (statutory && longer) {
    const normalDay = addDays(startDay, COOLING_OFF_DAYS);
    const lastDay = givenDay && (corrected ? givenDay >= startDay : givenDay > startDay) && givenDay <= correctionLastDay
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
  /** normal: the end when the notice went on time. */
  return { statutory, normal: qualifying ? ordinary : null, promised: statutory ? latest(promise, statutory) : promise, correctionLastDay,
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
