import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";
import { callChanged, CHECK_INS, checkInOn, dueNow, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Covered, type Next } from "./shared";

/**
 * A picture or video of a child has been shared. Never keeps the picture, a link to it, where it is, or who anyone is.
 */
export const TALK = ["listened", "told"] as const;
export const KINDS = ["sexual", "other"] as const;
export const SCHOOL = ["yes", "later", "no"] as const;
export const CONTACTS = ["police", "removal", "school"] as const;
export type PictureContact = (typeof CONTACTS)[number];

export type SchoolContact = Contact & { reviewOn: string | null };

export type PictureRecord = {
  startedOn: string | null;
  talk: (typeof TALK)[number][];
  /** "sexual" covers nude, fake and not sure, because its route is the safer one to take by mistake. */
  kind: (typeof KINDS)[number] | null;
  /** Threats, pressure, suspected abuse or an adult involved. "yes" covers not sure. */
  pressure: (typeof YES_NO)[number] | null;
  /** A nude or sexual picture only: a child under 13, passed on, or already on the adult's device. A reason to ask the police. */
  advice: (typeof YES_NO)[number] | null;
  contacts: Partial<Record<PictureContact, Contact>>;
  /** Whether the last police call covers what is happening now. Null asks. */
  covered: Covered;
  /** Police calls made before something new happened, oldest first. Kept for their references. */
  earlierPolice: Contact[];
  down: (typeof YES_NO)[number] | null;
  /** The adult has done what they can online, or the child doesn't want it reported. */
  left: boolean;
  /** "later" means the child doesn't want the school to know yet. */
  school: (typeof SCHOOL)[number] | null;
  /** Times the school was told before something new happened, oldest first, each with the day agreed then. */
  earlierSchool: SchoolContact[];
  /** Whether the school has been told about what is happening now. Null asks, once there is a reason to call the police. */
  schoolKnows: (typeof YES_NO)[number] | null;
  /** The day agreed with the school to look at it again. */
  reviewOn: string | null;
  schoolDone: boolean;
  checkIns: CheckIn[];
};

export const emptyPicture: PictureRecord = {
  startedOn: null, talk: [], kind: null, pressure: null, advice: null, contacts: {}, covered: null, earlierPolice: [], down: null, left: false, school: null, earlierSchool: [], schoolKnows: null, reviewOn: null,
  schoolDone: false, checkIns: [],
};

/** Threats or abuse with any picture, or one of the reasons to ask for advice about a nude or sexual one. */
export const callsPolice = (record: PictureRecord) => record.pressure === "yes" || (record.kind === "sexual" && record.advice === "yes");
/** Every question in step 2 has an answer. Nothing about taking it down shows before then. */
export const assessed = (record: PictureRecord) =>
  record.pressure !== null && (record.kind === "other" || (record.kind === "sexual" && record.advice !== null));
/** The page still needs the answers that are never stored. */
export const pictureAsks = (record: PictureRecord) => !assessed(record) && !callsPolice(record);

function settle(record: PictureRecord): PictureRecord {
  const { school } = record.contacts;
  return {
    ...record, schoolKnows: school ? record.schoolKnows : null,
    reviewOn: school && record.reviewOn && record.reviewOn < school.on ? null : record.reviewOn,
  };
}

/** Something new that an earlier call to the police, or to the school, may say nothing about. "We don't know" in between hides nothing. */
const worse = (record: PictureRecord, merged: PictureRecord) =>
  (merged.pressure === "yes" && record.pressure !== "yes") || (merged.advice === "yes" && record.advice !== "yes")
  || (merged.kind === "sexual" && record.kind === "other") || (callsPolice(merged) && !callsPolice(record)) || (merged.down === "no" && record.down !== "no")
  || (record.left && !merged.left);

export function changedPicture(record: PictureRecord, next: Partial<PictureRecord>): PictureRecord {
  const now = { ...record, ...next };
  const worry = worse(record, now);
  const called = callChanged(record, now, { contact: "police", covered: "covered", earlier: "earlierPolice", worse: worry });
  // Told about something else, the school is told again. The day agreed then is set aside with that talk.
  const merged = callChanged(record, called, { contact: "school", covered: "schoolKnows", earlier: "earlierSchool", worse: worry, agreed: { reviewOn: null } });
  if (record.contacts.school && !merged.contacts.school) merged.schoolDone = false;
  // It isn't down after all: asking for it to be taken down, the school and how the child is all start again.
  if (record.down === "yes" && merged.down !== "yes") Object.assign(merged, { left: false, schoolDone: false, checkIns: merged.checkIns.filter((id) => id !== "today") });
  // A different answer about the school, or a new worry, opens the school part again.
  if (record.school && (merged.school !== record.school || worry)) merged.schoolDone = false;
  return settle(merged);
}

const validSchool = (value: unknown) => {
  if (typeof value !== "object" || value === null) return false;
  const { reviewOn, ...contact } = value as SchoolContact;
  return validContact(contact) && (reviewOn === null || validDay(reviewOn));
};

/** Undoes a wrong answer: the school's last talk covers this after all, and the day agreed in it still stands. */
export function sameSchool(record: PictureRecord): Partial<PictureRecord> {
  const last = record.earlierSchool.at(-1);
  if (!last || record.contacts.school) return {};
  const { reviewOn, ...school } = last;
  return { contacts: { ...record.contacts, school }, reviewOn, earlierSchool: record.earlierSchool.slice(0, -1) };
}

