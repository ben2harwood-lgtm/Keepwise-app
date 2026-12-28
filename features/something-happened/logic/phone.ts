import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { LOOK_BACK } from "./account";
import { callChanged, CHECK_INS, checkInOn, PEOPLE, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Covered, type Next } from "./shared";

/** A lost or stolen phone. Never keeps its number, its IMEI, where it was or whose it is by name. */
export const KINDS = ["lost", "stolen"] as const;
/** "cant" covers not sure. */
export const LOCKED = ["yes", "cant"] as const;
export const ACCOUNTS = ["email", "device", "banking", "warn", "messages"] as const;
export const CONTACTS = ["network", "bank", "police", "insurer"] as const;
export type PhoneContact = (typeof CONTACTS)[number];

export type PhoneRecord = {
  startedOn: string | null;
  who: (typeof PEOPLE)[number] | null;
  /** Whether marking it as lost from another device worked. */
  locked: (typeof LOCKED)[number] | null;
  /** Taken unlocked, or someone may know the passcode. "yes" covers not sure. */
  open: (typeof YES_NO)[number] | null;
  kind: (typeof KINDS)[number] | null;
  /** Whether a bank card was with it. "yes" covers not sure. */
  card: (typeof YES_NO)[number] | null;
  /** Whether banking apps or payment cards are on it. "yes" covers not sure. */
  apps: (typeof YES_NO)[number] | null;
  contacts: Partial<Record<PhoneContact, Contact>>;
  /** Whether the last bank call covers everything answered since. Null asks. */
  bankKnows: Covered;
  /** Bank calls made before something new came up, oldest first. */
  earlierBank: Contact[];
  accounts: (typeof ACCOUNTS)[number][];
  /** Some of `accounts` can't be done until a code or a new SIM comes. */
  waiting: boolean;
  insured: (typeof YES_NO)[number] | null;
  found: boolean;
  /** It's back: whether someone else had it, may have used it, or has its SIM. "yes" covers not sure. */
  used: (typeof YES_NO)[number] | null;
  /** It's back: whoever was told about it has been told again. */
  told: boolean;
  checkIns: CheckIn[];
};

export const emptyPhone: PhoneRecord = {
  startedOn: null, who: null, locked: null, open: null, kind: null, card: null, apps: null, contacts: {}, bankKnows: null, earlierBank: [], accounts: [], waiting: false, insured: null, found: false, used: null, told: false,
  checkIns: [],
};

export function changedPhone(record: PhoneRecord, next: Partial<PhoneRecord>): PhoneRecord {
  // A card, a way in or a theft that nobody had mentioned when the bank was called.
  const now = { ...record, ...next };
  const worse = (now.card === "yes" && record.card !== "yes") || (now.apps === "yes" && record.apps !== "yes") || (now.open === "yes" && record.open !== "yes")
    || (now.kind === "stolen" && record.kind !== "stolen") || (now.used === "yes" && record.used !== "yes");
  const merged = callChanged(record, now, { contact: "bank", covered: "bankKnows", earlier: "earlierBank", worse });
  if (!merged.found) Object.assign(merged, { used: null, told: false });
  return merged;
}

