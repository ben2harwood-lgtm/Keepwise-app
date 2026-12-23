/**
 * The carer brief and the shared rules for both homes (wave 3, w3-homes). Pure, so it is tested without a browser.
 *
 * Both are read from the household map only: fixed choices, never names, numbers, addresses or the code word itself.
 * They are what the adults agreed, never anything KeepWise observed on a device. Nothing here is sent anywhere.
 */
import { AGE_BAND_LABELS, CHARGE_PLACES, DEVICES, FREE_PLACES } from "./catalogue";
import type { ToolField } from "../member/types";
import { modeOf, nightOf, type Night } from "./routine";
import { OUTSIDE_VIEWER, addDays, isViewer, personLabel, readMark, type HouseholdMap, type Person, type PersonId } from "./state";

/** The kind of night, as the brief says it. */
export const NIGHT_WORDS: Record<Night, string> = { school: "School night", weekend: "Weekend", holiday: "Holiday" };
/** How the brief names the adult who printed it, so the carer never reads "You" for someone else. */
export const GIVER = "The adult who gave you this brief";
/** The live tool whose answers the shared rules view reuses (lib/member/data/tools.json). */
export const SHEET = "caregiver-sheet";

const agreed = (time: string | undefined) => time && time !== "not-decided" ? time : undefined;
const chargePlace = (person: Person) => person.charge && person.charge !== "not-decided" ? CHARGE_PLACES[person.charge] : undefined;

export type BriefChild = { id: PersonId; label: string; age: string; devices: string[]; charge?: string };

/** Children as a carer reads them: "Child 1" or "The child", never the parent's "your child". */
function carerChildren(map: HouseholdMap): BriefChild[] {
  return map.people.filter((p) => p.role === "child").map((p) => ({
    id: p.id,
    label: personLabel(map, p, OUTSIDE_VIEWER),
    age: AGE_BAND_LABELS[p.ageBand!],
    devices: p.devices.map((d) => DEVICES[d]),
    charge: chargePlace(p),
  }));
}

/** Whether the next morning is a school morning: a weekday, outside the holidays. */
function schoolMorning(map: HouseholdMap, today: string) {
  const weekday = new Date(`${addDays(today, 1)}T00:00:00Z`).getUTCDay();
  return modeOf(map) !== "holiday" && weekday >= 1 && weekday <= 5;
}

/** Everything the one-page carer brief shows, for tonight. */
export function carerBrief(map: HouseholdMap, today: string, viewer?: PersonId | null) {
  const night = nightOf(today, modeOf(map));
  // The adult printing it first, then the other adults and older relatives on the map. Never a child.
  const adults = map.people.filter((p) => p.role !== "child");
  const ask = [...adults.filter((p) => isViewer(map, p, viewer)), ...adults.filter((p) => !isViewer(map, p, viewer))]
    .map((p) => isViewer(map, p, viewer) ? GIVER : personLabel(map, p, p.role === "you" ? viewer : OUTSIDE_VIEWER));
  return {
    night,
    tonight: agreed(map.times?.[night]),
    morning: schoolMorning(map, today) ? agreed(map.times?.morning) : undefined,
    free: (map.free ?? []).map((f) => FREE_PLACES[f]),
    children: carerChildren(map),
    ask,
    /** Only that the family marked the code word step done. The word itself is never stored or shown. */
    codeWord: readMark(map.marks.codeword)?.done !== undefined,
  };
}

/** Children marked as also spending time in another home. */
export const twoHomeChildren = (map: HouseholdMap) => map.people.filter((p) => p.role === "child" && p.homes === "two");

/** The agreed times and rules that travel between homes, for the children who live in both. */
export function sharedRules(map: HouseholdMap) {
  const times = map.times ?? {};
  return {
    children: twoHomeChildren(map).map((p) => ({ person: p, age: AGE_BAND_LABELS[p.ageBand!], charge: chargePlace(p) })),
    times: ([["school", times.school], ["weekend", times.weekend], ["holiday", times.holiday]] as const)
      .flatMap(([night, time]) => agreed(time) ? [{ night, time: agreed(time)! }] : []),
    morning: agreed(times.morning),
    free: (map.free ?? []).map((f) => FREE_PLACES[f]),
    coParent: map.people.some((p) => p.relation === "co-parent"),
  };
}

/**
 * The saved answers from the live caregiver and two-home sheet, as question and chosen answer. Only answers that
 * match one of the tool's fixed choices are shown; nothing is shown before the sheet has been filled in.
 */
export function sheetLines(fields: readonly ToolField[] | undefined, values: Record<string, string> | undefined): [string, string][] {
  if (!fields || !values) return [];
  return fields.flatMap((field) => {
    const choice = field.choices?.find(([id]) => id === values[field.key]);
    return choice ? [[field.label, choice[1]] as [string, string]] : [];
  });
}

/**
 * The household page's carer heading while only the carer brief is open (group w3-carer, CLM-3982): the menu's own
 * name for it. With the two-homes view open too, "Carers and other homes" stays (components/household/MapHome.tsx).
 */
export const CARER_HEADING = "Our rules on paper";
