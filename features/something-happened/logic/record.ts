import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { CHECK_INS, forPerson, NATIONS, PEOPLE, validBefore, validContact, type Contact } from "./shared";

/**
 * What the scam path remembers. Dates, fixed choices and reference numbers only. It never asks for a name, a bank, an
 * amount, an account number, a message, a picture or a description of what happened. A reference is typed by the adult, so
 * the page asks them to leave those out and refuses a card number.
 *
 * This lives in the open page, and on the adult's own device if they choose to keep it (../browser.ts). It is
 * deliberately not called state.ts and exports no readSlice, because the shell would then add it to the member's
 * saved choices and to their backup file.
 */
export const PAYMENTS = ["transfer", "transfer-outside", "not-agreed", "card", "other", "unsure"] as const;
export const OUTCOMES = ["refunded", "agreed", "part", "refused"] as const;
export const SECURE = ["password", "code", "card", "device"] as const;
export const KEEP = ["messages", "numbers", "payment"] as const;
export const CONTACTS = ["bank", "report", "complaint", "ombudsman"] as const;

export type ContactId = (typeof CONTACTS)[number];
export type PathRecord = {
  /** The day of the adult's first answer. Check-ins count from it when there was no bank to call. */
  startedOn: string | null;
  who: (typeof PEOPLE)[number] | null;
  nation: (typeof NATIONS)[number] | null;
  payment: (typeof PAYMENTS)[number] | null;
  contacts: Partial<Record<ContactId, Contact>>;
  /** Paid in cash, by gift card or another way no bank can follow up. */
  noBank: boolean;
  /** The date the bank gave. For a bank transfer it can't put off the usual one unless the bank is still waiting for information (`paused`). */
  promisedOn: string | null;
  /** The day the bank said an agreed refund would arrive. */
  arrivesOn: string | null;
  /** The bank says it is still waiting for information. Bank transfers only. Unticked, the usual date counts again. */
  paused: boolean;
  outcome: (typeof OUTCOMES)[number] | null;
  /** The day the bank gave for its answer to the complaint. We never count one, because it depends on what the complaint is about. */
  replyOn: string | null;
  /** The date on the bank's final answer to a complaint. */
  finalOn: string | null;
  /** The adult says the money part is over, whatever the answer was. */
  settled: boolean;
  secure: (typeof SECURE)[number][];
  keep: (typeof KEEP)[number][];
  checkIns: (typeof CHECK_INS)[number][];
  /** The adult has decided not to record a report here. */
  noReport: boolean;
  /** Plans set aside for anyone else it happened to. */
  before: PathRecord[];
};

export const emptyRecord: PathRecord = {
  startedOn: null, who: null, nation: null, payment: null, contacts: {}, noBank: false, promisedOn: null, arrivesOn: null, paused: false, outcome: null, replyOn: null, finalOn: null, settled: false,
  secure: [], keep: [], checkIns: [], noReport: false, before: [],
};

/** Payments that always have a bank or card company behind them. */
const BANKED: readonly PathRecord["payment"][] = ["transfer", "transfer-outside", "not-agreed", "card"];

/** Answers that can't both be true, however they came about: a mistyped day, a changed answer or an old copy. */
function settle(record: PathRecord): PathRecord {
  const { bank, complaint } = record.contacts;
  const next = { ...record };
  if (bank || BANKED.includes(next.payment)) next.noBank = false;
  if (next.payment !== "transfer") next.paused = false;
  if (bank && next.promisedOn && next.promisedOn < bank.on) next.promisedOn = null;
  if (bank && next.arrivesOn && next.arrivesOn < bank.on) next.arrivesOn = null;
  if (!complaint || (next.replyOn && next.replyOn < complaint.on)) next.replyOn = null;
  return next;
}

/**
 * Moving a call later drops a promised day that would now come before it. The date on the bank's final response is never
 * dropped, because the ombudsman's deadline is counted from it.
 */
export function changed(record: PathRecord, next: Partial<PathRecord>): PathRecord {
  if (next.before) return { ...record, ...next };
  const theirs = forPerson(record, next.who ?? null, emptyRecord);
  if (theirs) return theirs;
  const merged = { ...record, ...next };
  const { bank, complaint, ombudsman } = merged.contacts;
  // What the bank said about one kind of payment doesn't decide another.
  if (record.payment && merged.payment !== record.payment) Object.assign(merged, { outcome: null, promisedOn: null, arrivesOn: null, paused: false, settled: false });
  // Later check-ins count from the bank call. Ticked early, they would hide the new days.
  if (bank && record.contacts.bank && bank.on > record.contacts.bank.on) merged.checkIns = merged.checkIns.filter((id) => id === "today");
  // A new complaint means the money part isn't over.
  if (record.settled && ((complaint && !record.contacts.complaint) || (ombudsman && !record.contacts.ombudsman))) merged.settled = false;
  if (record.outcome !== null && merged.outcome === null) merged.settled = false;
  return settle(merged);
}

/** Everything or nothing: one value that couldn't have come from this page refuses the whole record. */
export function parseRecord(value: unknown): PathRecord | null {
  const record = readRecord<PathRecord>(value, {
    startedOn: nullable(validDay), who: nullable(oneOf(PEOPLE)), nation: nullable(oneOf(NATIONS)), payment: nullable(oneOf(PAYMENTS)),
    contacts: (contacts) => readRecord<PathRecord["contacts"]>(contacts, {
      bank: validContact, report: validContact, complaint: validContact, ombudsman: validContact,
    }, CONTACTS) !== null,
    noBank: boolean, promisedOn: nullable(validDay), arrivesOn: nullable(validDay), paused: boolean, outcome: nullable(oneOf(OUTCOMES)), replyOn: nullable(validDay), finalOn: nullable(validDay), settled: boolean,
    secure: uniqueTextList(oneOf(SECURE), SECURE.length), keep: uniqueTextList(oneOf(KEEP), KEEP.length),
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length), noReport: boolean, before: (before) => validBefore(before, parseRecord),
  });
  return record && settle(record);
}