export function parsePhone(value: unknown): PhoneRecord | null {
  return readRecord<PhoneRecord>(value, {
    startedOn: nullable(validDay), who: nullable(oneOf(PEOPLE)), locked: nullable(oneOf(LOCKED)), open: nullable(oneOf(YES_NO)), kind: nullable(oneOf(KINDS)), card: nullable(oneOf(YES_NO)), apps: nullable(oneOf(YES_NO)),
    contacts: (contacts) => readRecord<PhoneRecord["contacts"]>(contacts, {
      network: validContact, bank: validContact, police: validContact, insurer: validContact,
    }, CONTACTS) !== null,
    bankKnows: nullable(oneOf(YES_NO)), earlierBank: (earlier) => validEarlier(earlier),
    accounts: uniqueTextList(oneOf(ACCOUNTS), ACCOUNTS.length), waiting: boolean, insured: nullable(oneOf(YES_NO)),
    found: boolean, used: nullable(oneOf(YES_NO)), told: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
}

export const PHONE_STEPS = ["lock", "money", "accounts", "report", "after"] as const;
export type PhoneStep = (typeof PHONE_STEPS)[number];
export type PhoneNextId =
  | "lock" | "network" | "open" | "card" | "bank" | "bank-again" | "accounts" | "sim" | "police" | "insured" | "insurer" | "back" | "tell-back" | "check-in" | "finished";
export type PhoneNext = Next<PhoneNextId, PhoneStep>;

/** Someone may be able to get in, or it was stolen. Police advice is to call the bank after any theft, locked or not. */
export const bankFirst = (record: PhoneRecord) => record.open === "yes" || record.kind === "stolen" || record.used === "yes";
/** Nobody but the people at home had it, and its own SIM is still in it, so nothing on it needs protecting. */
const unused = (record: PhoneRecord) => record.found && record.used === "no" && !bankFirst(record);
/** Cards with it, or on it, need the call too, even if nobody can get into the phone. A phone that's back may have come back without its card. */
export const callsBank = (record: PhoneRecord) => bankFirst(record) || record.card === "yes" || (record.apps === "yes" && !unused(record));
const cardsKnown = (record: PhoneRecord) => record.card !== null && (record.apps !== null || unused(record));
/** The accounts still to do. Having the handset back says nothing about who controls its number, so messages stay on the list. */
const accountsLeft = (record: PhoneRecord) => ACCOUNTS.some((id) => !record.accounts.includes(id));

export function nextPhone(record: PhoneRecord, today: string): PhoneNext {
  const { contacts, found } = record;
  const at = (id: PhoneNextId, step: PhoneStep, on: string | null = null): PhoneNext => ({ id, step, on });
  // The bank was called before the adult said this. Only they know whether it came up.
  if (contacts.bank && record.bankKnows === null && callsBank(record)) return at("bank-again", "money");
  // A missing card can be spent whether or not the phone is locked, or is back, so its bank comes before anything else.
  if (record.card === "yes" && !contacts.bank) return at("bank", "money");
  // So does the bank's call after a theft, or if someone could get into the phone.
  if (found && record.used === null) return bankFirst(record) && !contacts.bank ? { ...at("bank", "money"), then: [at("back", "after")] } : at("back", "after");
  // Locking is quick and also stops the phone being used to pay. If someone may be inside it, the bank comes before the network's queue.
  if (!record.locked && !found) return at("lock", "lock");
  if (callsBank(record) && !contacts.bank) return at("bank", "money");
  if ((record.kind === null || record.open === null) && !(found && (unused(record) || record.kind !== null))) return at("open", "money");
  if (!cardsKnown(record) && !contacts.bank) return at("card", "money");
  if (!contacts.network && !unused(record)) return at("network", "lock");
  // A new SIM or a code can take days to come, so what waits for one never holds up the police or the insurer.
  const left = accountsLeft(record) && !unused(record);
  const onlySim = ACCOUNTS.every((id) => id === "messages" || record.accounts.includes(id));
  if (left && !record.waiting && !onlySim) {
    const then = record.kind === "stolen" && !contacts.police ? [at("police", "report")] : [];
    return { ...at("accounts", "accounts"), ...(then.length && { then }) };
  }
  // A theft is still a crime, and may still be insured, once the phone is back.
  if (record.kind === "stolen" && !contacts.police) return at("police", "report");
  // Cover for a theft, or for what someone did with the phone, is claimed whether or not it is back.
  const insurance = record.insured === null ? at("insured", "report") : record.insured === "yes" && !contacts.insurer ? at("insurer", "report") : null;
  if (insurance && (!found || record.kind === "stolen" || record.used === "yes")) return insurance;
  if (found) {
    if (!record.told && Object.keys(contacts).length > 0) return at("tell-back", "after");
    return left ? at("sim", "accounts") : at("finished", "after");
  }
  const checkIn = LOOK_BACK.find((id) => !record.checkIns.includes(id));
  const on = checkIn && today ? checkInOn(record.startedOn, checkIn) : null;
  if (left && !(on && on <= today)) return at("sim", "accounts");
  return checkIn ? at("check-in", "after", on) : at("finished", "after");
}

export function phoneDone(record: PhoneRecord, step: PhoneStep): boolean {
  const { contacts } = record;
  switch (step) {
    case "lock": return record.locked !== null && contacts.network !== undefined;
    case "money": return (contacts.bank !== undefined && (record.bankKnows !== null || !callsBank(record))) || (!callsBank(record) && record.open === "no" && record.kind === "lost" && cardsKnown(record));
    case "accounts": return !accountsLeft(record);
    case "report": return (record.kind === "lost" || (record.kind === "stolen" && contacts.police !== undefined))
      && (record.insured === "no" || (record.insured === "yes" && contacts.insurer !== undefined));
    case "after": return record.found ? nextPhone(record, "").id === "finished" : LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}

/** Lost, locked and no card with it, or lost and not insured. */
export function phoneAnswered({ contacts }: PhoneRecord, step: PhoneStep): boolean {
  return (step === "money" && !contacts.bank) || (step === "report" && !contacts.police && !contacts.insurer);
}
