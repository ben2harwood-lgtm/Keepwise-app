import { addMonths, addWorkingDays } from "./days";
import { KEEP, SECURE, type PathRecord } from "./record";
import { CHECK_INS, checkInOn, dueNow, type Next as NextStep } from "./shared";

export const STEPS = ["bank", "secure", "keep", "report", "chase", "after"] as const;
export type StepId = (typeof STEPS)[number];

/**
 * The only limits a date is counted from. Checked 28 December 2026. transfer: Payment Systems Regulator and Pay.UK (5
 * business days, a decision by 35), whose rules leave out weekends and UK bank holidays, as logic/days.ts does.
 * ombudsman: Financial Ombudsman Service (6 months from the final response). Nothing is counted for a payment nobody
 * agreed to, or for a complaint: those use the bank's own business days and depend on what the complaint is about, so the
 * page gives the rule and asks the bank for its day.
 */
export const LIMITS = { transfer: 5, transferLast: 35, ombudsmanMonths: 6 } as const;

export type NextId =
  | "bank" | "secure" | "keep" | "report" | "payment" | "ask-date" | "wait-bank" | "chase-bank" | "claim-undated" | "wait-claim" | "claim-late"
  | "ask-refund" | "refund-late" | "wait-refund" | "chase-refund" | "complain" | "ask-complaint" | "wait-complaint" | "chase-complaint"
  | "ombudsman" | "ombudsman-late" | "wait-ombudsman" | "check-in" | "finished";
export type Next = NextStep<NextId, StepId>;

/**
 * When the bank should have answered the first claim, and whether that date came from the bank itself. For a transfer, a
 * later day only counts while the bank is waiting for information, and never past the outside limit.
 */
export function bankDate(record: PathRecord): { on: string; from: "bank" | "rules" } | null {
  const { payment, promisedOn } = record;
  const claim = record.contacts.bank;
  if (!claim) return null;
  if (payment !== "transfer") return promisedOn ? { on: promisedOn, from: "bank" } : null;
  const usual = addWorkingDays(claim.on, LIMITS.transfer), last = lastBankDate(record);
  if (!usual || !last) return null;
  if (promisedOn && promisedOn <= (record.paused ? last : usual)) return { on: promisedOn, from: "bank" };
  return { on: usual, from: "rules" };
}

/** The outside limit for a bank transfer claim, even if the bank paused to ask questions. */
export function lastBankDate(record: PathRecord): string | null {
  const claim = record.contacts.bank;
  return claim && record.payment === "transfer" ? addWorkingDays(claim.on, LIMITS.transferLast) : null;
}

export function ombudsmanDate(record: PathRecord): string | null {
  return record.finalOn ? addMonths(record.finalOn, LIMITS.ombudsmanMonths) : null;
}

/** The adult can complain: about the bank's answer, or the wait for one if its date has passed or it never gave a date. */
export function canComplain(record: PathRecord, today: string): boolean {
  const { contacts, outcome, payment } = record;
  if (contacts.complaint) return true;
  if (outcome !== null) return outcome !== "refunded";
  if (record.settled) return true;
  const due = bankDate(record);
  return contacts.bank !== undefined && payment !== null && (due === null || today > due.on);
}

/** The first check-in is today. The others count from the day the bank was called, or the first answer if there was no bank to call. */
export function checkInDate(record: PathRecord, id: (typeof CHECK_INS)[number]): string | null {
  return checkInOn(record.contacts.bank?.on ?? (record.noBank ? record.startedOn : null), id);
}

const chase = (id: NextId, on: string | null = null): Next => ({ id, step: "chase", on });

/**
 * When an agreed refund should be in the account. Agreeing to pay isn't paying, so for a bank transfer the rules' own day
 * still counts, whatever later day the bank gave (Astra roll-31 Q03 J01-6).
 */
export function refundDate(record: PathRecord): { on: string; from: "bank" | "rules" } | null {
  const { payment, arrivesOn, contacts: { bank } } = record;
  const rules = payment !== "transfer" || !bank ? null : record.paused ? lastBankDate(record) : addWorkingDays(bank.on, LIMITS.transfer);
  if (arrivesOn && (!rules || arrivesOn <= rules)) return { on: arrivesOn, from: "bank" };
  return rules ? { on: rules, from: "rules" } : null;
}

