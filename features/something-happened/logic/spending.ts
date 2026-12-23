import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { LOOK_BACK } from "./account";
import { addDays } from "./days";
import { CHECK_INS, checkInOn, validContact, type CheckIn, type Contact, type Next } from "./shared";

/** A child has spent money in a game or app without asking. Never keeps the game, the amount or the card. */
export const STOP = ["card", "approval"] as const;
export const SHOPS = ["apple", "google", "playstation", "xbox", "nintendo", "roblox", "epic", "other"] as const;
export const OUTCOMES = ["all", "part", "refused"] as const;
export const TALK = ["listened", "agreed"] as const;
export const CONTACTS = ["refund", "again"] as const;
export type SpendingContact = (typeof CONTACTS)[number];

export type SpendingRecord = {
  startedOn: string | null;
  stop: (typeof STOP)[number][];
  shop: (typeof SHOPS)[number] | null;
  contacts: Partial<Record<SpendingContact, Contact>>;
  /** The day the shop said it would answer. */
  answerOn: string | null;
  outcome: (typeof OUTCOMES)[number] | null;
  settled: boolean;
  talk: (typeof TALK)[number][];
  checkIns: CheckIn[];
};

export const emptySpending: SpendingRecord = {
  startedOn: null, stop: [], shop: null, contacts: {}, answerOn: null, outcome: null, settled: false, talk: [], checkIns: [],
};

/** The request an answer is due for: the second one, once it has been made. */
const latest = (record: SpendingRecord) => record.contacts.again ?? record.contacts.refund;

export function changedSpending(record: SpendingRecord, next: Partial<SpendingRecord>): SpendingRecord {
  const merged = { ...record, ...next };
  // Asking again starts a new wait.
  if (!record.contacts.again && merged.contacts.again) Object.assign(merged, { outcome: null, answerOn: null });
  const asked = latest(merged);
  if (asked && merged.answerOn && merged.answerOn < asked.on) merged.answerOn = null;
  return merged;
}

export function parseSpending(value: unknown): SpendingRecord | null {
  return readRecord<SpendingRecord>(value, {
    startedOn: nullable(validDay), stop: uniqueTextList(oneOf(STOP), STOP.length), shop: nullable(oneOf(SHOPS)),
    contacts: (contacts) => readRecord<SpendingRecord["contacts"]>(contacts, { refund: validContact, again: validContact }, CONTACTS) !== null,
    answerOn: nullable(validDay), outcome: nullable(oneOf(OUTCOMES)), settled: boolean, talk: uniqueTextList(oneOf(TALK), TALK.length),
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
}

export const SPENDING_STEPS = ["stop", "refund", "answer", "child", "after"] as const;
export type SpendingStep = (typeof SPENDING_STEPS)[number];
export type SpendingNextId =
  | "stop" | "shop" | "refund" | "child" | "wait-answer" | "chase-answer" | "again" | "decide" | "check-in" | "finished";
export type SpendingNext = Next<SpendingNextId, SpendingStep>;

/** Apple says 24 to 48 hours for an update, and Google up to four days. The others publish nothing we could check. */
const DAYS: Partial<Record<(typeof SHOPS)[number], number>> = { apple: 2, google: 4 };
const OUR_DAYS = 7;
export function answerDate(record: SpendingRecord): { on: string; from: "shop" | "published" | "us" } | null {
  const asked = latest(record);
  if (!asked || record.outcome || record.settled) return null;
  if (record.answerOn) return { on: record.answerOn, from: "shop" };
  const days = record.contacts.again ? undefined : record.shop ? DAYS[record.shop] : undefined;
  return { on: addDays(asked.on, days ?? OUR_DAYS), from: days ? "published" : "us" };
}

export function nextSpending(record: SpendingRecord, today: string): SpendingNext {
  const at = (id: SpendingNextId, step: SpendingStep, on: string | null = null): SpendingNext => ({ id, step, on });
  if (record.stop.length < STOP.length) return at("stop", "stop");
  if (!record.contacts.refund && !record.settled) return at(record.shop ? "refund" : "shop", "refund");
  const answer = answerDate(record);
  if (answer && today > answer.on) return at("chase-answer", "answer", answer.on);
  if ((record.outcome === "part" || record.outcome === "refused") && !record.settled) return at(record.contacts.again ? "decide" : "again", "answer");
  if (record.talk.length < TALK.length) return at("child", "child");
  const checkIn = LOOK_BACK.find((id) => !record.checkIns.includes(id));
  const on = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  if (checkIn && (!answer || (on && (on <= today || on < answer.on)))) return at("check-in", "after", on);
  return answer ? at("wait-answer", "answer", answer.on) : at("finished", "after");
}

export function spendingDone(record: SpendingRecord, step: SpendingStep): boolean {
  switch (step) {
    case "stop": return record.stop.length === STOP.length;
    case "refund": return record.contacts.refund !== undefined || record.settled;
    case "answer": return record.outcome === "all" || record.settled;
    case "child": return record.talk.length === TALK.length;
    case "after": return LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}

export const spendingAnswered = (record: SpendingRecord, step: SpendingStep) => step === "answer" && !record.settled;
