import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addEarlier, CHECK_INS, checkInOn, dueNow, forPerson, NATIONS, toTick, PEOPLE, validBefore, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

/** Someone else has got into an account. Never keeps which account, a username, an email address or a password. */
export const ACCESS = ["in", "out", "back", "lost", "untried"] as const;
export const EMAIL = ["done", "unchecked", "cant", "gone", "none"] as const;
export const LOCK = ["password", "signout"] as const;
export const OTHERS = ["details", "same", "twostep", "devices"] as const;
export const CONTACTS = ["bank", "recovery", "report"] as const;
export type AccountContact = (typeof CONTACTS)[number];

export type Request = Contact & { answerOn: string | null };

export type AccountRecord = {
  startedOn: string | null;
  who: (typeof PEOPLE)[number] | null;
  /** Money gone, or bank or card details within reach. "yes" covers not sure. */
  money: (typeof YES_NO)[number] | null;
  access: (typeof ACCESS)[number] | null;
  /** The email used to recover the account. Checked first, because it can reset the rest. */
  email: (typeof EMAIL)[number] | null;
  /** The email is gone for good, and the accounts that used it have a new address. */
  moved: boolean;
  lock: (typeof LOCK)[number][];
  others: (typeof OTHERS)[number][];
  warned: boolean;
  nation: (typeof NATIONS)[number] | null;
  contacts: Partial<Record<AccountContact, Contact>>;
  /** Earlier requests, oldest first, each with the day the service gave for it. Kept when they are locked out again. */
  earlier: Request[];
  /** The day the service said it would answer. */
  answerOn: string | null;
  noReport: boolean;
  checkIns: CheckIn[];
  /** Plans set aside for anyone else it happened to. */
  before: AccountRecord[];
};

export const emptyAccount: AccountRecord = {
  startedOn: null, who: null, money: null, email: null, moved: false, access: null, lock: [], others: [], warned: false, nation: null, contacts: {}, earlier: [], answerOn: null,
  noReport: false, checkIns: [], before: [],
};

function settle(record: AccountRecord): AccountRecord {
  const { recovery } = record.contacts;
  return {
    ...record, moved: record.moved && record.email === "gone",
    answerOn: recovery && record.answerOn && record.answerOn < recovery.on ? null : record.answerOn,
  };
}

export function changedAccount(record: AccountRecord, next: Partial<AccountRecord>): AccountRecord {
  if (next.before) return { ...record, ...next };
  const theirs = forPerson(record, next.who ?? null, emptyAccount);
  if (theirs) return theirs;
  const merged = { ...record, ...next };
  // Checks ticked as "doesn't apply" while locked out have to be made once they're back in, and the other way round.
  if (record.access && merged.access && merged.access !== record.access) {
    const shut = (access: AccountRecord["access"]) => access === "out" || access === "lost";
    const wasShut = shut(record.access), isShut = shut(merged.access);
    if (wasShut !== isShut) merged.lock = [];
    if (wasShut && !isShut) Object.assign(merged, { email: null, others: [] });
    // Locked out again: the old request and its day belong to the last time.
    if (merged.access === "out" && !wasShut && merged.contacts.recovery) {
      const { recovery, ...contacts } = merged.contacts;
      Object.assign(merged, { contacts, earlier: addEarlier(merged.earlier, { ...recovery, answerOn: merged.answerOn }), answerOn: null });
    }
  }
  return settle(merged);
}

const validRequest = (value: unknown) => {
  if (typeof value !== "object" || value === null) return false;
  const { answerOn, ...contact } = value as Request;
  return validContact(contact) && (answerOn === null || validDay(answerOn));
};

/** Undoes a wrong answer: the newest earlier request is the one in hand after all. */
export function sameRequest(record: AccountRecord): Partial<AccountRecord> {
  const last = record.earlier.at(-1);
  if (!last || record.contacts.recovery) return {};
  const { answerOn, ...recovery } = last;
  return { contacts: { ...record.contacts, recovery }, answerOn, earlier: record.earlier.slice(0, -1) };
}

