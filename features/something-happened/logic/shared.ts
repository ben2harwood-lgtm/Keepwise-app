import { readRecord, validDay } from "../../../contracts/primitives";
import { SWITCHES } from "../switches";
import { addDays } from "./days";

/** What every path shares: a dated contact with an optional reference, a few fixed choices, and check-ins. */
export type Contact = { on: string; ref: string };
/** "shared" also covers more than one person, and not being sure. */
export const PEOPLE = ["me", "adult", "child", "shared"] as const;
export type Person = (typeof PEOPLE)[number];
export const NATIONS = ["england-wales", "scotland", "ni"] as const;
export const CHECK_INS = ["today", "week", "month"] as const;
export type CheckIn = (typeof CHECK_INS)[number];

/** One thing to do now. `then` holds everything else that is due today, so nothing due is hidden behind the first. */
export type Next<Id extends string, Step extends string> = { id: Id; step: Step; on: string | null; then?: Next<Id, Step>[] };

export function checkInOn(start: string | null | undefined, id: CheckIn): string | null {
  if (!start || !SWITCHES.dates) return null;
  return id === "today" ? start : addDays(start, id === "week" ? 7 : 30);
}

/** The check-ins to tick. With no dates worked out, the later ones are only words to read, so nothing waits for them. */
export const toTick = <T extends CheckIn>(ids: readonly T[]): readonly T[] => SWITCHES.dates ? ids : ids.filter((id) => id === "today");
/** Whether a check-in is for now. Without dates, only today's is ever asked for. */
export const dueNow = (on: string | null, today: string) => on === null ? !SWITCHES.dates : on <= today;

export const MAX_REF = 40;

/**
 * A card number however its digits are spaced, on its own, beside something else such as its expiry date, or run
 * together with it. No card has more than 19 digits, so a longer unbroken run is refused outright.
 */
function looksLikeCard(value: string): boolean {
  if (/\d{20}/.test(value)) return true;
  return (value.match(/\d(?:[ ./-]*\d)+/g) ?? []).some((run) => {
    // A card may sit anywhere among more digits than it has.
    const digits = run.replace(/\D/g, "");
    if ([...digits].some((_, from) => [15, 16].some((length) => digits.length > length && startsLikeCard(digits.slice(from, from + length))))) return true;
    const parts = run.split(/\D+/);
    return parts.some((_, from) => parts.some((__, to) => to >= from && isCard(parts.slice(from, to + 1).join(""))));
  });
}
/** Fifteen digits for American Express, sixteen for the others. Stricter than a number on its own, so few real references are refused. */
const startsLikeCard = (digits: string) => /^(3[47]\d{13}|(4\d|5[1-5]|2[2-7]|6\d)\d{14})$/.test(digits) && isCard(digits);
function isCard(digits: string): boolean {
  if (!/^[2-6]\d{12,18}$/.test(digits)) return false;
  const sum = [...digits].reverse().reduce((total, digit, index) => {
    const doubled = Number(digit) * (index % 2 ? 2 : 1);
    return total + (doubled > 9 ? doubled - 9 : doubled);
  }, 0);
  return sum % 10 === 0;
}

export type RefProblem = "characters" | "card";
export function refProblem(value: string): RefProblem | null {
  const ref = value.trim();
  if (ref.length > MAX_REF || !/^[A-Za-z0-9 ./-]*$/.test(ref)) return "characters";
  return looksLikeCard(ref) ? "card" : null;
}

/** Null if the date is missing, in the future or before `min`, or the reference can't be kept. */
export function makeContact(on: string, ref: string, today: string, min = ""): Contact | null {
  return validDay(on) && on <= today && on >= min && refProblem(ref) === null ? { on, ref: ref.trim() } : null;
}

export function toggled<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((entry) => entry !== item) : [...list, item];
}

export function validContact(value: unknown): boolean {
  const contact = readRecord<Contact>(value, {
    on: validDay, ref: (ref) => typeof ref === "string" && ref === ref.trim() && refProblem(ref) === null,
  });
  return contact !== null;
}

