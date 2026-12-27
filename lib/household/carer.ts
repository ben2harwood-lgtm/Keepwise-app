/**
 * The carer brief and the shared rules for both homes (wave 3, w3-homes). Pure, so it is tested without a browser.
 *
 * Both are read from the household map only: fixed choices, never names, numbers, addresses or the code word itself.
 * They are what the adults agreed, never anything KeepWise observed on a device. Nothing here is sent to KeepWise.
 */
import { AGE_BAND_LABELS, CHARGE_PLACES, DEVICES, FREE_PLACES } from "./catalogue";
import type { ToolField } from "../member/types";
import { modeOf, nightOf, type Night } from "./routine";
import { OUTSIDE_VIEWER, isViewer, personLabel, type HouseholdMap, type Person, type PersonId } from "./state";

/** The kind of night, as the brief says it. */
export const NIGHT_WORDS: Record<Night, string> = { school: "School night", weekend: "Weekend", holiday: "Holiday" };
/** How the brief names the adult who printed it, so the carer never reads "You" for someone else. */
export const GIVER = "The adult who gave you this brief";
/** The live tool whose answers the shared rules view reuses (lib/member/data/tools.json). */
export const SHEET = "caregiver-sheet";

const agreed = (time: string | undefined) => time && time !== "not-decided" ? time : undefined;
const chargePlace = (person: Person) => person.charge && person.charge !== "not-decided" ? CHARGE_PLACES[person.charge] : undefined;

export type BriefAdult = { id: PersonId; label: string; giver: boolean };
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

/**
 * Everything the carer brief shows, for tonight. Astra B04 (26 Dec): the morning time shows whenever one is agreed, under
 * "If tomorrow is a school day", because a weekday guess misses INSET days and term changes (J04-12). Contacts are the
 * adult who printed it only, with space to write others by hand: being on the map says nothing about whether an adult is
 * someone the carer should call, or is available (J04-6). Whether a code word exists is not printed (J04-7).
 */
export function carerBrief(map: HouseholdMap, today: string, viewer?: PersonId | null) {
  const night = nightOf(today, modeOf(map));
  // The adults on the map, the printing adult first, for the screen-only picker (Astra B46 J13-B4, B47 J14-B6). Only the
  // printing adult is ticked at first (defaultPicks); the parent chooses anyone else. Never a child.
  const grown = map.people.filter((p) => p.role !== "child");
  const adults: BriefAdult[] = [...grown.filter((p) => isViewer(map, p, viewer)), ...grown.filter((p) => !isViewer(map, p, viewer))]
    .map((p) => ({ id: p.id, giver: isViewer(map, p, viewer),
      label: isViewer(map, p, viewer) ? GIVER : personLabel(map, p, p.role === "you" ? viewer : OUTSIDE_VIEWER) }));
  return {
    night,
    tonight: agreed(map.times?.[night]),
    morning: agreed(map.times?.morning),
    free: (map.free ?? []).map((f) => FREE_PLACES[f]),
    children: carerChildren(map),
    ask: [GIVER],
    adults,
  };
}

/**
 * Who goes on tonight's printed sheet (Astra B46 J13-B4/B5, B47 J14-B6). Being on the map says neither that an adult
 * may be contacted tonight nor that a child is in the carer's care, so only the printing adult is ticked at first and
 * the children are left out until ticked. The ticks live only on screen and are never saved.
 */
export const defaultPicks = (brief: { adults: BriefAdult[] }): PersonId[] => brief.adults.filter((a) => a.giver).map((a) => a.id);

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
