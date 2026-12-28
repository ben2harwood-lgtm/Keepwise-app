import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { LOOK_BACK } from "./account";
import { addDays } from "./days";
import { SWITCHES } from "../switches";
import { CHECK_INS, checkInOn, toTick, validContact, type CheckIn, type Contact, type Next } from "./shared";

/** A child has spent money in a game or app without asking. Never keeps the game, the amount or the card. */
export const STOP = ["card", "approval"] as const;
export const SHOPS = ["apple", "google", "playstation", "xbox", "nintendo", "roblox", "epic", "other"] as const;
export const OUTCOMES = ["agreed", "all", "part", "refused"] as const;
export const TALK = ["listened", "agreed"] as const;
export const CONTACTS = ["refund", "again"] as const;
export type SpendingContact = (typeof CONTACTS)[number];

export type SpendingRecord = {
  startedOn: string | null;
  stop: (typeof STOP)[number][];
  shop: (typeof SHOPS)[number] | null;
  /** The shop the refund request went to. The dates and answer belong to it, even if `shop` is changed later. */
  askedShop: (typeof SHOPS)[number] | null;
  contacts: Partial<Record<SpendingContact, Contact>>;
  /** The day the shop said it would answer. */
  answerOn: string | null;
  /** The day the shop said an agreed refund would arrive. */
  arrivesOn: string | null;
  outcome: (typeof OUTCOMES)[number] | null;
  settled: boolean;
  talk: (typeof TALK)[number][];
  checkIns: CheckIn[];
};

export const emptySpending: SpendingRecord = {
  startedOn: null, stop: [], shop: null, askedShop: null, contacts: {}, answerOn: null, arrivesOn: null, outcome: null, settled: false, talk: [], checkIns: [],
};

/** The request an answer is due for: the second one, once it has been made. */
const latest = (record: SpendingRecord) => record.contacts.again ?? record.contacts.refund;

export function changedSpending(record: SpendingRecord, next: Partial<SpendingRecord>): SpendingRecord {
  const merged = { ...record, ...next };
  const { refund, again } = merged.contacts, before = record.contacts;
  // The page asks whether it's the same request or a new one before a changed shop can be used (`newRequest`).
  if (refund && !before.refund) merged.askedShop = merged.shop;
  // Another shop never promised the last one's day.
  if (record.askedShop && next.askedShop && next.askedShop !== record.askedShop) merged.answerOn = null;
  // Asking again starts a new wait.
  if (!before.again && again) Object.assign(merged, { outcome: null, answerOn: null, arrivesOn: null });
  // A new request means the money part isn't over.
  if (record.settled && ((!before.refund && refund) || (!before.again && again))) merged.settled = false;
  const asked = latest(merged);
  if (asked && merged.answerOn && merged.answerOn < asked.on) merged.answerOn = null;
  if (asked && merged.arrivesOn && merged.arrivesOn < asked.on) merged.arrivesOn = null;
  return merged;
}

/** A new request to a different company. Nothing the old one said, or was asked, carries over. */
export const newRequest: Partial<SpendingRecord> = { contacts: {}, askedShop: null, outcome: null, answerOn: null, arrivesOn: null, settled: false };