/** Earlier contacts, oldest first. Only a kept list has a limit: a page that keeps nothing never drops one. */
export const MAX_EARLIER = 12;
export const addEarlier = <T extends Contact>(list: readonly T[], contact: T): T[] =>
  [...list, contact].slice(SWITCHES.keep ? -MAX_EARLIER : 0);
export const validEarlier = (value: unknown, valid: (item: unknown) => boolean = validContact): boolean =>
  Array.isArray(value) && value.length <= MAX_EARLIER && value.every(valid);

/** Whether the last police call covers what is happening now. Null asks, "no" sets that call aside for a new one. */
export type Covered = "yes" | "no" | null;
type Policed = { contacts: { police?: Contact }; covered: Covered; earlierPolice: Contact[] };

/**
 * An earlier call may say nothing about something new, and only the adult knows. A call just recorded covers it. Any new
 * danger (`worse`) asks, even if there was already a reason to call, and "no" sets the last call aside, with its reference, so the next one is a call of its own.
 * Correcting the day or reference of a call already here answers nothing, so the question stands.
 */
export function policeChanged<R extends Policed>(record: R, merged: R, worse: (record: R, merged: R) => boolean): R {
  const { police, ...contacts } = merged.contacts;
  const next = { ...merged };
  if (!police) next.covered = null;
  else if (!record.contacts.police) next.covered = "yes";
  else if (next.covered === "no") Object.assign(next, { contacts, covered: null, earlierPolice: addEarlier(next.earlierPolice, police) });
  else if (worse(record, next)) next.covered = null;
  return next;
}

/** A plan that belongs to one person. `before` holds the plans of anyone else chosen first, one each, with none of their own. */
type Personal = { who: Person | null; contacts: Partial<Record<string, Contact>>; before: Personal[] };

/** Nothing but who it is about has been answered. */
export const untouched = <R extends Personal>(record: R, empty: R) =>
  JSON.stringify({ ...record, who: null, startedOn: null, before: [] }) === JSON.stringify(empty);

/**
 * One person's calls, checks and dates never count for another. Choosing a different person sets the whole plan aside and
 * starts theirs, or goes back to it. Null if the person is the same.
 */
export function forPerson<R extends Personal>(record: R, who: Person | null, empty: R): R | null {
  if (!record.who || !who || who === record.who) return null;
  if (!SWITCHES.people) return { ...empty, who };
  const before = (record.before as R[]).filter((plan) => plan.who !== who);
  const theirs = (record.before as R[]).find((plan) => plan.who === who) ?? { ...empty, who };
  return { ...theirs, before: untouched(record, empty) ? before : [...before, { ...record, before: [] }] };
}

/** Names the plan on show, so nothing half-typed for one person is left in another's forms. Empty until there is more than one. */
export const planOf = ({ who, before }: Pick<Personal, "who" | "before">) => before.length ? [who, ...before.map((plan) => plan.who)].join() : "";

/** The plans set aside for anyone else. Problems that aren't about one person have none. */
export const plansBefore = <R>(record: R): readonly R[] => (record as { before?: readonly R[] }).before ?? [];

/** The wrong person was chosen first: the plan just set aside is this one's after all. Only while this one is untouched, so nothing in it is lost. */
export function bringBack<R extends Personal>(record: R, empty: R): R | null {
  const last = (record.before as R[]).at(-1);
  return last && untouched(record, empty) ? { ...last, who: record.who, before: record.before.slice(0, -1) } : null;
}

export const validBefore = (value: unknown, parse: (item: unknown) => Personal | null): boolean =>
  Array.isArray(value) && value.length < PEOPLE.length && value.every((item) => { const plan = parse(item); return plan !== null && plan.who !== null && plan.before.length === 0; });

/** Where England and Wales differ, as they do for schools. */
export const FOUR_NATIONS = ["england", "wales", "scotland", "ni"] as const;
export const YES_NO = ["yes", "no"] as const;
