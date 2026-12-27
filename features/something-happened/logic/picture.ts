import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";
import { CHECK_INS, checkInOn, MAX_EARLIER, validContact, validEarlier, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

/**
 * A picture or video of a child has been shared. Never keeps the picture, a link to it, where it is, or who anyone is.
 */
export const TALK = ["listened", "told"] as const;
export const KINDS = ["sexual", "other"] as const;
export const SCHOOL = ["yes", "later", "no"] as const;
export const CONTACTS = ["police", "removal", "school"] as const;
export type PictureContact = (typeof CONTACTS)[number];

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
  /** Police calls made before a new threat was reported here, oldest first. Kept for their references. A new threat needs a call of its own. */
  earlierPolice: Contact[];
  down: (typeof YES_NO)[number] | null;
  /** The adult has done what they can online, or the child doesn't want it reported. */
  left: boolean;
  /** "later" means the child doesn't want the school to know yet. */
  school: (typeof SCHOOL)[number] | null;
  /** The day agreed with the school to look at it again. */
  reviewOn: string | null;
  schoolDone: boolean;
  checkIns: CheckIn[];
};

export const emptyPicture: PictureRecord = {
  startedOn: null, talk: [], kind: null, pressure: null, advice: null, contacts: {}, earlierPolice: [], down: null, left: false, school: null, reviewOn: null,
  schoolDone: false, checkIns: [],
};

/** Threats or abuse with any picture, or one of the reasons to ask for advice about a nude or sexual one. */
export const callsPolice = (record: PictureRecord) => record.pressure === "yes" || (record.kind === "sexual" && record.advice === "yes");
/** Every question in step 2 has an answer. Nothing about taking it down shows before then. */
export const assessed = (record: PictureRecord) =>
  record.pressure !== null && (record.kind === "other" || (record.kind === "sexual" && record.advice !== null));

export function changedPicture(record: PictureRecord, next: Partial<PictureRecord>): PictureRecord {
  const merged = { ...record, ...next };
  // An earlier call says nothing about a new threat. Taking the answer back puts the call back.
  if (merged.pressure === "yes" && record.pressure !== "yes" && record.contacts.police && merged.contacts.police) {
    const { police, ...contacts } = merged.contacts;
    Object.assign(merged, { contacts, earlierPolice: [...merged.earlierPolice, police].slice(-MAX_EARLIER) });
  } else if (merged.pressure !== "yes" && merged.earlierPolice.length && !merged.contacts.police) {
    Object.assign(merged, { contacts: { ...merged.contacts, police: merged.earlierPolice.at(-1) }, earlierPolice: merged.earlierPolice.slice(0, -1) });
  }
  const { school } = merged.contacts;
  if (school && merged.reviewOn && merged.reviewOn < school.on) merged.reviewOn = null;
  // A different answer about the school, or a new worry, opens the school part again.
  if (record.school && (merged.school !== record.school || (merged.pressure === "yes" && record.pressure !== "yes") || (callsPolice(merged) && !callsPolice(record)))) merged.schoolDone = false;
  return merged;
}

export function parsePicture(value: unknown): PictureRecord | null {
  const record = readRecord<PictureRecord>(value, {
    startedOn: nullable(validDay), talk: uniqueTextList(oneOf(TALK), TALK.length), kind: nullable(oneOf(KINDS)), pressure: nullable(oneOf(YES_NO)), advice: nullable(oneOf(YES_NO)),
    contacts: (contacts) => readRecord<PictureRecord["contacts"]>(contacts, {
      police: validContact, removal: validContact, school: validContact,
    }, CONTACTS) !== null,
    earlierPolice: (earlier) => validEarlier(earlier),
    down: nullable(oneOf(YES_NO)), left: boolean, school: nullable(oneOf(SCHOOL)), reviewOn: nullable(validDay), schoolDone: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && changedPicture(emptyPicture, record);
}

/** What the picture shows, threats and who is involved are never kept on the device. The page asks again each time. */
export const keepablePicture = (record: PictureRecord): PictureRecord => ({ ...record, kind: null, pressure: null, advice: null });

export const PICTURE_STEPS = ["child", "what", "remove", "school", "after"] as const;
export type PictureStep = (typeof PICTURE_STEPS)[number];
export type PictureNextId =
  | "child" | "what" | "police" | "remove" | "check-removal" | "still-up" | "school-who" | "school" | "school-later" | "review-school" | "wait-removal"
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
  if (record.talk.length < TALK.length) return at("child", "child");
  if (!assessed(record)) return at("what", "what");
  const removal = removalDate(record);
  const review = schoolDate(record);
  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const checkOn = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  // If a child may be unsafe the school is told, even when the child would rather it wasn't.
  const tell = !contacts.school && !record.schoolDone && (school === "yes" || (school === "later" && record.pressure === "yes"));
  // Everything due today, most pressing first. The first is what to do now, and the others are shown beside it.
  const due: PictureNext[] = [];
  if (!contacts.removal && !record.left) due.push(at("remove", "remove"));
  // The school comes before checking online: neither may hold up the other for long.
  if (school === null) due.push(at("school-who", "school"));
  if (tell) due.push(at("school", "school"));
  if (removal && today >= removal) due.push(at("check-removal", "remove", removal));
  if (record.down === "no" && !record.left) due.push(at("still-up", "remove"));
  if (review && today >= review.on) due.push(at("review-school", "school", review.on));
  const check = checkIn ? at("check-in", "after", checkOn) : null;
  // The words of each check-in ask again too. This keeps the question open after the last one.
  const ask = school === "later" && !record.schoolDone && !tell && !contacts.school
    ? at("school-later", "school", checkInOn(record.startedOn, record.checkIns.includes("week") ? "month" : "week")) : null;
  if (due.length) {
    for (const other of [check, ask]) if (other?.on && other.on <= today) due.push(other);
    return due.length > 1 ? { ...due[0], then: due.slice(1) } : due[0];
  }

  const waits = [check, ask].filter((step) => step !== null);
  if (removal) waits.push(at("wait-removal", "remove", removal));
  if (review) waits.push(at("wait-school", "school", review.on));
  // The soonest first. A check-in without a date is due now.
  return waits.sort((a, b) => (a.on ?? "").localeCompare(b.on ?? ""))[0] ?? at("finished", "after");
}

export function pictureDone(record: PictureRecord, step: PictureStep): boolean {
  switch (step) {
    case "child": return record.talk.length === TALK.length;
    case "what": return assessed(record) && (!callsPolice(record) || record.contacts.police !== undefined);
    case "remove": return record.left || (record.contacts.removal !== undefined && record.down === "yes");
    case "school": return record.school === "no" || record.schoolDone;
    case "after": return record.checkIns.length === CHECK_INS.length;
  }
}

export const pictureAnswered = (record: PictureRecord, step: PictureStep) =>
  (step === "what" && !record.contacts.police) || (step === "school" && record.school === "no");
