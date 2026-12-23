/**
 * Child details on the household map that the sharing screens list only once the "sharing-details" wording is approved:
 * age-band confirmation dates, phone charging places and phone replacement dates, school rules on AI and devices,
 * spending rules and two homes. Sharing itself can't open before that wording is approved (lib/sync/switch.ts), and
 * a browser whose adult agreed to an older list sends none of them it would add or change until the adult has seen
 * the current line and agreed. Holding back stops the whole sync (it never strips a field, so it can't read as a
 * deletion to the other adults): until the adult agrees, this browser also takes in no other adult's changes.
 * Details only received from the household's copy never cause a hold.
 */
import type { Person, StoredMap } from "../household/state";

export const NEW_CHILD_DETAILS = ["bandOn", "charge", "swapped", "schoolAi", "schoolHome", "spend", "homes"] as const satisfies readonly (keyof Person)[];
/**
 * Raised whenever the list above or its wording on the sharing screens changes, so every adult is asked again.
 * tests/sync/details-version.test.ts pins each version to that wording (CLM-7825, the line every adult reads before
 * agreeing, and CLM-7829, the prompt) and this list: it fails if either changes without a new version.
 */
export const DETAILS_VERSION = 1;

const same = (a: Person, b: Person) => (a.k && b.k ? a.k === b.k : a.id === b.id && a.role === b.role);
const value = (person: Person | undefined, field: (typeof NEW_CHILD_DETAILS)[number]) => JSON.stringify(person?.[field] ?? null);

/** True when `next` adds or changes a child detail that `shared` (the household's copy, or nothing) doesn't hold. Removing one isn't. */
export function addsNewDetails(next: StoredMap, shared: StoredMap | null): boolean {
  // Only children: an adult's phone replacement date isn't on the "For each child" line, and is sent as before.
  return next.people.some((person) => {
    if (person.role !== "child") return false;
    const before = shared?.people.find((other) => same(person, other));
    return NEW_CHILD_DETAILS.some((field) => person[field] !== undefined && value(person, field) !== value(before, field));
  });
}
