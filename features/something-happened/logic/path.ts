import { addDays, addMonths, addWorkingDays } from "./days";
import { KEEP, SECURE, type PathRecord } from "./record";
import { CHECK_INS, checkInOn, type Next as NextStep } from "./shared";

export const STEPS = ["bank", "secure", "keep", "report", "chase", "after"] as const;
export type StepId = (typeof STEPS)[number];

/**
 * The published limits each date rests on. Checked 22 December 2026.
 * claim: Payment Systems Regulator (5 business days, outcome by 35). agreed: Financial Conduct Authority (end of the
 * next business day). complaint: FCA Handbook DISP 1.6.2A (15 business days, or 35 if it says why). cardComplaint: 8 weeks,
 * for a complaint about a chargeback or Section 75 (Financial Ombudsman Service). ombudsman: Financial Ombudsman Service
 * (6 months from the final response).
 */
export const LIMITS = { transfer: 5, transferLast: 35, notAgreed: 1, complaint: 15, complaintLast: 35, cardComplaintDays: 56, ombudsmanMonths: 6 } as const;

export type NextId =
  | "bank" | "secure" | "keep" | "report" | "payment" | "ask-date" | "wait-bank" | "chase-bank" | "wait-refund" | "chase-refund" | "complain"
  | "claim-late" | "wait-complaint" | "chase-complaint" | "chase-card-complaint" | "complaint-undated" | "ombudsman" | "ombudsman-late" | "wait-ombudsman" | "check-in" | "finished";
export type Next = NextStep<NextId, StepId>;

/**
 * When the bank should have answered the first claim, and whether that date came from the bank itself. A later day from
 * the bank only counts once it has said why it needs longer, and never past the published limit.
 */
export function bankDate(record: PathRecord): { on: string; from: "bank" | "rules" } | null {
  const { payment, promisedOn } = record;
  const claim = record.contacts.bank;
  if (!claim) return null;
  const days = payment === "transfer" ? LIMITS.transfer : payment === "not-agreed" ? LIMITS.notAgreed : null;
  const latest = days === null ? null : payment === "transfer" && record.paused ? lastBankDate(record) : addWorkingDays(claim.on, days);
  if (promisedOn && (!latest || promisedOn <= latest)) return { on: promisedOn, from: "bank" };
  return latest ? { on: latest, from: "rules" } : null;
}

/** The outside limit for a bank transfer claim, even if the bank paused to ask questions. */
export function lastBankDate(record: PathRecord): string | null {
  const claim = record.contacts.bank;
  return claim && record.payment === "transfer" ? addWorkingDays(claim.on, LIMITS.transferLast) : null;
}

export function complaintDate(record: PathRecord): string | null {
  const complaint = record.contacts.complaint;
  if (!complaint) return null;
  return record.payment === "card" ? addDays(complaint.on, LIMITS.cardComplaintDays) : addWorkingDays(complaint.on, LIMITS.complaint);
}

/** The outside limit once the bank has said why it needs longer. */
export function lastComplaintDate(record: PathRecord): string | null {
  const { complaint } = record.contacts;
  return complaint && record.payment !== "card" ? addWorkingDays(complaint.on, LIMITS.complaintLast) : null;
}

/** A complaint doesn't stop the clock on the first claim or on an agreed refund, so a day that has passed is still followed up. */
function claimLate(record: PathRecord, today: string): Next | null {
  const { contacts, outcome, arrivesOn } = record;
  if (contacts.complaint && !record.settled && outcome === "agreed" && arrivesOn && today > arrivesOn) return { id: "chase-refund", step: "chase", on: arrivesOn };
  if (!contacts.complaint || contacts.ombudsman || record.finalOn || outcome !== null || record.settled) return null;
  const last = lastBankDate(record);
  return last && today > last ? { id: "claim-late", step: "chase", on: last } : null;
}

export function ombudsmanDate(record: PathRecord): string | null {
  return record.finalOn ? addMonths(record.finalOn, LIMITS.ombudsmanMonths) : null;
}

