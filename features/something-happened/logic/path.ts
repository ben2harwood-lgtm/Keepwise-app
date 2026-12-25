import { addMonths, addWorkingDays } from "./days";
import { KEEP, SECURE, type PathRecord } from "./record";
import { CHECK_INS, checkInOn, type Next as NextStep } from "./shared";

export const STEPS = ["bank", "secure", "keep", "report", "chase", "after"] as const;
export type StepId = (typeof STEPS)[number];

/**
 * The published limits each date rests on. Checked 22 December 2026.
 * claim: Payment Systems Regulator (5 business days, outcome by 35). agreed: Financial Conduct Authority (end of the
 * next business day). complaint: FCA Handbook DISP 1.6.2A (15 business days). ombudsman: Financial Ombudsman Service
 * (6 months from the final response).
 */
export const LIMITS = { transfer: 5, transferLast: 35, notAgreed: 1, complaint: 15, ombudsmanMonths: 6 } as const;

export type NextId =
  | "bank" | "secure" | "keep" | "report" | "payment" | "ask-date" | "wait-bank" | "chase-bank" | "complain"
  | "wait-complaint" | "chase-complaint" | "ombudsman" | "ombudsman-late" | "wait-ombudsman" | "check-in" | "finished";
export type Next = NextStep<NextId, StepId>;

/**
 * When the bank should have answered the first claim, and whether that date came from the bank itself. The bank can
 * name its own date, but never one past the published limit.
 */
export function bankDate(record: PathRecord): { on: string; from: "bank" | "rules" } | null {
  const claim = record.contacts.bank;
  if (!claim) return null;
  const days = record.payment === "transfer" ? LIMITS.transfer : record.payment === "not-agreed" ? LIMITS.notAgreed : null;
  const on = days === null ? null : addWorkingDays(claim.on, days);
  const latest = record.payment === "transfer" ? lastBankDate(record) : on;
  if (record.promisedOn) {
    return latest && latest < record.promisedOn ? { on: latest, from: "rules" } : { on: record.promisedOn, from: "bank" };
  }
  return on ? { on, from: "rules" } : null;
}

/** The outside limit for a bank transfer claim, even if the bank paused to ask questions. */
export function lastBankDate(record: PathRecord): string | null {
  const claim = record.contacts.bank;
  return claim && record.payment === "transfer" ? addWorkingDays(claim.on, LIMITS.transferLast) : null;
}

export function complaintDate(record: PathRecord): string | null {
  const complaint = record.contacts.complaint;
  return complaint ? addWorkingDays(complaint.on, LIMITS.complaint) : null;
}

export function ombudsmanDate(record: PathRecord): string | null {
  return record.finalOn ? addMonths(record.finalOn, LIMITS.ombudsmanMonths) : null;
}

/** The adult can complain: about the bank's answer, or because its date has passed without one. */
export function canComplain(record: PathRecord, today: string): boolean {
  const due = bankDate(record);
  if (record.outcome !== null) return record.outcome !== "refunded";
  return record.settled || record.contacts.complaint !== undefined || (due !== null && today > due.on);
}

/** The first check-in is today. The others count from the day the bank was called. */
export function checkInDate(record: PathRecord, id: (typeof CHECK_INS)[number]): string | null {
  return checkInOn(record.contacts.bank?.on, id);
}

function moneyNext(record: PathRecord, today: string): Next | null {
  const { contacts, outcome, payment } = record;
  if (outcome === "refunded" || record.settled) return null;
  // A bank that never answers can be complained about too, so a complaint is followed up with or without its answer.
  if (outcome === null && !contacts.complaint) {
    if (!payment) return { id: "payment", step: "chase", on: null };
    const due = bankDate(record);
    if (!due) return { id: "ask-date", step: "chase", on: null };
    return { id: today > due.on ? "chase-bank" : "wait-bank", step: "chase", on: due.on };
  }
  if (contacts.ombudsman) return { id: "wait-ombudsman", step: "chase", on: null };
  if (record.finalOn) {
    const last = ombudsmanDate(record);
    return { id: last !== null && today > last ? "ombudsman-late" : "ombudsman", step: "chase", on: last };
  }
  if (!contacts.complaint) return { id: "complain", step: "chase", on: null };
  const due = complaintDate(record);
  return { id: due !== null && today > due ? "chase-complaint" : "wait-complaint", step: "chase", on: due };
}

/** Money steps with a deadline that has passed or is running out. */
const PRESSING: readonly NextId[] = ["chase-bank", "chase-complaint", "ombudsman", "ombudsman-late"];
const WAITING: readonly NextId[] = ["wait-bank", "wait-complaint", "wait-ombudsman"];

/** One thing to do now. Waiting only shows once nothing else can be done today. */
export function nextAction(record: PathRecord, today: string): Next {
  if (!record.contacts.bank) return { id: "bank", step: "bank", on: null };
  const money = moneyNext(record, today);
  const pressing = money && PRESSING.includes(money.id) ? money : undefined;
  // A scammer may still have a way in, so this comes even before a passed date. The date is shown beside it.
  if (record.secure.length < SECURE.length) return { id: "secure", step: "secure", on: null, ...(pressing && { then: pressing }) };
  if (pressing) return pressing;
  if (record.keep.length < KEEP.length) return { id: "keep", step: "keep", on: null };
  if (!record.contacts.report) return { id: "report", step: "report", on: null };

  if (money && !WAITING.includes(money.id)) return money;
  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const checkInOn = checkIn ? checkInDate(record, checkIn) : null;
  if (checkIn && checkInOn && checkInOn <= today) return { id: "check-in", step: "after", on: checkInOn };
  if (money && checkInOn && money.on && checkInOn < money.on) return { id: "check-in", step: "after", on: checkInOn };
  if (money) return money;
  return checkIn ? { id: "check-in", step: "after", on: checkInOn } : { id: "finished", step: "after", on: null };
}

export function stepDone(record: PathRecord, step: StepId): boolean {
  switch (step) {
    case "bank": return record.contacts.bank !== undefined;
    case "secure": return record.secure.length === SECURE.length;
    case "keep": return record.keep.length === KEEP.length;
    case "report": return record.contacts.report !== undefined;
    case "chase": return record.outcome === "refunded" || record.settled;
    case "after": return record.checkIns.length === CHECK_INS.length;
  }
}
