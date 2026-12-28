import { checkMember } from "./browser-privacy";
import type { FirstConcern, PersonId } from "./state";

/**
 * Temporary household selections, for this tab's memory only: set-up's concern, the step a Today link opens and the
 * person a programme link preselects. Cleared on reload; never written to storage, sent or put in an address. Their own
 * module, so the household page's clear and restore can forget them without importing the plan (Astra B05 J05-21).
 *
 * Each belongs to the adult signed in when it was set, and the concern also to that household map (Astra R40 J01-7): a
 * change of adult, or a replacement map, never inherits one. Clear and restore forget them all (forgetSelections).
 */
/**
 * The signed-in adult's stable account id (the browser's owner), never the account object: a new page check gives the
 * same adult a fresh object, so comparing objects lost the selection on navigation (Astra Q17 J01-7). Undefined with no
 * browser account (server rendering, pages without one); null when the account can't be checked.
 */
type Owner = string | undefined | null;
function ownerNow(): Owner {
  // Server rendering and tests outside a browser: no browser account to change.
  if (typeof window === "undefined") return undefined;
  try { return checkMember()?.owner; } catch { return null; }
}
const mine = (owner: Owner) => owner !== null && ownerNow() === owner;
/** The same household: no map given on either side (tests, pages without one) counts as a match. */
const sameMap = (aimed: string | null, map?: MapLike) => !map || aimed === null || aimed === mapIdentity(map);

/** The parts of a map that say which household it is: when it was made and who is on it. */
type MapLike = { madeOn: string; people: readonly { id: PersonId; role: string; ageBand?: string }[] };
export const mapIdentity = (map: MapLike) => `${map.madeOn}|${map.people.map((p) => `${p.id}:${p.role}:${p.ageBand ?? ""}`).join(",")}`;

let remembered: { concern: FirstConcern; person: PersonId; owner: Owner; map: string | null } | null = null;
/** `map` is the household the concern was chosen for; left out (tests), it matches any map of the same adult. */
export function rememberConcern(concern: FirstConcern | null, person?: PersonId, map?: MapLike) {
  const owner = ownerNow();
  remembered = concern && person && owner !== null ? { concern, person, owner, map: map ? mapIdentity(map) : null } : null;
}
/** The concern for this adult and, given one, this map; null otherwise. */
export function setupConcern(map?: MapLike): { concern: FirstConcern; person: PersonId } | null {
  if (!remembered || !mine(remembered.owner)) return null;
  if (map && remembered.map !== null && remembered.map !== mapIdentity(map)) return null;
  return { concern: remembered.concern, person: remembered.person };
}

/**
 * The step a Today link opens (Astra B05 J05-4), taken once by the household page, for the same adult and, given one,
 * the same household map (Astra Q17 J01-7): a map replaced since, here or in another tab, never inherits it.
 */
let aimedStep: { key: string; owner: Owner; map: string | null } | null = null;
export const aimAtStep = (key: string, map?: MapLike) => {
  const owner = ownerNow();
  aimedStep = owner === null ? null : { key, owner, map: map ? mapIdentity(map) : null };
};
export const takeStepTarget = (map?: MapLike) => {
  const aimed = aimedStep; aimedStep = null;
  return aimed && mine(aimed.owner) && sameMap(aimed.map, map) ? aimed.key : null;
};

/**
 * The person a household map link preselects in Programmes, in place of "#person=" in the address (Astra R40 J01-6),
 * for the same adult and household map. "unknown" when this adult aimed at someone who can't be verified on the map
 * now (it was replaced): Programmes then asks for an explicit choice rather than picking someone (Astra Q17 J01-7).
 * Another adult's aim is simply gone: null, as if no link was followed.
 */
let aimedPerson: { person: PersonId; owner: Owner; map: string | null } | null = null;
export const aimAtPerson = (person: PersonId, map?: MapLike) => {
  const owner = ownerNow();
  aimedPerson = owner === null ? null : { person, owner, map: map ? mapIdentity(map) : null };
};
export const takePersonTarget = (map?: MapLike): PersonId | "unknown" | null => {
  const aimed = aimedPerson; aimedPerson = null;
  if (!aimed || !mine(aimed.owner)) return null;
  return sameMap(aimed.map, map) ? aimed.person : "unknown";
};

/** A plain left click that opens the link in this tab: only then is a step or person handed over (R40 J01-7). */
export const sameTabClick = (event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented?: boolean }) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented;

/** Clear and restore: no selection made for the earlier choices survives them (Astra B05 J05-21, R40 J01-7). */
export function forgetSelections() {
  remembered = null; aimedStep = null; aimedPerson = null;
}
