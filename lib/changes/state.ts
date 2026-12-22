/** The "family-updates" slice: which changes this adult has marked as read. Ids only, kept in the browser. */
import { oneOf, readRecord, uniqueTextList } from "../../contracts/primitives";

export const UPDATES_SLICE = "family-updates";
const MAX_READ = 100;
export type StoredUpdates = { version: 1; read: string[] };

export function readFamilyUpdates(value: unknown): StoredUpdates | null {
  return readRecord<StoredUpdates>(value, {
    version: oneOf([1]),
    read: uniqueTextList((id) => typeof id === "string" && /^CHG-\d{3}$/.test(id), MAX_READ),
  });
}

/** Ids no longer in the list are dropped, so the record can't grow. */
export function toggleRead(stored: StoredUpdates | null, id: string, current: readonly string[]): StoredUpdates {
  const read = stored?.read ?? [];
  const next = read.includes(id) ? read.filter((entry) => entry !== id) : [...read, id];
  return { version: 1, read: next.filter((entry) => entry === id || current.includes(entry)).slice(-MAX_READ) };
}
