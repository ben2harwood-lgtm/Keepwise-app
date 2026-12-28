import type { ReactElement, ReactNode } from "react";
import type { Slot } from "../browser";
import { longDay } from "../logic/days";
import type { CheckIn, Contact, Next, Person } from "../logic/shared";
import type { Part } from "./parts";

/** One line on the printed copy. A line with nothing to say is left out. */
export type Row = [label: string, value: string | null | undefined];
export type Words = { title: string; text: string };

/** Everything the page needs to walk an adult through one kind of problem. */
export type Plan<R, Step extends string, Id extends string> = Slot<R> & {
  empty: R;
  changed: (record: R, next: Partial<R>) => R;
  /** Set once, with the adult's first answer. */
  begin?: (today: string) => Partial<R>;
  /** Read before anything else, straight after the 999 line. It stays on show however far the adult has got. */
  first?: ReactElement;
  /** What each answer to who it happened to is called, for the paths that ask. */
  person?: { words: Record<Person, string> };
  /** The lines that send an adult with a more urgent problem to the emergency page. */
  notThis: ReactNode;
  /** Anything more to know before keeping this kind of record. */
  keepNote?: string;
  /** What on this page is never kept, said beside the answer that the rest is. */
  neverKept?: string;
  steps: readonly Step[];
  stepWords: Record<Step, { title: string; done: string }>;
  bodies: Record<Step, (part: Part<R>) => ReactElement>;
  /** Which step holds each contact form, so a half-typed one can be found again. */
  contactSteps: Record<string, Step>;
  done: (record: R, step: Step) => boolean;
  /** Done by answering questions alone, so it never says the adult marked it. */
  answered?: (record: R, step: Step) => boolean;
  /** Still asking for an answer that is never kept, so it can't be called finished or unfinished from what is left. */
  asking?: (record: R) => boolean;
  next: (record: R, today: string) => Next<Id | "finished", Step>;
  nextWords: Record<Id | "finished", Words>;
  /** What to press or read at once, shown in the top card. Its step repeats it once that is done. */
  actions?: Partial<Record<Id | "finished", ReactElement>>;
  rows: (record: R, today: string) => Row[];
  sourceNote: ReactNode;
  sources: readonly (readonly [label: string, url: string])[];
};

export const dated = (day: string | null | undefined) => day ? longDay(day) : null;

export function contactRows<C extends string>(
  ids: readonly C[], contacts: Partial<Record<C, Contact>>, words: Record<C, { saved: string }>, noReference: readonly C[] = [],
): Row[] {
  return ids.map((id) => {
    const contact: Contact | undefined = contacts[id];
    const reference = noReference.includes(id) ? "" : contact?.ref ? `. Reference: ${contact.ref}` : ". No reference yet";
    return [words[id].saved, contact && longDay(contact.on) + reference];
  });
}

export function checkInRow<T extends CheckIn>(ids: readonly T[], ticked: readonly CheckIn[], dateFor: (id: T) => string | null, today: string): Row {
  const days = ids.filter((id) => !ticked.includes(id)).map((id) => {
    const on = dateFor(id);
    return on && (on <= today ? "Now" : longDay(on));
  });
  return ["Check in on", days.filter((day, index) => day && days.indexOf(day) === index).join("; ")];
}

/** Contacts that a later one replaced, for the printed copy. */
export const earlierRow = (contacts: readonly Contact[]): string | null =>
  contacts.map(({ on, ref }) => longDay(on) + (ref && ` (reference: ${ref})`)).join("; ") || null;
