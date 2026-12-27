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
type Owner = ReturnType<typeof checkMember> | null;
/** The signed-in adult, or null when the account can't be checked (then nothing is remembered or handed out). */
function ownerNow(): Owner {
  // Server rendering and tests outside a browser: no browser account to change.
  if (typeof window === "undefined") return undefined;
  try { return checkMember(); } catch { return null; }
}
const mine = (owner: Owner) => owner !== null && ownerNow() === owner;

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

/** The step a Today link opens (Astra B05 J05-4), taken once by the household page, for the same adult only. */
let aimedStep: { key: string; owner: Owner } | null = null;
export const aimAtStep = (key: string) => { const owner = ownerNow(); aimedStep = owner === null ? null : { key, owner }; };
export const takeStepTarget = () => { const aimed = aimedStep; aimedStep = null; return aimed && mine(aimed.owner) ? aimed.key : null; };

/** The person a household map link preselects in Programmes, in place of "#person=" in the address (Astra R40 J01-6). */
let aimedPerson: { person: PersonId; owner: Owner } | null = null;
export const aimAtPerson = (person: PersonId) => { const owner = ownerNow(); aimedPerson = owner === null ? null : { person, owner }; };
export const takePersonTarget = () => { const aimed = aimedPerson; aimedPerson = null; return aimed && mine(aimed.owner) ? aimed.person : null; };

/** A plain left click that opens the link in this tab: only then is a step or person handed over (R40 J01-7). */
export const sameTabClick = (event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented?: boolean }) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented;

/** Clear and restore: no selection made for the earlier choices survives them (Astra B05 J05-21, R40 J01-7). */
export function forgetSelections() {
  remembered = null; aimedStep = null; aimedPerson = null;
}
