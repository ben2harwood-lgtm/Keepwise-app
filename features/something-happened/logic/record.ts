import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";

/**
 * What one path remembers. Dates, fixed choices and reference numbers only: never a name, a bank, an amount, an
 * account number, a message, a picture or a description of what happened.
 *
 * This lives in the open page, and on the adult's own device if they choose to keep it (../browser.ts). It is
 * deliberately not called state.ts and exports no readSlice, because the shell would then add it to the member's
 * saved choices and to their backup file.
 */
export const PEOPLE = ["me", "adult", "child"] as const;
export const NATIONS = ["england-wales", "scotland", "ni"] as const;
export const PAYMENTS = ["transfer", "transfer-outside", "not-agreed", "card", "other"] as const;
export const OUTCOMES = ["refunded", "part", "refused"] as const;
export const SECURE = ["password", "code", "card"] as const;
export const KEEP = ["messages", "numbers", "payment"] as const;
export const CHECK_INS = ["today", "week", "month"] as const;
export const CONTACTS = ["bank", "report", "complaint", "ombudsman"] as const;

export type Contact = { on: string; ref: string };
export type ContactId = (typeof CONTACTS)[number];
export type PathRecord = {
  who: (typeof PEOPLE)[number] | null;
  nation: (typeof NATIONS)[number] | null;
  payment: (typeof PAYMENTS)[number] | null;
  contacts: Partial<Record<ContactId, Contact>>;
  /** The date the bank gave, which always beats a counted one. */
  promisedOn: string | null;
  outcome: (typeof OUTCOMES)[number] | null;
  /** The date on the bank's final answer to a complaint. */
  finalOn: string | null;
  /** The adult says the money part is over, whatever the answer was. */
  settled: boolean;
  secure: (typeof SECURE)[number][];
  keep: (typeof KEEP)[number][];
  checkIns: (typeof CHECK_INS)[number][];
};

export const emptyRecord: PathRecord = {
  who: null, nation: null, payment: null, contacts: {}, promisedOn: null, outcome: null, finalOn: null, settled: false,
  secure: [], keep: [], checkIns: [],
};

export const MAX_REF = 40;

function looksLikeCard(value: string): boolean {
  const digits = value.replace(/[ -]/g, "");
  if (!/^[2-6]\d{14,15}$/.test(digits)) return false;
  const sum = [...digits].reverse().reduce((total, digit, index) => {
    const doubled = Number(digit) * (index % 2 ? 2 : 1);
    return total + (doubled > 9 ? doubled - 9 : doubled);
  }, 0);
  return sum % 10 === 0;
}

export type RefProblem = "characters" | "card";
export function refProblem(value: string): RefProblem | null {
  const ref = value.trim();
  if (ref.length > MAX_REF || !/^[A-Za-z0-9 ./-]*$/.test(ref)) return "characters";
  return looksLikeCard(ref) ? "card" : null;
}

/** Null if the date is missing or in the future, or the reference can't be kept. */
export function makeContact(on: string, ref: string, today: string): Contact | null {
  return validDay(on) && on <= today && refProblem(ref) === null ? { on, ref: ref.trim() } : null;
}

/** Moving a call or complaint later drops a date that would now come before it. */
export function changed(record: PathRecord, next: Partial<PathRecord>): PathRecord {
  const merged = { ...record, ...next };
  const { bank, complaint } = merged.contacts;
  if (bank && merged.promisedOn && merged.promisedOn < bank.on) merged.promisedOn = null;
  if (complaint && merged.finalOn && merged.finalOn < complaint.on) merged.finalOn = null;
  if (merged.outcome === null) merged.settled = false;
  return merged;
}

export function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}

function parseContact(value: unknown): boolean {
  const contact = readRecord<Contact>(value, {
    on: validDay, ref: (ref) => typeof ref === "string" && ref === ref.trim() && refProblem(ref) === null,
  });
  return contact !== null;
}

/** Everything or nothing: one value that couldn't have come from this page refuses the whole record. */
export function parseRecord(value: unknown): PathRecord | null {
  const record = readRecord<PathRecord>(value, {
    who: nullable(oneOf(PEOPLE)), nation: nullable(oneOf(NATIONS)), payment: nullable(oneOf(PAYMENTS)),
    contacts: (contacts) => readRecord<PathRecord["contacts"]>(contacts, {
      bank: parseContact, report: parseContact, complaint: parseContact, ombudsman: parseContact,
    }, CONTACTS) !== null,
    promisedOn: nullable(validDay), outcome: nullable(oneOf(OUTCOMES)), finalOn: nullable(validDay), settled: boolean,
    secure: uniqueTextList(oneOf(SECURE), SECURE.length), keep: uniqueTextList(oneOf(KEEP), KEEP.length),
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && changed(emptyRecord, record);
}
