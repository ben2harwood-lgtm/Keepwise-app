import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";
import { callChanged, CHECK_INS, checkInOn, dueNow, FOUR_NATIONS, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Covered, type Next } from "./shared";

/**
 * A child is being bullied online. Like the scam path, this keeps dates, fixed choices and reference numbers only:
 * never the child, the other child, the school, a message or a picture.
 */
export const TALK = ["listened", "together"] as const;
export const KEEP = ["written", "messages"] as const;
export const APP = ["reply", "report", "block"] as const;
export const CONTACTS = ["police", "school", "complaint", "further"] as const;
export const ENDED = ["resolved", "left"] as const;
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
  /** Whether the last police call covers what is happening now. Null asks. */
  covered: Covered;
  /** Police calls made before something new happened, oldest first. Kept for their references. */
  earlierPolice: Contact[];
  /** The day agreed with the school to look at it again. */
  reviewOn: string | null;
  /** The day the school said it would answer a formal complaint. */
  answerOn: string | null;
  /** The day whoever is next said they would answer. */
  furtherOn: string | null;
  /** The school's own complaints process has ended and the bullying hasn't. */
  finalAnswer: boolean;
  stopped: (typeof YES_NO)[number] | null;
  /** How the adult ended it: dealt with, or left although it hasn't stopped or a complaint is still open. */
  ended: (typeof ENDED)[number] | null;
  checkIns: CheckIn[];
};

export const emptyBullying: BullyingRecord = {
  startedOn: null, talk: [], keep: [], crime: null, app: [], school: null, nation: null, home: null, contacts: {}, covered: null, earlierPolice: [], reviewOn: null, answerOn: null,
  furtherOn: null, finalAnswer: false, stopped: null, ended: null, checkIns: [],
};

function settle(record: BullyingRecord): BullyingRecord {
  const next = { ...record };
  const { school, complaint, further } = next.contacts;
  if (school && next.reviewOn && next.reviewOn < school.on) next.reviewOn = null;
  if (complaint && next.answerOn && next.answerOn < complaint.on) next.answerOn = null;
  if (!further || (next.furtherOn && next.furtherOn < further.on)) next.furtherOn = null;
  if (next.stopped !== "no" && !complaint) next.ended = null;
  return next;
}

/** A new reason to call the police, or the adult saying it hasn't stopped after any other answer, "I'm not sure" included. */
const worse = (record: BullyingRecord, merged: BullyingRecord) =>
  (merged.crime === "yes" && record.crime !== "yes") || (merged.stopped === "no" && record.stopped !== "no");

export function changedBullying(record: BullyingRecord, next: Partial<BullyingRecord>): BullyingRecord {
  const now = { ...record, ...next };
  const merged = callChanged(record, now, { contact: "police", covered: "covered", earlier: "earlierPolice", worse: worse(record, now) });
  const { complaint, further } = merged.contacts, before = record.contacts;
  // A new complaint means it isn't over.
  if ((complaint && !before.complaint) || (further && !before.further)) merged.ended = null;
  // It has started again, whatever was settled before.
  if (merged.stopped === "no" && record.stopped !== "no") merged.ended = null;
  return settle(merged);
}

