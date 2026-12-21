/**
 * Writing the household into the member record's slices (pure, so it is tested without a browser).
 * The map and its marks are split into two slices. Slices other teams key by person id are kept in step:
 * removing a person, or clearing the map, forgets their programme progress (Team 11, lib/programmes).
 */
import { EMPTY, PROGRAMMES_SLICE, readProgrammes, withoutPerson } from "../programmes/state";
import type { MemberSliceValue } from "../member/types";
import { allActions } from "./plan";
import { MARKS_SLICE, SLICE, prune, readHouseholdMap, splitHousehold, type HouseholdMap } from "./state";

type Slices = Record<string, Exclude<MemberSliceValue, null>>;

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
  const live = new Set(allActions(next).map(({ key }) => key));
  // Preserve existing provider marks while the new guidance is held.
  for (const person of next.people) {
    if (person.role !== "child" && person.account !== "none" && person.account !== "unsure") live.add(`twostep:${person.id}`);
  }
  const [map, marks] = splitHousehold(prune(next, live));
  slices[SLICE] = map;
  if (Object.keys(marks.marks).length) slices[MARKS_SLICE] = marks; else delete slices[MARKS_SLICE];
  return slices;
}
