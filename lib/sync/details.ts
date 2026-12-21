/**
 * Child details added to the household map after sharing was first described (wave 3, 21 Dec 2026): school rules
 * on AI and devices, spending rules and two homes. The sharing screens list them only once the "notice" wording
 * is approved, and an adult who started or joined sharing before then must see that line before this browser
 * sends any of them. Received values are never held back: only details this browser would add or change.
 *
 * Only fields that no released version could share are listed here, so holding them back never reads as a deletion
 * to the other adults (their copies never had them from this browser).
 */
import type { Person, StoredMap } from "../household/state";

export const NEW_CHILD_DETAILS = ["schoolAi", "schoolHome", "spend", "homes"] as const satisfies readonly (keyof Person)[];
/** Raised when the list of shared details grows again. */
export const DETAILS_VERSION = 1;

const pick = (person: Person) => JSON.stringify(NEW_CHILD_DETAILS.map((field) => person[field] ?? null));
const same = (a: Person, b: Person) => (a.k && b.k ? a.k === b.k : a.id === b.id && a.role === b.role);

/** True when `next` holds a new child detail that `shared` (the household's copy, or nothing) doesn't. */
export function addsNewDetails(next: StoredMap, shared: StoredMap | null): boolean {
  return next.people.some((person) => {
    if (NEW_CHILD_DETAILS.every((field) => person[field] === undefined)) return false;
    const before = shared?.people.find((other) => same(person, other));
    return !before || pick(before) !== pick(person);
  });
}