export function parseBullying(value: unknown): BullyingRecord | null {
  const record = readRecord<BullyingRecord>(value, {
    startedOn: nullable(validDay), talk: uniqueTextList(oneOf(TALK), TALK.length), keep: uniqueTextList(oneOf(KEEP), KEEP.length),
    crime: nullable(oneOf(YES_NO)), app: uniqueTextList(oneOf(APP), APP.length), school: nullable(oneOf(YES_NO)),
    nation: nullable(oneOf(FOUR_NATIONS)), home: nullable(oneOf(FOUR_NATIONS)),
    contacts: (contacts) => readRecord<BullyingRecord["contacts"]>(contacts, {
      police: validContact, school: validContact, complaint: validContact, further: validContact,
    }, CONTACTS) !== null,
    covered: nullable(oneOf(YES_NO)), earlierPolice: (earlier) => validEarlier(earlier),
    reviewOn: nullable(validDay), answerOn: nullable(validDay), furtherOn: nullable(validDay), finalAnswer: boolean, stopped: nullable(oneOf(YES_NO)), ended: nullable(oneOf(ENDED)),
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  // The page never takes these two in the wrong order.
  if (record?.contacts.school && record.contacts.complaint && record.contacts.school.on > record.contacts.complaint.on) return null;
  return record && settle(record);
}

export const BULLYING_STEPS = ["listen", "crime", "keep", "app", "school", "after"] as const;
export type BullyingStep = (typeof BULLYING_STEPS)[number];
export type BullyingNextId =
  | "listen" | "keep" | "crime" | "police" | "police-again" | "app" | "school-who" | "school" | "ask-school" | "wait-school" | "review-school" | "complain"
  | "ask-answer" | "wait-answer" | "chase-answer" | "further" | "ask-further" | "wait-further" | "chase-further" | "review-home" | "still-going" | "check-in" | "finished";
export type BullyingNext = Next<BullyingNextId, BullyingStep>;

/** A week is our own suggestion, and only used when the school hasn't given a day. No nation sets one. */
const REVIEW_DAYS = 7;
export function reviewDate(record: BullyingRecord): { on: string; from: "school" | "us" } | null {
  const { school } = record.contacts;
  if (!school) return null;
  return record.reviewOn ? { on: record.reviewOn, from: "school" } : { on: addDays(school.on, REVIEW_DAYS), from: "us" };
}

/** It can stop while a complaint is still open. The complaint is over only when the adult says so. */
export const over = (record: BullyingRecord) => record.ended !== null || (record.stopped === "yes" && !record.contacts.complaint);

/** What the school, or the lack of one, leaves to do. Null once it has stopped or the adult has ended it. */
function followUp(record: BullyingRecord, today: string): BullyingNext | null {
  const { contacts, stopped } = record;
  if (over(record)) return null;
  const at = (id: BullyingNextId, on: string | null = null): BullyingNext => ({ id, step: "school", on });
  // A complaint is followed up whatever the other answers say now.
  if (contacts.complaint) {
    if (record.finalAnswer) {
      if (!contacts.further) return at("further");
      return record.furtherOn ? at(today > record.furtherOn ? "chase-further" : "wait-further", record.furtherOn) : at("ask-further");
    }
    return record.answerOn ? at(today > record.answerOn ? "chase-answer" : "wait-answer", record.answerOn) : at("ask-answer");
  }
  if (record.school !== "yes") {
    if (stopped === "no") return at("still-going");
    // Once the week is up the question stands until it's answered, without a date that looks missed.
    const week = checkInOn(record.startedOn, "week");
    return at("review-home", week && today < week ? week : null);
  }
  if (!contacts.school) return at("school");
  if (stopped === "no") return { id: "complain", step: "school", on: null };
  const review = reviewDate(record);
  if (!review) return at("ask-school");
  return { id: today >= review.on ? "review-school" : "wait-school", step: "school", on: review.on };
}

const PRESSING: readonly BullyingNextId[] = ["review-school", "chase-answer", "chase-further"];
const WAITING: readonly BullyingNextId[] = ["wait-school", "wait-answer", "wait-further", "still-going"];

export function nextBullying(record: BullyingRecord, today: string): BullyingNext {
  const { contacts } = record;
  const at = (id: BullyingNextId, step: BullyingStep): BullyingNext => ({ id, step, on: null });
  // Threats don't wait for a school, or for anything else on the page.
  if (record.crime === "yes" && !contacts.police) return at("police", "crime");
  if (record.crime === "yes" && record.covered === null) return at("police-again", "crime");
  // Nobody knows yet whether a child is in danger, so nothing ordinary comes before asking.
  if (record.crime === null) return record.talk.length < TALK.length ? { ...at("crime", "crime"), then: [at("listen", "listen")] } : at("crime", "crime");
  const follow = followUp(record, today);
  if (follow && PRESSING.includes(follow.id)) return follow;
  if (record.talk.length < TALK.length) return at("listen", "listen");
  if (record.keep.length < KEEP.length) return at("keep", "keep");
  if (record.app.length < APP.length) return at("app", "app");
  if (record.school === null && !over(record)) return at("school-who", "school");

  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const on = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  const check: BullyingNext | null = checkIn ? { id: "check-in", step: "after", on } : null;
  const checkDue = check !== null && (on === null || dueNow(on, today));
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
    case "crime": return record.crime === "no" || (record.crime === "yes" && record.contacts.police !== undefined && record.covered !== null);
    case "app": return record.app.length === APP.length;
    case "school": return over(record);
    case "after": return CHECK_INS.every((id) => record.checkIns.includes(id));
  }
}

export const bullyingAnswered = (record: BullyingRecord, step: BullyingStep) =>
  (step === "crime" && !record.contacts.police) || (step === "school" && record.stopped === "yes" && record.ended === null);
