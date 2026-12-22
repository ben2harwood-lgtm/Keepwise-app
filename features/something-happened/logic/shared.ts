import { readRecord, validDay } from "../../../contracts/primitives";
import { addDays } from "./days";

/** What every path shares: a dated contact with an optional reference, a few fixed choices, and check-ins. */
export type Contact = { on: string; ref: string };
export const PEOPLE = ["me", "adult", "child"] as const;
export type Person = (typeof PEOPLE)[number];
export const NATIONS = ["england-wales", "scotland", "ni"] as const;
export const CHECK_INS = ["today", "week", "month"] as const;
export type CheckIn = (typeof CHECK_INS)[number];

/** One thing to do now. `then` is a passed or closing deadline that something safer comes before. */
export type Next<Id extends string, Step extends string> = { id: Id; step: Step; on: string | null; then?: Next<Id, Step> };

export function checkInOn(start: string | null | undefined, id: CheckIn): string | null {
  if (!start) return null;
  return id === "today" ? start : addDays(start, id === "week" ? 7 : 30);
}

export const MAX_REF = 40;

function looksLikeCard(value: string): boolean {
  const digits = value.replace(/[ -]/g, "");
  if (!/^[2-6]\d{14,15}$/.test(digits)) return false;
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

/** Null if the date is missing or in the future, or the reference can't be kept. */
export function makeContact(on: string, ref: string, today: string): Contact | null {
  return validDay(on) && on <= today && refProblem(ref) === null ? { on, ref: ref.trim() } : null;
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

/** Where England and Wales differ, as they do for schools. */
export const FOUR_NATIONS = ["england", "wales", "scotland", "ni"] as const;
export const YES_NO = ["yes", "no"] as const;