/** The adult can complain: about the bank's answer, or the wait for one if its date has passed or it never gave a date. */
export function canComplain(record: PathRecord, today: string): boolean {
  const { contacts, outcome, payment } = record;
  if (outcome !== null) return outcome !== "refunded";
  if (record.settled || contacts.complaint) return true;
  const due = bankDate(record);
  return contacts.bank !== undefined && payment !== null && (due === null || today > due.on);
}

/** The first check-in is today. The others count from the day the bank was called, or the first answer if there was no bank to call. */
export function checkInDate(record: PathRecord, id: (typeof CHECK_INS)[number]): string | null {
  return checkInOn(record.contacts.bank?.on ?? (record.noBank ? record.startedOn : null), id);
}

function moneyNext(record: PathRecord, today: string): Next | null {
  const { contacts, outcome, payment } = record;
  if (outcome === "refunded" || record.settled || record.noBank) return null;
  // A bank that never answers can be complained about too, so a complaint is followed up with or without its answer.
  if (outcome === null && !contacts.complaint) {
    if (!payment) return { id: "payment", step: "chase", on: null };
    const due = bankDate(record);
    if (!due) return { id: "ask-date", step: "chase", on: null };
    return { id: today > due.on ? "chase-bank" : "wait-bank", step: "chase", on: due.on };
  }
  if (outcome === "agreed" && !contacts.complaint) {
    const { arrivesOn } = record;
    return { id: arrivesOn && today > arrivesOn ? "chase-refund" : "wait-refund", step: "chase", on: arrivesOn };
  }
  if (contacts.ombudsman) return { id: "wait-ombudsman", step: "chase", on: null };
  if (record.finalOn) {
    const last = ombudsmanDate(record);
    return { id: last !== null && today > last ? "ombudsman-late" : "ombudsman", step: "chase", on: last };
  }
  if (!contacts.complaint) return { id: "complain", step: "chase", on: null };
  const due = complaintDate(record);
  // Outside the years we hold holidays for. No date is better than a wrong one, but it's never left waiting.
  if (!due) return { id: "complaint-undated", step: "chase", on: null };
  return { id: today > due ? record.payment === "card" ? "chase-card-complaint" : "chase-complaint" : "wait-complaint", step: "chase", on: due };
}

/** Money steps with a deadline that has passed or is running out. */
const PRESSING: readonly NextId[] = ["chase-bank", "chase-refund", "chase-complaint", "chase-card-complaint", "complaint-undated", "claim-late", "ombudsman", "ombudsman-late"];
const WAITING: readonly NextId[] = ["wait-bank", "wait-refund", "wait-complaint", "wait-ombudsman"];

/** One thing to do now. Waiting only shows once nothing else can be done today. */
export function nextAction(record: PathRecord, today: string): Next {
  if (!record.contacts.bank && !record.noBank) return { id: "bank", step: "bank", on: null };
  const late = claimLate(record, today);
  const answer = moneyNext(record, today);
  // The claim's last day has passed, so it goes ahead of waiting for the complaint, and beside anything else that's due.
  const money: Next | null = !late || !answer ? answer
    : PRESSING.includes(answer.id) ? { ...answer, then: [late] } : { ...late, then: [answer] };
  const pressing = money && PRESSING.includes(money.id) ? money : undefined;
  // Some scams in Northern Ireland need the police straight away, so reporting is never hidden behind a tick.
  const report: Next[] = record.contacts.report ? [] : [{ id: "report", step: "report", on: null }];
  const beside = [...(pressing ? [{ id: pressing.id, step: pressing.step, on: pressing.on }, ...(pressing.then ?? [])] : []), ...report];
  // A scammer may still have a way in, so this comes even before a passed date. The date is shown beside it.
  if (record.secure.length < SECURE.length) return { id: "secure", step: "secure", on: null, ...(beside.length && { then: beside }) };
  if (pressing) return pressing;
  if (record.keep.length < KEEP.length) return { id: "keep", step: "keep", on: null, ...(report.length && { then: report }) };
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
    case "bank": return record.contacts.bank !== undefined || record.noBank;
    case "secure": return record.secure.length === SECURE.length;
    case "keep": return record.keep.length === KEEP.length;
    case "report": return record.contacts.report !== undefined;
    case "chase": return record.outcome === "refunded" || record.settled || record.noBank;
    case "after": return record.checkIns.length === CHECK_INS.length;
  }
}
