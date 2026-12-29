import { readRecord, validDay } from "../../../contracts/primitives";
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
  if (!start) return null;
  return id === "today" ? start : addDays(start, id === "week" ? 7 : 30);
}

/** A day that has come. */
export const dueNow = (on: string | null, today: string) => on !== null && on <= today;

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
    if ([...digits].some((_, from) => [14, 15, 16, 19].some((length) => digits.length > length && startsLikeCard(digits.slice(from, from + length))))) return true;
    if (cardAndExpiry(digits)) return true;
    const parts = run.split(/\D+/);
    return parts.some((_, from) => parts.some((__, to) => to >= from && isCard(parts.slice(from, to + 1).join(""))));
  });
}
/** Fourteen digits for Diners Club, fifteen for American Express, sixteen for most others, and nineteen for the longest. Stricter than a number on its own, so few real references are refused. */
const startsLikeCard = (digits: string) => /^(3(0[0-5]|[689]\d)\d{11}|3[47]\d{13}|(4\d|5[1-5]|2[2-7]|35|6\d)\d{14}|(4\d|35|6\d)\d{17})$/.test(digits) && isCard(digits);
/** A card of any length run together with its expiry date, before it or after it, and then perhaps its security code. */
function cardAndExpiry(digits: string): boolean {
  const expiry = "(0[1-9]|1[0-2])(20)?[2-4]\\d", code = "(\\d{3,4})?";
  return [13, 14, 15, 16, 17, 18, 19].some((length) => [0, 4, 6].some((from) => {
    const before = digits.slice(0, from), after = digits.slice(from + length);
    return isCard(digits.slice(from, from + length))
      && (from ? new RegExp(`^${expiry}$`).test(before) && new RegExp(`^${code}$`).test(after) : new RegExp(`^${expiry}${code}$`).test(after));
  }));
}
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

/**
 * Earlier contacts, oldest first. None is ever dropped, because a complaint years later may need the first one (Astra
 * roll-31 Q03 J01-12). The limit only refuses a stored list that no adult could have made.
 */
export const MAX_EARLIER = 60;
export const validEarlier = (value: unknown, valid: (item: unknown) => boolean = validContact): boolean =>
  Array.isArray(value) && value.length <= MAX_EARLIER && value.every(valid);

/** Whether the last call to someone covers what is happening now. Null asks, "no" sets that call aside for a new one. */
export type Covered = "yes" | "no" | null;

/**
 * An earlier call may say nothing about something new, and only the adult knows. A call just recorded covers it. Any new
 * danger (`worse`) asks, even if there was already a reason to call, and "no" sets the last call aside, with its reference
 * and anything agreed in it (`with`), so the next one is a call of its own. Correcting the day or reference of a call
 * already here answers nothing, so the question stands.
 */
export function callChanged<Id extends string, R extends { contacts: Partial<Record<Id, Contact>> }>(record: R, merged: R, { contact: id, covered, earlier, worse, agreed }: {
  contact: Id; covered: keyof R; earlier: keyof R; worse: boolean; agreed?: Partial<R>;
}): R {
  const call = merged.contacts[id];
  if (!call) return { ...merged, [covered]: null };
  if (!record.contacts[id]) return { ...merged, [covered]: "yes" };
  if (merged[covered] === "no") {
    const contacts = { ...merged.contacts };
    delete contacts[id];
    const kept = agreed ? { ...call, ...Object.fromEntries(Object.keys(agreed).map((key) => [key, record[key as keyof R]])) } : call;
    return { ...merged, ...agreed, contacts, [covered]: null, [earlier]: [...merged[earlier] as Contact[], kept] };
  }
  return worse ? { ...merged, [covered]: null } : merged;
}

/** Where England and Wales differ, as they do for schools. */
export const FOUR_NATIONS = ["england", "wales", "scotland", "ni"] as const;
export const YES_NO = ["yes", "no"] as const;
