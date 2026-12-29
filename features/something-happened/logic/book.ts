import { validDay } from "../../../contracts/primitives";
import type { Person } from "./shared";

/**
 * One problem can happen to more than one person, or to the same person twice, and two children are both "a child". So each
 * has a plan of their own, under a random id that says nothing about them, and nothing in one ever counts for another
 * (Astra roll-31 Q03 J01-2).
 */
export type Entry<R> = {
  id: string; record: R;
  /** Finished, as of the last answer. Kept because the answers that decide it may be ones that are never stored. */
  done: boolean;
};
/** The plans on the page, in the order they were started, and which one is on show. There is always at least one. */
export type Book<R> = { plans: readonly Entry<R>[]; current: string };
/** What the book needs to know about a path. */
export type Rules<R> = {
  empty: R;
  changed: (record: R, next: Partial<R>) => R;
  begin?: (today: string) => Partial<R>;
  asking?: (record: R) => boolean;
  next: (record: R, today: string) => { id: string };
};

/** More than any family needs, and few enough to store. */
export const MAX_PLANS = 8;
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
export const validId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{16}$/.test(id);

export const entry = <R>(record: R): Entry<R> => ({ id: newId(), record, done: false });
export function newBook<R>(record: R): Book<R> {
  const first = entry(record);
  return { plans: [first], current: first.id };
}
export const onShow = <R>(book: Book<R>): Entry<R> => book.plans.find((plan) => plan.id === book.current)!;

/** Nothing but who it is about has been answered. */
export const untouched = <R>(record: R, empty: R) => JSON.stringify({ ...record, who: null, startedOn: null }) === JSON.stringify({ ...empty, who: null, startedOn: null });

/** Whether a plan is finished, by its own answers. When some of those are never stored, what was kept with it says. */
const finished = <R>(rules: Rules<R>, { record, done }: Entry<R>) => rules.asking?.(record) ? done : rules.next(record, "").id === "finished";

/** One answer, in the plan on show. An answer that leaves the page still asking for more means the plan isn't finished. */
export function answered<R>(rules: Rules<R>, book: Book<R>, next: Partial<R>, today: string): Book<R> {
  return {
    ...book, plans: book.plans.map((plan) => {
      if (plan.id !== book.current) return plan;
      const now = rules.changed(plan.record, next);
      // A plan counts from its own first answer.
      const record = { ...now, ...(describe(now).startedOn ? undefined : rules.begin?.(today)) };
      return { ...plan, record, done: !rules.asking?.(record) && finished(rules, { ...plan, record }) };
    }),
  };
}

/** What was kept, with "finished" worked out again: opening it may have corrected an answer. The same list if nothing differs. */
export function rechecked<R>(rules: Rules<R>, plans: readonly Entry<R>[]): readonly Entry<R>[] {
  const now = plans.map((plan) => finished(rules, plan) === plan.done ? plan : { ...plan, done: !plan.done });
  return now.some((plan, index) => plan !== plans[index]) ? now : plans;
}

/** The plan being left stays, unless nobody has put anything in it. `typed` says whether it holds something half-typed. */
const leaving = <R>(rules: Rules<R>, book: Book<R>, typed: boolean) =>
  typed || !untouched(onShow(book).record, rules.empty) ? book.plans : book.plans.filter(({ id }) => id !== book.current);

/** Another plan, on show. */
export function another<R>(rules: Rules<R>, book: Book<R>, record: R, typed = false): Book<R> {
  const next = entry(record);
  return { plans: [...leaving(rules, book, typed), next], current: next.id };
}
export const turnTo = <R>(rules: Rules<R>, book: Book<R>, id: string, typed = false): Book<R> =>
  id !== book.current && book.plans.some((plan) => plan.id === id) ? { plans: leaving(rules, book, typed), current: id } : book;

/** The answers that are never kept go from every plan. Whether each was finished stays. */
export const redacted = <R>(book: Book<R>, keepable: (record: R) => R): Book<R> =>
  ({ ...book, plans: book.plans.map((plan) => ({ ...plan, record: keepable(plan.record) })) });

/** Which plan to show first: one that still has something to do. */
export const opened = <R>(plans: readonly Entry<R>[], wanted?: string): Book<R> =>
  ({ plans, current: (plans.find(({ id }) => id === wanted) ?? plans.find(({ done }) => !done) ?? plans[0]).id });

/** Checks every plan and keeps the checked copy, never the one that was stored (Astra roll-31 Q03 J01-11). One bad plan refuses them all. */
export function parsePlans<R>(value: unknown, parse: (value: unknown) => R | null): Entry<R>[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_PLANS) return null;
  const plans: Entry<R>[] = [];
  for (const item of value as unknown[]) {
    if (typeof item !== "object" || item === null || Object.keys(item).sort().join() !== "done,id,record") return null;
    const { id, done, record } = item as Record<string, unknown>;
    const checked = parse(record);
    if (!validId(id) || typeof done !== "boolean" || !checked || plans.some((plan) => plan.id === id)) return null;
    plans.push({ id, done, record: checked });
  }
  return plans;
}

/** Tells two plans apart without a name: its place in the list, who it is about if that was asked, and the day it was started. */
export function describe<R>(record: R): { who: Person | null; startedOn: string | null } {
  const { who = null, startedOn = null } = record as { who?: Person | null; startedOn?: string | null };
  return { who, startedOn: validDay(startedOn) ? startedOn : null };
}
