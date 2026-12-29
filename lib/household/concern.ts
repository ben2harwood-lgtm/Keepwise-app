import { checkMember } from "./browser-privacy";
import { MEMBER_SLICES_KEY } from "../member/state";
import type { FirstConcern, PersonId } from "./state";

/**
 * Temporary household selections, for this tab's memory only: set-up's concern, the step a Today link opens and the
 * person a programme link preselects. Cleared on reload; never written to storage, sent or put in an address. Their own
 * module, so the household page's clear and restore can forget them without importing the plan (Astra B05 J05-21).
 *
 * Each belongs to the adult signed in when it was set, and to that household map (Astra R40 J01-7, roll-44 Q06 J01-5): a
 * change of adult, or a replacement map, even one that looks the same, never inherits one. Clear and restore forget them
 * all (forgetSelections); another tab's save of the map starts a new generation (selectionKey).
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

/** The parts of a map that say which household it is: when it was made and who is on it, with each person's own tag. */
type MapLike = { madeOn: string; people: readonly { id: PersonId; role: string; ageBand?: string; k?: string }[] };
/**
 * What a map's content says about which household it is. Not enough on its own: two maps made on the same day with the
 * same people, roles and age bands give the same value, though they may be different children (Astra roll-44 Q06 J01-5).
 * Each person's random tag is part of it: a child removed and another added in this tab can be given the same id, age
 * band and role, but never the same tag, so a selection made for the first never matches the second (Astra roll-80 Q10
 * J01-3). Same-tab edits don't start a new generation, so the tag is what tells them apart.
 */
export const mapIdentity = (map: MapLike) => `${map.madeOn}|${map.people.map((p) => `${p.id}:${p.role}:${p.ageBand ?? ""}:${p.k ?? ""}`).join(",")}`;

/**
 * Which saved household map this tab has seen since it loaded (Astra roll-44 Q06 J01-5). Selections live in this tab's
 * memory only, so only two things can put another map under them: a clear or restore here, which forgets them all
 * (forgetSelections), and another tab saving a different household map, which this tab hears as a storage event. Each
 * such save starts a new generation, whatever the new map holds, so a replacement that looks the same as the map a
 * selection was made on still never inherits it. An ordinary save in another tab counts too, even one of programme
 * progress: this tab can't tell it from a replacement, so it asks for a fresh choice rather than guess.
 */
let generation = 0;
/**
 * A storage event from another tab: a new generation once it saved the member record that holds the household map, or
 * cleared everything. Never by comparing the maps: a replacement can be identical to the map it replaces, word for word.
 */
export function heardStorage(event: Pick<StorageEvent, "key">) {
  if (event.key === null || event.key === MEMBER_SLICES_KEY) generation += 1;
}
if (typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("storage", heardStorage);

/**
 * A household map's identity for a selection: this tab's generation with the map's content. Distinct for every map this
 * tab could be shown in place of the one a selection was made on. Programmes keys its choices by it, so a map replaced
 * while the page is open resets them (React keeps a component's state otherwise).
 */
export const selectionKey = (map?: MapLike) => `${generation}#${map ? mapIdentity(map) : ""}`;
/** The same household: same generation, and the same content when both a map was given then and one is given now. */
const sameMap = (aimed: { generation: number; map: string | null }, map?: MapLike) =>
  aimed.generation === generation && (!map || aimed.map === null || aimed.map === mapIdentity(map));
const bind = (map?: MapLike) => ({ generation, map: map ? mapIdentity(map) : null });

let remembered: { concern: FirstConcern; person: PersonId; owner: Owner; generation: number; map: string | null } | null = null;
/** `map` is the household the concern was chosen for; left out (tests), it matches any map of the same adult and generation. */
export function rememberConcern(concern: FirstConcern | null, person?: PersonId, map?: MapLike) {
  const owner = ownerNow();
  remembered = concern && person && owner !== null ? { concern, person, owner, ...bind(map) } : null;
}
/** The concern for this adult and this generation and, given one, this map; null otherwise. */
export function setupConcern(map?: MapLike): { concern: FirstConcern; person: PersonId } | null {
  if (!remembered || !mine(remembered.owner) || !sameMap(remembered, map)) return null;
  return { concern: remembered.concern, person: remembered.person };
}

/**
 * The step a Today link opens (Astra B05 J05-4), taken once by the household page, for the same adult and, given one,
 * the same household map (Astra Q17 J01-7): a map replaced since, here or in another tab, never inherits it.
 */
let aimedStep: { key: string; owner: Owner; generation: number; map: string | null } | null = null;
export const aimAtStep = (key: string, map?: MapLike) => {
  const owner = ownerNow();
  aimedStep = owner === null ? null : { key, owner, ...bind(map) };
};
export const takeStepTarget = (map?: MapLike) => {
  const aimed = aimedStep; aimedStep = null;
  return aimed && mine(aimed.owner) && sameMap(aimed, map) ? aimed.key : null;
};

/**
 * The person a household map link preselects in Programmes, in place of "#person=" in the address (Astra R40 J01-6),
 * for the same adult and household map. "unknown" when this adult aimed at someone who can't be verified on the map
 * now (it was replaced): Programmes then asks for an explicit choice rather than picking someone (Astra Q17 J01-7).
 * Another adult's aim is simply gone: null, as if no link was followed.
 */
let aimedPerson: { person: PersonId; owner: Owner; generation: number; map: string | null } | null = null;
export const aimAtPerson = (person: PersonId, map?: MapLike) => {
  const owner = ownerNow();
  aimedPerson = owner === null ? null : { person, owner, ...bind(map) };
};
export const takePersonTarget = (map?: MapLike): PersonId | "unknown" | null => {
  const aimed = aimedPerson; aimedPerson = null;
  if (!aimed || !mine(aimed.owner)) return null;
  return sameMap(aimed, map) ? aimed.person : "unknown";
};

/** A plain left click that opens the link in this tab: only then is a step or person handed over (R40 J01-7). */
export const sameTabClick = (event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented?: boolean }) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.defaultPrevented;

/** Clear and restore: no selection made for the earlier choices survives them (Astra B05 J05-21, R40 J01-7). */
export function forgetSelections() {
  remembered = null; aimedStep = null; aimedPerson = null;
}
