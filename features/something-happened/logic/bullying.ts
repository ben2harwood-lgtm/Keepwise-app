import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";
import { CHECK_INS, checkInOn, FOUR_NATIONS, MAX_EARLIER, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

/**
 * A child is being bullied online. Like the scam path, this keeps dates, fixed choices and reference numbers only:
 * never the child, the other child, the school, a message or a picture.
 */
export const TALK = ["listened", "together"] as const;
export const KEEP = ["written", "messages"] as const;
export const APP = ["reply", "report", "block"] as const;
export const CONTACTS = ["police", "school", "complaint", "further"] as const;
export type BullyingContact = (typeof CONTACTS)[number];

export type BullyingRecord = {
  /** The day the adult first ticked something here. Check-ins count from it. */
  startedOn: string | null;
  talk: (typeof TALK)[number][];
  keep: (typeof KEEP)[number][];
  /** Harm, threats, harassment, hate, pressure or suspected abuse, or the adult isn't sure. */
  crime: (typeof YES_NO)[number] | null;
  app: (typeof APP)[number][];
  /** Whether anyone from the child's school may be involved. "yes" covers not sure. */
  school: (typeof YES_NO)[number] | null;
  nation: (typeof FOUR_NATIONS)[number] | null;
  /** Where the adult lives, if it isn't where the school is. */
  home: (typeof FOUR_NATIONS)[number] | null;
  contacts: Partial<Record<BullyingContact, Contact>>;
  /** Police calls made before a new threat was reported here, oldest first. Kept for their references. A new threat needs a call of its own. */
  earlierPolice: Contact[];
  /** The day agreed with the school to look at it again. */
  reviewOn: string | null;
  /** The day the school said it would answer a formal complaint. */
  answerOn: string | null;
  /** The school's own complaints process has ended and the bullying hasn't. */
  finalAnswer: boolean;
  stopped: (typeof YES_NO)[number] | null;
  /** The adult doesn't want to take it further, although it hasn't stopped or a complaint is still open. */
  settled: boolean;
  checkIns: CheckIn[];
};

export const emptyBullying: BullyingRecord = {
  startedOn: null, talk: [], keep: [], crime: null, app: [], school: null, nation: null, home: null, contacts: {}, earlierPolice: [], reviewOn: null, answerOn: null,
  finalAnswer: false, stopped: null, settled: false, checkIns: [],
};

export function changedBullying(record: BullyingRecord, next: Partial<BullyingRecord>): BullyingRecord {
  const merged = { ...record, ...next };
  // An earlier call says nothing about a new threat. Taking the answer back puts the call back.
  if (merged.crime === "yes" && record.crime !== "yes" && record.contacts.police && merged.contacts.police) {
    const { police, ...contacts } = merged.contacts;
    Object.assign(merged, { contacts, earlierPolice: [...merged.earlierPolice, police].slice(-MAX_EARLIER) });
  } else if (merged.crime !== "yes" && merged.earlierPolice.length && !merged.contacts.police) {
    Object.assign(merged, { contacts: { ...merged.contacts, police: merged.earlierPolice.at(-1) }, earlierPolice: merged.earlierPolice.slice(0, -1) });
  }
  const { school, complaint } = merged.contacts;
  if (school && merged.reviewOn && merged.reviewOn < school.on) merged.reviewOn = null;
  if (complaint && merged.answerOn && merged.answerOn < complaint.on) merged.answerOn = null;
  if (merged.stopped !== "no" && !complaint) merged.settled = false;
  return merged;
}

export function parseBullying(value: unknown): BullyingRecord | null {
  const record = readRecord<BullyingRecord>(value, {
    startedOn: nullable(validDay), talk: uniqueTextList(oneOf(TALK), TALK.length), keep: uniqueTextList(oneOf(KEEP), KEEP.length),
    crime: nullable(oneOf(YES_NO)), app: uniqueTextList(oneOf(APP), APP.length), school: nullable(oneOf(YES_NO)),
    nation: nullable(oneOf(FOUR_NATIONS)), home: nullable(oneOf(FOUR_NATIONS)),
    contacts: (contacts) => readRecord<BullyingRecord["contacts"]>(contacts, {
      police: validContact, school: validContact, complaint: validContact, further: validContact,
    }, CONTACTS) !== null,
    earlierPolice: (earlier) => validEarlier(earlier),
    reviewOn: nullable(validDay), answerOn: nullable(validDay), finalAnswer: boolean, stopped: nullable(oneOf(YES_NO)), settled: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && changedBullying(emptyBullying, record);
}

export const BULLYING_STEPS = ["listen", "crime", "keep", "app", "school", "after"] as const;
export type BullyingStep = (typeof BULLYING_STEPS)[number];
export type BullyingNextId =
  | "listen" | "keep" | "crime" | "police" | "app" | "school-who" | "school" | "wait-school" | "review-school" | "complain"
  | "ask-answer" | "wait-answer" | "chase-answer" | "further" | "wait-further" | "review-home" | "still-going" | "check-in" | "finished";
export type BullyingNext = Next<BullyingNextId, BullyingStep>;

/** A week is our own suggestion, and only used when the school hasn't given a day. No nation sets one. */
const REVIEW_DAYS = 7;
export function reviewDate(record: BullyingRecord): { on: string; from: "school" | "us" } | null {
  const { school } = record.contacts;
  if (!school) return null;
  return record.reviewOn ? { on: record.reviewOn, from: "school" } : { on: addDays(school.on, REVIEW_DAYS), from: "us" };
}

/** It can stop while a complaint is still open. The complaint is over only when the adult says so. */
export const over = (record: BullyingRecord) => record.settled || (record.stopped === "yes" && !record.contacts.complaint);

/** What the school, or the lack of one, leaves to do. Null once it has stopped or the adult has ended it. */
function followUp(record: BullyingRecord, today: string): BullyingNext | null {
  const { contacts, stopped } = record;
  if (over(record)) return null;
  if (record.school !== "yes") {
    if (stopped === "no") return { id: "still-going", step: "school", on: null };
    // Once the week is up the question stands until it's answered, without a date that looks missed.
    const week = checkInOn(record.startedOn, "week");
    return { id: "review-home", step: "school", on: week && today < week ? week : null };
  }
  // A complaint has told the school too.
  if (!contacts.school && !contacts.complaint) return { id: "school", step: "school", on: null };
  if (contacts.further && record.finalAnswer) return { id: "wait-further", step: "school", on: null };
  if (record.finalAnswer) return { id: "further", step: "school", on: null };
  if (contacts.complaint) {
    if (!record.answerOn) return { id: "ask-answer", step: "school", on: null };
    return { id: today > record.answerOn ? "chase-answer" : "wait-answer", step: "school", on: record.answerOn };
  }
  if (stopped === "no") return { id: "complain", step: "school", on: null };
  const review = reviewDate(record);
  return { id: review && today >= review.on ? "review-school" : "wait-school", step: "school", on: review?.on ?? null };
}

const PRESSING: readonly BullyingNextId[] = ["review-school", "chase-answer"];
const WAITING: readonly BullyingNextId[] = ["wait-school", "wait-answer", "wait-further", "still-going"];

export function nextBullying(record: BullyingRecord, today: string): BullyingNext {
  const { contacts } = record;
  const at = (id: BullyingNextId, step: BullyingStep): BullyingNext => ({ id, step, on: null });
  // Threats don't wait for a school, or for anything else on the page.
  if (record.crime === "yes" && !contacts.police) return at("police", "crime");
  const follow = followUp(record, today);
  if (follow && PRESSING.includes(follow.id)) return follow;
  if (record.talk.length < TALK.length) return at("listen", "listen");
  if (record.crime === null) return at("crime", "crime");
  if (record.keep.length < KEEP.length) return at("keep", "keep");
  if (record.app.length < APP.length) return at("app", "app");
  if (record.school === null && !over(record)) return at("school-who", "school");

  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const on = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  const check: BullyingNext | null = checkIn ? { id: "check-in", step: "after", on } : null;
  const checkDue = check !== null && (on === null || on <= today);
  const early = follow?.id === "review-home" && follow.on !== null && today < follow.on;
  // A check-in that's due is shown beside something the adult has to do, and ahead of something they're waiting for.
  if (follow && !WAITING.includes(follow.id) && !early) return checkDue ? { ...follow, then: [check] } : follow;
  if (check && (checkDue || !follow || (on !== null && follow.on !== null && on < follow.on))) return check;
  return follow ?? check ?? at("finished", "after");
}

export function bullyingDone(record: BullyingRecord, step: BullyingStep): boolean {
  switch (step) {
    case "listen": return record.talk.length === TALK.length;
    case "keep": return record.keep.length === KEEP.length;
    case "crime": return record.crime === "no" || record.contacts.police !== undefined;
    case "app": return record.app.length === APP.length;
    case "school": return over(record);
    case "after": return record.checkIns.length === CHECK_INS.length;
  }
}

export const bullyingAnswered = (record: BullyingRecord, step: BullyingStep) =>
  (step === "crime" && !record.contacts.police) || (step === "school" && record.stopped === "yes" && !record.settled);
