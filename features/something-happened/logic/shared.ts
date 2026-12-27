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

export const MAX_REF = 40;

/** A card number however its digits are spaced, on its own or beside something else, such as its expiry date. */
function looksLikeCard(value: string): boolean {
  return (value.match(/\d(?:[ ./-]*\d)+/g) ?? []).some((run) => {
    const parts = run.split(/\D+/);
    return parts.some((_, from) => parts.some((__, to) => to >= from && isCard(parts.slice(from, to + 1).join(""))));
  });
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

/** Earlier contacts, oldest first. More than anyone would make by hand, so a full list only drops one nobody needs. */
export const MAX_EARLIER = 12;
export const validEarlier = (value: unknown, valid: (item: unknown) => boolean = validContact): boolean =>
  Array.isArray(value) && value.length <= MAX_EARLIER && value.every(valid);

/** Where England and Wales differ, as they do for schools. */
export const FOUR_NATIONS = ["england", "wales", "scotland", "ni"] as const;
export const YES_NO = ["yes", "no"] as const;
