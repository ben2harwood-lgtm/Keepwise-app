/**
 * Writing the household into the member record's slices (pure, so it is tested without a browser).
 * The map and its marks are split into two slices. Slices other teams key by person id are kept in step:
 * removing a person, or clearing the map, forgets their programme progress (Team 11, lib/programmes).
 */
import { EMPTY, PROGRAMMES_SLICE, readProgrammes, withoutPerson } from "../programmes/state";
import type { MemberSliceValue } from "../member/types";
import { allActions } from "./plan";
import { MARKS_SLICE, SLICE, checkSubject, joinHousehold, prune, readHouseholdMap, readHouseholdMarks, readLogEntry, readMark, splitHousehold, writeLog, type HouseholdMap } from "./state";

type Slices = Record<string, Exclude<MemberSliceValue, null>>;

const ordered = (value: unknown): unknown => Array.isArray(value) ? value.map(ordered)
  : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => [k, ordered(v)])) : value;

/**
 * Is `shown`, the map on this screen, still the one that's stored? An edit replaces the whole map, so one made from an
 * older copy would undo what another tab or adult has saved since.
 */
export function stillStored(current: Slices, shown: HouseholdMap): boolean {
  const map = readHouseholdMap(current[SLICE]);
  return !!map && JSON.stringify(ordered(joinHousehold(map, readHouseholdMarks(current[MARKS_SLICE])))) === JSON.stringify(ordered(shown));
}

export function storeHousehold(current: Slices, next: HouseholdMap | null): Slices {
  const slices: Slices = { ...current };
  const before = slices[SLICE] === undefined ? null : readHouseholdMap(slices[SLICE]);
  const gone = (before?.people ?? []).map(({ id }) => id).filter((id) => !next?.people.some((p) => p.id === id));
  if (!next) {
    delete slices[SLICE];
    delete slices[MARKS_SLICE];
    delete slices[PROGRAMMES_SLICE];
    return slices;
  }
  if (gone.length && slices[PROGRAMMES_SLICE] !== undefined) {
    const runs = gone.reduce(withoutPerson, readProgrammes(slices[PROGRAMMES_SLICE]) ?? EMPTY);
    if (runs.runs.length) slices[PROGRAMMES_SLICE] = runs; else delete slices[PROGRAMMES_SLICE];
  }
  const [map, marks] = splitHousehold(prune(next, liveKeys(next)));
  slices[SLICE] = map;
  if (Object.keys(marks.marks).length) slices[MARKS_SLICE] = marks; else delete slices[MARKS_SLICE];
  return slices;
}

/** The action keys whose marks are kept when the map is stored. */
function liveKeys(map: HouseholdMap): Set<string> {
  const live = new Set(allActions(map).map(({ key }) => key));
  // Preserve existing provider marks while the new guidance is held.
  for (const person of map.people) {
    if (person.role !== "child" && person.account !== "none" && person.account !== "unsure") live.add(`twostep:${person.id}`);
  }
  return live;
}

/**
 * One edit of a person, taken as a whole: a mark that an earlier change in the same edit dropped (an app or device
 * switched off, so its action left the plan) comes back once the item is switched on again and what the action is
 * about is the same as when the edit began. `start` is the map when the edit began, `current` the map now and `next`
 * the change about to be saved. A mark the adult changed themselves (Undo, a new owner) is never brought back, even
 * once its item has been switched off and on again later in the same edit: the record (map.log) shows the change, since
 * switching an item off leaves the record alone.
 */
export function keepEditMarks(start: HouseholdMap, current: HouseholdMap, next: HouseholdMap): HouseholdMap {
  let marks: HouseholdMap["marks"] | null = null;
  let liveNow: Set<string> | null = null, liveNext: Set<string> | null = null;
  const before = new Set(start.log ?? []);
  const now = new Set(current.log ?? []);
  const changedByAdult = (key: string, value: unknown) => {
    const day = readMark(value)?.done?.day;
    const tick = day && writeLog({ day, what: "done", key });
    if (tick && before.has(tick) && !now.has(tick)) return true; // undone
    return [...now].some((entry) => !before.has(entry) && readLogEntry(entry)?.key === key); // a new owner, set aside
  };
  for (const [key, value] of Object.entries(start.marks)) {
    if (next.marks[key] === value || next.marks[key] !== current.marks[key]) continue;
    if (changedByAdult(key, value)) continue;
    const subject = checkSubject(start, key);
    if (subject !== checkSubject(next, key)) continue;
    liveNext ??= liveKeys(next);
    if (!liveNext.has(key)) continue;
    liveNow ??= liveKeys(current);
    if (liveNow.has(key) && subject === checkSubject(current, key)) continue;
    marks ??= { ...next.marks };
    marks[key] = value;
  }
  return marks ? { ...next, marks } : next;
}
