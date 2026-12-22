import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { LOOK_BACK } from "./account";
import { CHECK_INS, checkInOn, PEOPLE, validContact, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

/** A lost or stolen phone. Never keeps its number, its IMEI, where it was or whose it is by name. */
export const KINDS = ["lost", "stolen"] as const;
export const ACCOUNTS = ["email", "device", "banking", "messages"] as const;
export const CONTACTS = ["network", "bank", "police", "insurer"] as const;
export type PhoneContact = (typeof CONTACTS)[number];

export type PhoneRecord = {
  startedOn: string | null;
  who: (typeof PEOPLE)[number] | null;
  /** Marked as lost from another device, or tried to. */
  locked: boolean;
  /** Taken unlocked, or someone may know the passcode. "yes" covers not sure. */
  open: (typeof YES_NO)[number] | null;
  kind: (typeof KINDS)[number] | null;
  contacts: Partial<Record<PhoneContact, Contact>>;
  accounts: (typeof ACCOUNTS)[number][];
  insured: (typeof YES_NO)[number] | null;
  found: boolean;
  checkIns: CheckIn[];
};

export const emptyPhone: PhoneRecord = {
  startedOn: null, who: null, locked: false, open: null, kind: null, contacts: {}, accounts: [], insured: null, found: false, checkIns: [],
};

export const changedPhone = (record: PhoneRecord, next: Partial<PhoneRecord>): PhoneRecord => ({ ...record, ...next });

export function parsePhone(value: unknown): PhoneRecord | null {
  return readRecord<PhoneRecord>(value, {
    startedOn: nullable(validDay), who: nullable(oneOf(PEOPLE)), locked: boolean, open: nullable(oneOf(YES_NO)), kind: nullable(oneOf(KINDS)),
    contacts: (contacts) => readRecord<PhoneRecord["contacts"]>(contacts, {
      network: validContact, bank: validContact, police: validContact, insurer: validContact,
    }, CONTACTS) !== null,
    accounts: uniqueTextList(oneOf(ACCOUNTS), ACCOUNTS.length), insured: nullable(oneOf(YES_NO)), found: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
}

export const PHONE_STEPS = ["lock", "money", "accounts", "report", "after"] as const;
export type PhoneStep = (typeof PHONE_STEPS)[number];
export type PhoneNextId =
  | "lock" | "network" | "open" | "bank" | "accounts" | "kind" | "police" | "insured" | "insurer" | "check-in" | "finished";
export type PhoneNext = Next<PhoneNextId, PhoneStep>;

/** Someone may be able to get in, or it was stolen. Police advice is to call the bank after any theft, locked or not. */
export const bankFirst = (record: PhoneRecord) => record.open === "yes" || record.kind === "stolen";

export function nextPhone(record: PhoneRecord, today: string): PhoneNext {
  const { contacts } = record;
  const at = (id: PhoneNextId, step: PhoneStep, on: string | null = null): PhoneNext => ({ id, step, on });
  if (record.found && !bankFirst(record)) return at("finished", "after");
  // Locking is quick and also stops the phone being used to pay. If someone may be inside it, the bank comes before the network's queue.
  if (!record.locked && !record.found) return at("lock", "lock");
  if (record.open === null && !record.found) return at("open", "money");
  if (bankFirst(record) && !contacts.bank) return at("bank", "money");
  if (!contacts.network && !record.found) return at("network", "lock");
  if (record.accounts.length < ACCOUNTS.length) return at("accounts", "accounts");
  // It may have been used while it was gone, so a phone that comes back still needs the two steps above.
  if (record.found) return at("finished", "after");
  if (record.kind === null) return at("kind", "report");
  if (record.kind === "stolen" && !contacts.police) return at("police", "report");
  if (record.insured === null) return at("insured", "report");
  if (record.insured === "yes" && !contacts.insurer) return at("insurer", "report");
  const checkIn = LOOK_BACK.find((id) => !record.checkIns.includes(id));
  return checkIn ? at("check-in", "after", today ? checkInOn(record.startedOn, checkIn) : null) : at("finished", "after");
}

export function phoneDone(record: PhoneRecord, step: PhoneStep): boolean {
  const { contacts } = record;
  switch (step) {
    case "lock": return record.locked && contacts.network !== undefined;
    case "money": return contacts.bank !== undefined || (record.open === "no" && !bankFirst(record));
    case "accounts": return record.accounts.length === ACCOUNTS.length;
    case "report": return (record.kind === "lost" || (record.kind === "stolen" && contacts.police !== undefined))
      && (record.insured === "no" || (record.insured === "yes" && contacts.insurer !== undefined));
    case "after": return (record.found && (!bankFirst(record) || (phoneDone(record, "money") && phoneDone(record, "accounts"))))
      || LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}
