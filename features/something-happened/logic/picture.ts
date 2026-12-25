import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";
import { CHECK_INS, checkInOn, validContact, YES_NO, type CheckIn, type Contact, type Next } from "./shared";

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
  /** Threats, blackmail, sexual pressure or an adult involved. "yes" covers not sure. */
  pressure: (typeof YES_NO)[number] | null;
  contacts: Partial<Record<PictureContact, Contact>>;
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
  startedOn: null, talk: [], kind: null, pressure: null, contacts: {}, down: null, left: false, school: null, reviewOn: null,
  schoolDone: false, checkIns: [],
};

export function changedPicture(record: PictureRecord, next: Partial<PictureRecord>): PictureRecord {
  const merged = { ...record, ...next };
  const { school } = merged.contacts;
  if (school && merged.reviewOn && merged.reviewOn < school.on) merged.reviewOn = null;
  return merged;
}

export function parsePicture(value: unknown): PictureRecord | null {
  const record = readRecord<PictureRecord>(value, {
    startedOn: nullable(validDay), talk: uniqueTextList(oneOf(TALK), TALK.length), kind: nullable(oneOf(KINDS)), pressure: nullable(oneOf(YES_NO)),
    contacts: (contacts) => readRecord<PictureRecord["contacts"]>(contacts, {
      police: validContact, removal: validContact, school: validContact,
    }, CONTACTS) !== null,
    down: nullable(oneOf(YES_NO)), left: boolean, school: nullable(oneOf(SCHOOL)), reviewOn: nullable(validDay), schoolDone: boolean,
    checkIns: uniqueTextList(oneOf(CHECK_INS), CHECK_INS.length),
  });
  return record && changedPicture(emptyPicture, record);
}

export const PICTURE_STEPS = ["child", "what", "remove", "school", "after"] as const;
export type PictureStep = (typeof PICTURE_STEPS)[number];
export type PictureNextId =
  | "child" | "what" | "police" | "remove" | "check-removal" | "still-up" | "school-who" | "school" | "school-later" | "review-school" | "wait-removal"
  | "wait-school" | "check-in" | "finished";
export type PictureNext = Next<PictureNextId, PictureStep>;

/** Both are our own suggestions, and the page says so. Childline says most pictures come down within a working day. */
const REMOVAL_DAYS = 3;
const REVIEW_DAYS = 7;
export function removalDate(record: PictureRecord): string | null {
  const { removal } = record.contacts;
  return removal && record.down === null && !record.left ? addDays(removal.on, REMOVAL_DAYS) : null;
}
export function schoolDate(record: PictureRecord): { on: string; from: "school" | "us" } | null {
  const { school } = record.contacts;
  if (!school || record.school !== "yes" || record.schoolDone) return null;
  return record.reviewOn ? { on: record.reviewOn, from: "school" } : { on: addDays(school.on, REVIEW_DAYS), from: "us" };
}

export function nextPicture(record: PictureRecord, today: string): PictureNext {
  const { contacts, school } = record;
  const at = (id: PictureNextId, step: PictureStep, on: string | null = null): PictureNext => ({ id, step, on });
  if (record.pressure === "yes" && !contacts.police) return at("police", "what");
  if (record.talk.length < TALK.length) return at("child", "child");
  if (record.kind === null || record.pressure === null) return at("what", "what");
  if (!contacts.removal && !record.left) return at("remove", "remove");
  // The school comes before checking online: neither may hold up the other for long.
  if (school === null) return at("school-who", "school");
  if (school === "yes" && !contacts.school && !record.schoolDone) return at("school", "school");
  const removal = removalDate(record);
  const review = schoolDate(record);
  const late = review && today >= review.on ? at("review-school", "school", review.on) : undefined;
  const checkIn = CHECK_INS.find((id) => !record.checkIns.includes(id));
  const checkOn = checkIn ? checkInOn(record.startedOn, checkIn) : null;
  // A picture can stay up for weeks, so a school day or a check-in that is due is shown beside it.
  const then = late ?? (checkOn && checkOn <= today ? at("check-in", "after", checkOn) : undefined);
  if (removal && today >= removal) return { ...at("check-removal", "remove", removal), ...(then && { then }) };
  if (record.down === "no" && !record.left) return { ...at("still-up", "remove"), ...(then && { then }) };
  if (late) return late;

  const waits: PictureNext[] = [];
  if (checkIn) waits.push(at("check-in", "after", checkOn));
  // The words of each check-in ask again too. This keeps the question open after the last one.
  if (school === "later" && !record.schoolDone) {
    waits.push(at("school-later", "school", checkInOn(record.startedOn, record.checkIns.includes("week") ? "month" : "week")));
  }
  if (removal) waits.push(at("wait-removal", "remove", removal));
  if (review) waits.push(at("wait-school", "school", review.on));
  // The soonest first. A check-in without a date is due now.
  return waits.sort((a, b) => (a.on ?? "").localeCompare(b.on ?? ""))[0] ?? at("finished", "after");
}

export function pictureDone(record: PictureRecord, step: PictureStep): boolean {
  switch (step) {
    case "child": return record.talk.length === TALK.length;
    case "what": return record.kind !== null && (record.pressure === "no" || (record.pressure === "yes" && record.contacts.police !== undefined));
    case "remove": return record.left || (record.contacts.removal !== undefined && record.down === "yes");
    case "school": return record.school === "no" || record.schoolDone;
    case "after": return record.checkIns.length === CHECK_INS.length;
  }
}

export const pictureAnswered = (record: PictureRecord, step: PictureStep) =>
  (step === "what" && !record.contacts.police) || (step === "school" && record.school === "no");
