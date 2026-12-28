/** The "family-updates" slice: what this adult said about each change. Ids only, kept in the browser. */
import { oneOf, readRecord, uniqueTextList } from "../../contracts/primitives";

export const UPDATES_SLICE = "family-updates";
const MAX = 100;
/** Both take a change off the dashboard. */
export type Answer = "done" | "notForUs";
export type StoredUpdates = { version: 1 } & Record<Answer, string[]>;

export const answerTo = (stored: StoredUpdates | null, id: string): Answer | null =>
  stored?.done.includes(id) ? "done" : stored?.notForUs.includes(id) ? "notForUs" : null;

export function readFamilyUpdates(value: unknown): StoredUpdates | null {
  const ids = uniqueTextList((id) => typeof id === "string" && /^CHG-\d{3}$/.test(id), MAX);
  return readRecord<StoredUpdates>(value, { version: oneOf([1]), done: ids, notForUs: ids });
}

/** The same answer twice takes it back. Answers to notices that are hidden for now are kept, so one that comes back stays
 *  answered. Only the newest MAX are, so the record can't grow. */
export function toggleAnswer(stored: StoredUpdates | null, id: string, answer: Answer): StoredUpdates {
  const next = answerTo(stored, id) === answer ? null : answer;
  const list = (which: Answer) => [
    ...(stored?.[which] ?? []).filter((entry) => entry !== id), ...(next === which ? [id] : []),
  ].slice(-MAX);
  return { version: 1, done: list("done"), notForUs: list("notForUs") };
}
