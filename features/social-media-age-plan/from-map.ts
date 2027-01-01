/** Starts the plan from what the household map already holds, so a parent isn't asked for the same apps twice. */
import { AGE_BAND_LABELS, type AiToolId, type AppKey } from "../../lib/household/catalogue";
import { SLICE as MAP_SLICE, addDays, readHouseholdMap, tagEveryone, type Person, type StoredMap } from "../../lib/household/state";
import type { Age } from "./plan";
import { APP_IDS, EXPECTED_APPS, rules, type AppId } from "./rules";
import { MAX_CHILDREN, emptyChild, isBlank, emptyPlan, readSlice, type Child, type PlanState } from "./state";

export const PLAN_SLICE = "social-media-age-plan";
type Slices = Readonly<Record<string, unknown>>;

/** null: nothing in the plan matches it. */
export const MAP_APPS: Record<AppKey, AppId | null> = {
  whatsapp: "messaging", youtube: "youtube", tiktok: "tiktok", instagram: "instagram", snapchat: "snapchat",
  discord: "discord", roblox: "games", minecraft: "games", fortnite: "games", steam: "games",
  twitch: "twitch", reddit: "reddit", facebook: "facebook", banking: null,
};
/** Voice assistants aren't the chatbots the plan's line is about. */
const isChatbot = (tool: AiToolId) => tool !== "voice-assistant";
/** Expected apps the map has no choice for. The parent is told to add these by hand. */
export const NOT_ON_MAP = EXPECTED_APPS.filter((id) => !Object.values(MAP_APPS).includes(id));

/**
 * Each child on the map, with a tag for which one they are. The map can give a removed child's number to someone added
 * later, or start again from p1, so a number only counts together with the day that map was made.
 */
export function childrenOnMap(slices: Slices): { madeOn?: string; children: { person: Person; ref: string }[] } {
  const map = readHouseholdMap(slices[MAP_SLICE]);
  if (!map) return { children: [] };
  return {
    madeOn: map.madeOn,
    children: map.people.filter(({ role }) => role === "child").map((person) => ({ person, ref: person.k ?? `${person.id}@${map.madeOn}` })),
  };
}

/**
 * The age on a day (the start day, or today once that has passed), only where the map's band leaves one answer. A band is right on the day the parent last
 * confirmed it, so it counts for a year. 11 to 12 may have turned 13, and 15 to 16 straddles the limit: ask.
 */
export function ageFromBand({ ageBand, bandOn }: Pick<Person, "ageBand" | "bandOn">, on: string): Age | null {
  if (ageBand === "17-18") return "16-17";
  if (!bandOn || addDays(bandOn, 365) <= on) return null;
  return ageBand === "5-10" ? "under-13" : ageBand === "13-14" ? "13-15" : null;
}

type MapChild = { person: Person; ref: string };
function appsOf(person: Person): AppId[] {
  const used = new Set([...person.apps.map((app) => MAP_APPS[app]), ...(person.ai.some(isChatbot) ? ["chatbot" as const] : [])]);
  return APP_IDS.filter((id) => used.has(id));
}
function startChild({ person, ref }: MapChild, today: string): Child {
  const apps = appsOf(person);
  return { ...emptyChild(), age: ageFromBand(person, today > rules.starts ? today : rules.starts), apps, from: ref, seen: apps };
}

/** Each child on the map, with their apps, and their age on the start day where the map settles it. */
export function planFromMap(slices: Slices, today: string): PlanState | null {
  const children = childrenOnMap(slices).children.map((child) => startChild(child, today));
  return children.length ? { version: 1, children } : null;
}

/** The saved plan if there is one. Otherwise a start from the map, saved only when the parent changes something. */
export function currentPlan(slices: Slices, today: string): PlanState {
  if (slices[PLAN_SLICE] !== undefined) return readSlice(slices[PLAN_SLICE]) ?? emptyPlan();
  return planFromMap(slices, today) ?? emptyPlan();
}

export type MapNews = { apps: { index: number; apps: AppId[] }[]; children: { child: Child; band: string }[] };
/**
 * What the map has gained since the plan was saved. A new child is offered only while a child in the plan is still on
 * the map, or once the plan has been cleared: otherwise the plan was made by hand or the map was started again, and
 * everyone would look new.
 */
export function newOnMap(state: PlanState, slices: Slices, today: string): MapNews {
  const { children } = childrenOnMap(slices);
  const apps = state.children.flatMap(({ from, apps: inPlan, seen = [] }, index) => {
    const match = from && children.find(({ ref }) => ref === from);
    const fresh = match ? appsOf(match.person).filter((app) => !inPlan.includes(app) && !seen.includes(app)) : [];
    return fresh.length ? [{ index, apps: fresh }] : [];
  });
  const inPlan = new Set(state.children.map(({ from }) => from));
  if (!isBlank(state) && !children.some(({ ref }) => inPlan.has(ref))) return { apps, children: [] };
  return { apps, children: children
    .filter(({ ref }) => !inPlan.has(ref) && !state.leftOut?.includes(ref)).slice(0, MAX_CHILDREN - (isBlank(state) ? 0 : state.children.length))
    .map((child) => ({ child: startChild(child, today), band: AGE_BAND_LABELS[child.person.ageBand!] })) };
}

/**
 * Every change to the plan goes through here. A save also gives everyone on the map their lasting tag, as sharing would
 * do later, and swaps it in for any number-and-day tag the plan holds: once tagged, those numbers no longer match.
 */
export function savePlan<T>(slices: Readonly<Record<string, T>>, today: string, updater: (plan: PlanState) => PlanState): Record<string, T | StoredMap | PlanState> {
  const plan = updater(currentPlan(slices, today));
  const map = readHouseholdMap(slices[MAP_SLICE]);
  if (!map) return { ...slices, [PLAN_SLICE]: plan };
  const tagged = tagEveryone(map);
  const before = childrenOnMap(slices).children;
  const lasting = new Map(before.map(({ person, ref }) => [ref, tagged.people.find(({ id }) => id === person.id)!.k!]));
  const swap = (ref: string) => lasting.get(ref) ?? ref;
  return { ...slices, [MAP_SLICE]: tagged, [PLAN_SLICE]: {
    ...plan,
    children: plan.children.map((child) => child.from ? { ...child, from: swap(child.from) } : child),
    ...(plan.leftOut && { leftOut: plan.leftOut.map(swap) }),
  } };
}

/** "11 to 12", so a parent can tell which child is which. Nothing once the child has left the map. */
export function bandLabels(state: PlanState, slices: Slices): (string | undefined)[] {
  const people = childrenOnMap(slices).children;
  return state.children.map(({ from }) => {
    const band = from && people.find(({ ref }) => ref === from)?.person.ageBand;
    return band ? AGE_BAND_LABELS[band] : undefined;
  });
}