export function parseSpending(value: unknown): SpendingRecord | null {
  return readRecord<SpendingRecord>(value, {
    startedOn: nullable(validDay), stop: uniqueTextList(oneOf(STOP), STOP.length), shop: nullable(oneOf(SHOPS)), askedShop: nullable(oneOf(SHOPS)),
    contacts: (contacts) => readRecord<SpendingRecord["contacts"]>(contacts, { refund: validContact, again: validContact }, CONTACTS) !== null,
    answerOn: nullable(validDay), arrivesOn: nullable(validDay), outcome: nullable(oneOf(OUTCOMES)), settled: boolean, talk: uniqueTextList(oneOf(TALK), TALK.length),
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
}

export const SPENDING_STEPS = ["stop", "refund", "answer", "child", "after"] as const;
export type SpendingStep = (typeof SPENDING_STEPS)[number];
export type SpendingNextId =
  | "stop" | "shop" | "refund" | "child" | "look-answer" | "wait-answer" | "chase-answer" | "wait-refund" | "chase-refund" | "ask-refund" | "again" | "decide" | "check-in" | "finished";
export type SpendingNext = Next<SpendingNextId, SpendingStep>;

/** Apple says 24 to 48 hours for an update, and Google up to four days. The others publish nothing we could check. */
const DAYS: Partial<Record<(typeof SHOPS)[number], number>> = { apple: 2, google: 4 };
const OUR_DAYS = 7;
export function answerDate(record: SpendingRecord): { on: string; from: "shop" | "published" | "us" } | null {
  const asked = latest(record);
  if (!asked || record.outcome || record.settled) return null;
  if (record.answerOn) return { on: record.answerOn, from: "shop" };
  if (!SWITCHES.dates) return null;
  const days = record.contacts.again ? undefined : record.askedShop ? DAYS[record.askedShop] : undefined;
  return { on: addDays(asked.on, days ?? OUR_DAYS), from: days ? "published" : "us" };
}

/** Everything about the money that is still open. */
function moneyNext(record: SpendingRecord, today: string): SpendingNext | null {
  const at = (id: SpendingNextId, step: SpendingStep, on: string | null = null): SpendingNext => ({ id, step, on });
  const { contacts, outcome, arrivesOn } = record;
  if (record.settled || outcome === "all") return null;
  if (!contacts.refund) return at(record.shop ? "refund" : "shop", "refund");
  if (outcome === "agreed") return arrivesOn ? at(today > arrivesOn ? "chase-refund" : "wait-refund", "answer", arrivesOn) : at("ask-refund", "answer");
  if (outcome) return at(contacts.again ? "decide" : "again", "answer");
  const answer = answerDate(record);
  if (!answer) return at("look-answer", "answer");
  return at(today > answer.on ? "chase-answer" : "wait-answer", "answer", answer.on);
}

export function nextSpending(record: SpendingRecord, today: string): SpendingNext {
  const money = moneyNext(record, today);
  const waits = money?.id === "look-answer" || money?.id === "wait-answer" || money?.id === "wait-refund";
  const id = toTick(LOOK_BACK).find((each) => !record.checkIns.includes(each));
  const checkIn: SpendingNext | null = id ? { id: "check-in", step: "after", on: checkInOn(record.startedOn, id) } : null;
  const now: SpendingNext[] = [];
  if (record.stop.length < STOP.length) now.push({ id: "stop", step: "stop", on: null });
  if (money && !waits) now.push(money);
  if (record.talk.length < TALK.length) now.push({ id: "child", step: "child", on: null });
  if (checkIn?.on && checkIn.on <= today) now.push(checkIn);
  // A day that has come or gone is shown beside whatever is first, so an unticked box never hides it.
  const [first, ...rest] = now;
  const then = rest.filter((step) => step.on);
  if (first) return then.length ? { ...first, then } : first;
  // Nothing is due. The soonest day comes first, and one without a day last.
  const later = [money, checkIn].filter((step) => step !== null);
  return later.sort((a, b) => (a.on ?? "9").localeCompare(b.on ?? "9"))[0] ?? { id: "finished", step: "after", on: null };
}

export function spendingDone(record: SpendingRecord, step: SpendingStep): boolean {
  switch (step) {
    case "stop": return record.stop.length === STOP.length;
    case "refund": return record.contacts.refund !== undefined || record.settled;
    case "answer": return record.outcome === "all" || record.settled;
    case "child": return record.talk.length === TALK.length;
    case "after": return toTick(LOOK_BACK).length > 0 && LOOK_BACK.every((id) => record.checkIns.includes(id));
  }
}

export const spendingAnswered = (record: SpendingRecord, step: SpendingStep) => step === "answer" && !record.settled;