export function parsePicture(value: unknown): PictureRecord | null {
  const record = readRecord<PictureRecord>(value, {
    startedOn: nullable(validDay), talk: uniqueTextList(oneOf(TALK), TALK.length), kind: nullable(oneOf(KINDS)), pressure: nullable(oneOf(YES_NO)), advice: nullable(oneOf(YES_NO)),
    contacts: (contacts) => readRecord<PictureRecord["contacts"]>(contacts, {
      police: validContact, removal: validContact, school: validContact,
    }, CONTACTS) !== null,
    covered: nullable(oneOf(YES_NO)), schoolKnows: nullable(oneOf(YES_NO)), earlierPolice: (earlier) => validEarlier(earlier), earlierSchool: (earlier) => validEarlier(earlier, validSchool),
    down: nullable(oneOf(YES_NO)), left: boolean, school: nullable(oneOf(SCHOOL)), reviewOn: nullable(validDay), schoolDone: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && settle(record);
}

/** What the picture shows, threats and who is involved are never kept on the device. The page asks again each time. */
export const keepablePicture = (record: PictureRecord): PictureRecord => ({ ...record, kind: null, pressure: null, advice: null });

export const PICTURE_STEPS = ["child", "what", "remove", "school", "after"] as const;
export type PictureStep = (typeof PICTURE_STEPS)[number];
export type PictureNextId =
  | "child" | "what" | "police" | "police-again" | "school-knows" | "remove" | "check-removal" | "still-up" | "school-who" | "school" | "school-later" | "review-school" | "wait-removal"
  | "wait-school" | "check-in" | "finished";
export type PictureNext = Next<PictureNextId, PictureStep>;

/** Both are our own suggestions, and the page says so. */
const REMOVAL_DAYS = 3;
const REVIEW_DAYS = 7;
export function removalDate(record: PictureRecord): string | null {
  const { removal } = record.contacts;
  return removal && assessed(record) && record.down === null && !record.left ? addDays(removal.on, REMOVAL_DAYS) : null;
}
export function schoolDate(record: PictureRecord): { on: string; from: "school" | "us" } | null {
  const { school } = record.contacts;
  if (!school || !record.school || record.school === "no" || record.schoolDone) return null;
  return record.reviewOn ? { on: record.reviewOn, from: "school" } : { on: addDays(school.on, REVIEW_DAYS), from: "us" };
}

export function nextPicture(record: PictureRecord, today: string): PictureNext {
  const { contacts, school } = record;
  const at = (id: PictureNextId, step: PictureStep, on: string | null = null): PictureNext => ({ id, step, on });
  if (callsPolice(record) && !contacts.police) return at("police", "what");
  if (callsPolice(record) && record.covered === null) return at("police-again", "what");
  // Nobody knows yet whether the child is in danger, so nothing ordinary comes before asking.
  const talked = record.talk.length === TALK.length;
  if (!assessed(record)) return talked ? at("what", "what") : { ...at("what", "what"), then: [at("child", "child")] };
  if (!talked) return at("child", "child");
  const removal = removalDate(record);
  const review = schoolDate(record);
  const checks = CHECK_INS.filter((id) => !record.checkIns.includes(id)).map((id) => at("check-in", "after", checkInOn(record.startedOn, id)));
  const overdue = checks.filter(({ on }) => dueNow(on, today));
  // If a child may be unsafe the school is told, even when the child would rather it wasn't.
  const tell = !contacts.school && !record.schoolDone && (school === "yes" || (school === "later" && record.pressure === "yes"));
  // Everything due today, most pressing first. The first is what to do now, and the others are shown beside it.
  const due: PictureNext[] = [];
  if (!contacts.removal && !record.left) due.push(at("remove", "remove"));
  // The school comes before checking online: neither may hold up the other for long.
  if (school === null) due.push(at("school-who", "school"));
  if (tell) due.push(at("school", "school"));
  if (contacts.school && record.school !== "no" && callsPolice(record) && record.schoolKnows === null) due.push(at("school-knows", "school"));
  if (removal && today >= removal) due.push(at("check-removal", "remove", removal));
  if (record.down === "no" && !record.left) due.push(at("still-up", "remove"));
  if (review && today >= review.on) due.push(at("review-school", "school", review.on));
  // The words of each check-in ask again too. This keeps the question open after the last one.
  const ask = school === "later" && !record.schoolDone && !tell && !contacts.school
    ? at("school-later", "school", checkInOn(record.startedOn, record.checkIns.includes("week") ? "month" : "week")) : null;
  // Every check-in whose day has come is shown, whether or not anything else is due.
  due.push(...overdue);
  if (due.length) {
    if (ask?.on && ask.on <= today) due.push(ask);
    return due.length > 1 ? { ...due[0], then: due.slice(1) } : due[0];
  }

  const waits = [...checks.slice(0, 1), ...(ask ? [ask] : [])];
  if (removal) waits.push(at("wait-removal", "remove", removal));
  if (review) waits.push(at("wait-school", "school", review.on));
  // The soonest first. A check-in without a date is due now.
  return waits.sort((a, b) => (a.on ?? "").localeCompare(b.on ?? ""))[0] ?? at("finished", "after");
}

export function pictureDone(record: PictureRecord, step: PictureStep): boolean {
  switch (step) {
    case "child": return record.talk.length === TALK.length;
    case "what": return assessed(record) && (!callsPolice(record) || (record.contacts.police !== undefined && record.covered !== null));
    case "remove": return record.left || (record.contacts.removal !== undefined && record.down === "yes");
    case "school": return record.school === "no" || record.schoolDone;
    case "after": return CHECK_INS.every((id) => record.checkIns.includes(id));
  }
}

export const pictureAnswered = (record: PictureRecord, step: PictureStep) =>
  (step === "what" && !record.contacts.police) || (step === "school" && record.school === "no");
