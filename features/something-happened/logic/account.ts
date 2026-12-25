import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { CHECK_INS, checkInOn, NATIONS, PEOPLE, validContact, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

/** Someone else has got into an account. Never keeps which account, a username, an email address or a password. */
export const ACCESS = ["in", "out", "back", "lost"] as const;
export const EMAIL = ["done", "cant", "gone"] as const;
export const LOCK = ["password", "signout"] as const;
export const OTHERS = ["details", "same", "twostep", "devices"] as const;
export const CONTACTS = ["bank", "recovery", "report"] as const;
export type AccountContact = (typeof CONTACTS)[number];

export type AccountRecord = {
  startedOn: string | null;
  who: (typeof PEOPLE)[number] | null;
  /** Money gone, or bank or card details within reach. "yes" covers not sure. */
  money: (typeof YES_NO)[number] | null;
  access: (typeof ACCESS)[number] | null;
  /** Email rules checked first, because email can reset the rest. */
  email: (typeof EMAIL)[number] | null;
  lock: (typeof LOCK)[number][];
  others: (typeof OTHERS)[number][];
  warned: boolean;
  nation: (typeof NATIONS)[number] | null;
  contacts: Partial<Record<AccountContact, Contact>>;
  /** The day the service said it would answer. */
  answerOn: string | null;
  noReport: boolean;
  checkIns: CheckIn[];
};

export const emptyAccount: AccountRecord = {
  startedOn: null, who: null, money: null, email: null, access: null, lock: [], others: [], warned: false, nation: null, contacts: {}, answerOn: null,
  noReport: false, checkIns: [],
};

export function changedAccount(record: AccountRecord, next: Partial<AccountRecord>): AccountRecord {
  const merged = { ...record, ...next };
  const { recovery } = merged.contacts;
  // Checks ticked as "doesn't apply" while locked out have to be made once they're back in, and the other way round.
  if (record.access && merged.access !== record.access) {
    const wasShut = record.access === "out" || record.access === "lost";
    const isShut = merged.access === "out" || merged.access === "lost";
    if (wasShut !== isShut) merged.lock = [];
    if (wasShut && !isShut) Object.assign(merged, { email: null, others: [] });
  }
  if (recovery && merged.answerOn && merged.answerOn < recovery.on) merged.answerOn = null;
  return merged;
}

export function parseAccount(value: unknown): AccountRecord | null {
  const record = readRecord<AccountRecord>(value, {
    startedOn: nullable(validDay), who: nullable(oneOf(PEOPLE)), money: nullable(oneOf(YES_NO)), access: nullable(oneOf(ACCESS)),
    email: nullable(oneOf(EMAIL)), lock: uniqueTextList(oneOf(LOCK), LOCK.length), others: uniqueTextList(oneOf(OTHERS), OTHERS.length), warned: boolean,
    nation: nullable(oneOf(NATIONS)),
    contacts: (contacts) => readRecord<AccountRecord["contacts"]>(contacts, {
      bank: validContact, recovery: validContact, report: validContact,
    }, CONTACTS) !== null,
    answerOn: nullable(validDay), noReport: boolean, checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && changedAccount(emptyAccount, record);
}

export const ACCOUNT_STEPS = ["money", "access", "others", "report", "after"] as const;
export type AccountStep = (typeof ACCOUNT_STEPS)[number];
export type AccountNextId =
  | "money" | "bank" | "email" | "email-again" | "access" | "recover" | "lock" | "others" | "warn" | "report" | "ask-service" | "wait-service" | "chase-service"
  | "check-in" | "finished";
export type AccountNext = Next<AccountNextId, AccountStep>;

/** The first look back is after a week. There is nothing to check on the day itself. */
export const LOOK_BACK = ["week", "month"] as const satisfies readonly CheckIn[];

export function nextAccount(record: AccountRecord, today: string): AccountNext {
  const { access, contacts, money } = record;
  const at = (id: AccountNextId, step: AccountStep, on: string | null = null): AccountNext => ({ id, step, on });
  if (money === null) return at("money", "money");
  if (money === "yes" && !contacts.bank) return at("bank", "money");
  if (record.email === null) return at("email", "access");
  if (access === null) return at("access", "access");
  if (access === "out" && !contacts.recovery) return at("recover", "access");
  if ((access === "in" || access === "back") && record.lock.length < LOCK.length) return at("lock", "access");
  const chase = access === "out" && record.answerOn && today > record.answerOn ? at("chase-service", "access", record.answerOn) : undefined;
  // These can't wait for the service. A day it has missed is shown beside them.
  if (record.others.length < OTHERS.length) return { ...at("others", "others"), ...(chase && { then: chase }) };
  if (!record.warned) return { ...at("warn", "report"), ...(chase && { then: chase }) };
  if (chase) return chase;
  if (!contacts.report && !record.noReport) return at("report", "report");
  const waiting = access === "out" ? (record.answerOn ? at("wait-service", "access", record.answerOn) : at("ask-service", "access"))
    // A stranger may still hold the email, so this is never finished while it is out of reach.
    : access !== "lost" && record.email === "cant" ? at("email-again", "access") : null;
  const checkIn = LOOK_BACK.find((id) => !record.checkIns.includes(id));
  const on = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  if (checkIn && (!waiting || (on && (on <= today || (waiting.on && on < waiting.on))))) return at("check-in", "after", on);
  return waiting ?? at("finished", "after");
}

export function accountDone(record: AccountRecord, step: AccountStep): boolean {
  switch (step) {
    case "money": return record.money === "no" || record.contacts.bank !== undefined;
    case "access": return record.access === "lost" ? record.email !== null
      : (record.email === "done" || record.email === "gone") && (record.access === "in" || record.access === "back") && record.lock.length === LOCK.length;
    case "others": return record.others.length === OTHERS.length;
    case "report": return record.warned && (record.noReport || record.contacts.report !== undefined);
    case "after": return LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}

export const accountAnswered = (record: AccountRecord, step: AccountStep) =>
  (step === "money" && !record.contacts.bank) || (step === "access" && record.access === "lost");