/** What is left of the claim, until the money is back or the bank says no. A complaint never stops its clock, so it is followed on its own. */
function claimNext(record: PathRecord, today: string): Next[] {
  const { contacts, outcome, payment, arrivesOn } = record;
  if (outcome === "refunded") return [];
  if (outcome === "part" || outcome === "refused") return contacts.complaint ? [] : [chase("complain")];
  if (!payment) return [chase("payment")];
  const last = lastBankDate(record);
  // Outside the years we hold holidays for. No date is better than a wrong one, but it's never left waiting.
  const undated = payment === "transfer" && !last ? [chase("claim-undated")] : [];
  if (outcome === "agreed") {
    const due = refundDate(record);
    // Agreeing usually ends a pause, so the money may be due well before the outside limit. Only the bank can say when (Astra
    // roll-61 Q01 J01-2). With no day from it, ask for one. With a day after the limit, ask why. Either is for now, with
    // the limit beside it (roll-106 Q12 J01-2).
    const ask = !arrivesOn ? [chase("ask-refund")] : record.paused && due?.from === "rules" && today <= due.on ? [chase("refund-late")] : [];
    return [...undated, ...ask, ...(due ? [chase(today > due.on ? "chase-refund" : "wait-refund", due.on)] : [])];
  }
  if (undated.length) return undated;
  if (last && today > last) return [chase("claim-late", last)];
  const due = bankDate(record);
  // It is still waiting for information but has given no day, so there is one to ask for. The outside limit still stands.
  if (last && record.paused && due?.from === "rules") return [chase("ask-date"), chase("wait-claim", last)];
  if (due) return [chase(today > due.on ? "chase-bank" : "wait-bank", due.on)];
  return contacts.complaint ? [] : [chase("ask-date")];
}

/** What is left of the complaint, whatever became of the claim. */
function complaintNext(record: PathRecord, today: string): Next | null {
  const { contacts, replyOn } = record;
  if (!contacts.complaint) return null;
  if (contacts.ombudsman) return chase("wait-ombudsman");
  const last = ombudsmanDate(record);
  if (record.finalOn && !last) return chase("ombudsman");
  if (last) return chase(today > last ? "ombudsman-late" : "ombudsman", last);
  return replyOn ? chase(today > replyOn ? "chase-complaint" : "wait-complaint", replyOn) : chase("ask-complaint");
}

/** Money steps with a deadline that has passed or is running out. */
const PRESSING: readonly NextId[] = ["claim-late", "chase-bank", "chase-refund", "chase-complaint", "claim-undated", "ombudsman", "ombudsman-late"];
const WAITING: readonly NextId[] = ["wait-bank", "wait-claim", "wait-refund", "wait-complaint", "wait-ombudsman"];
/** Something to do before something to wait for, then the soonest day. */
const order = ({ id, on }: Next) => `${PRESSING.includes(id) ? 0 : WAITING.includes(id) ? 2 : 1}${on ?? "9"}`;

/** One thing to do now, with everything else that is open beside it. Waiting only comes first once nothing else can be done today. */
export function nextAction(record: PathRecord, today: string): Next {
  // Some scams in Northern Ireland need the police straight away, so reporting is never hidden behind anything else.
  const report: Next[] = record.contacts.report || record.noReport ? [] : [{ id: "report", step: "report", on: null }];
  const lead = (first: Next, ...then: Next[]): Next => then.length ? { ...first, then } : first;
  if (!record.contacts.bank && !record.noBank) return lead({ id: "bank", step: "bank", on: null }, ...report);
  const money = record.settled || record.noBank ? [] : [...claimNext(record, today), complaintNext(record, today)]
    .filter((step) => step !== null).sort((a, b) => order(a).localeCompare(order(b)));
  const pressing = money.filter(({ id }) => PRESSING.includes(id));
  // Whatever else is open stays in sight beside whatever comes first. How the money was paid sets the bank's deadline, so that is never hidden.
  const others = money.filter(({ id, on }) => !PRESSING.includes(id) && (on !== null || !WAITING.includes(id)));
  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const check: Next | null = checkIn ? { id: "check-in", step: "after", on: checkInDate(record, checkIn) } : null;
  const checkDue = check !== null && dueNow(check.on, today);
  const due = checkDue ? [check] : [];
  // A scammer may still have a way in, so this comes even before a passed date. The date is shown beside it.
  if (record.secure.length < SECURE.length) return lead({ id: "secure", step: "secure", on: null }, ...pressing, ...report, ...others, ...due);
  if (pressing.length) return lead(pressing[0], ...pressing.slice(1), ...report, ...others, ...due);
  if (record.keep.length < KEEP.length) return lead({ id: "keep", step: "keep", on: null }, ...report, ...others, ...due);
  if (report.length) return lead(report[0], ...others, ...due);

  const [first, ...rest] = money;
  if (first && !WAITING.includes(first.id)) return lead(first, ...rest, ...due);
  if (check && (!first || checkDue || (check.on && (!first.on || check.on < first.on)))) return lead(check, ...money.filter(({ on }) => on));
  return first ? lead(first, ...rest) : check ?? { id: "finished", step: "after", on: null };
}

export function stepDone(record: PathRecord, step: StepId): boolean {
  switch (step) {
    case "bank": return record.contacts.bank !== undefined || record.noBank;
    case "secure": return record.secure.length === SECURE.length;
    case "keep": return record.keep.length === KEEP.length;
    case "report": return record.contacts.report !== undefined || record.noReport;
    case "chase": return record.outcome === "refunded" || record.settled || record.noBank;
    case "after": return CHECK_INS.every((id) => record.checkIns.includes(id));
  }
}

/** Done without a bank call or a report, so the page never says one was made. */
export const stepAnswered = ({ contacts }: PathRecord, step: StepId) => (step === "bank" && !contacts.bank) || (step === "report" && !contacts.report);