export function parseAccount(value: unknown): AccountRecord | null {
  const record = readRecord<AccountRecord>(value, {
    startedOn: nullable(validDay), who: nullable(oneOf(PEOPLE)), money: nullable(oneOf(YES_NO)), access: nullable(oneOf(ACCESS)),
    email: nullable(oneOf(EMAIL)), moved: boolean, lock: uniqueTextList(oneOf(LOCK), LOCK.length), others: uniqueTextList(oneOf(OTHERS), OTHERS.length), warned: boolean,
    nation: nullable(oneOf(NATIONS)),
    contacts: (contacts) => readRecord<AccountRecord["contacts"]>(contacts, {
      bank: validContact, recovery: validContact, report: validContact,
    }, CONTACTS) !== null,
    earlier: (earlier) => validEarlier(earlier, validRequest), answerOn: nullable(validDay), noReport: boolean, checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
    before: (before) => validBefore(before, parseAccount),
  });
  return record && settle(record);
}

export const ACCOUNT_STEPS = ["money", "access", "others", "report", "after"] as const;
export type AccountStep = (typeof ACCOUNT_STEPS)[number];
export type AccountNextId =
  | "money" | "bank" | "email" | "email-again" | "email-moved" | "access" | "recover" | "lock" | "others" | "warn" | "report" | "ask-service" | "wait-service" | "chase-service"
  | "check-in" | "finished";
export type AccountNext = Next<AccountNextId, AccountStep>;

/** The first look back is after a week. There is nothing to check on the day itself. */
export const LOOK_BACK = ["week", "month"] as const satisfies readonly CheckIn[];

/** One thing to do now. Reporting stays beside whatever comes first, because in Northern Ireland it can be urgent. */
export function nextAccount(record: AccountRecord, today: string): AccountNext {
  const first = nextStep(record, today);
  if (record.money === null || record.contacts.report || record.noReport || first.id === "report") return first;
  return { ...first, then: [{ id: "report", step: "report", on: null }, ...(first.then ?? [])] };
}

function nextStep(record: AccountRecord, today: string): AccountNext {
  const { access, contacts, money } = record;
  const at = (id: AccountNextId, step: AccountStep, on: string | null = null): AccountNext => ({ id, step, on });
  if (money === null) return at("money", "money");
  if (money === "yes" && !contacts.bank) return at("bank", "money");
  if (record.email === null || record.email === "unchecked") return at("email", "access");
  if (access === null || access === "untried") return at("access", "access");
  // A stranger may still hold the email, and it can open their other accounts, so it is never hidden behind the service.
  const email = record.email === "cant" ? at("email-again", "access") : record.email === "gone" && !record.moved ? at("email-moved", "access") : null;
  if (access === "out" && !contacts.recovery) return email ? { ...at("recover", "access"), then: [email] } : at("recover", "access");
  if ((access === "in" || access === "back") && record.lock.length < LOCK.length) return at("lock", "access");
  const chase = access === "out" && record.answerOn && today > record.answerOn ? at("chase-service", "access", record.answerOn) : null;
  const beside = (first: AccountNext, ...others: (AccountNext | null)[]): AccountNext => {
    const then = others.filter((step) => step !== null);
    return then.length ? { ...first, then } : first;
  };
  // These can't wait for the service. A day it has missed is shown beside them.
  if (record.others.length < OTHERS.length) return beside(at("others", "others"), chase, email);
  if (!record.warned) return beside(at("warn", "report"), chase, email);
  if (chase) return beside(chase, email);
  if (!contacts.report && !record.noReport) return beside(at("report", "report"), email);
  const wait = access !== "out" ? null : record.answerOn ? at("wait-service", "access", record.answerOn) : at("ask-service", "access");
  const checkIn = toTick(LOOK_BACK).find((id) => !record.checkIns.includes(id));
  const check = checkIn ? at("check-in", "after", checkInOn(record.startedOn, checkIn)) : null;
  const checkDue = check !== null && dueNow(check.on, today);
  if (email) return beside(email, checkDue ? check : null, wait);
  if (check && (!wait || checkDue || (check.on && wait.on && check.on < wait.on))) return beside(check, wait);
  return wait ?? at("finished", "after");
}

export function accountDone(record: AccountRecord, step: AccountStep): boolean {
  switch (step) {
    case "money": return record.money === "no" || record.contacts.bank !== undefined;
    case "access": return (record.email === "done" || record.email === "none" || (record.email === "gone" && record.moved))
      && (record.access === "lost" || ((record.access === "in" || record.access === "back") && record.lock.length === LOCK.length));
    case "others": return record.others.length === OTHERS.length;
    case "report": return record.warned && (record.noReport || record.contacts.report !== undefined);
    case "after": return toTick(LOOK_BACK).length > 0 && LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}

export const accountAnswered = (record: AccountRecord, step: AccountStep) =>
  (step === "money" && !record.contacts.bank) || (step === "access" && record.access === "lost");
