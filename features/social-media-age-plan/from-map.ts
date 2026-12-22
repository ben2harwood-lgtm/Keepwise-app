/** Starts the plan from what the household map already holds, so a parent isn't asked for the same apps twice. */
import { AGE_BAND_LABELS, type AiToolId, type AppKey } from "../../lib/household/catalogue";
import { SLICE as MAP_SLICE, readHouseholdMap, type Person } from "../../lib/household/state";
import { APP_IDS, EXPECTED_APPS, type AppId } from "./rules";
import { emptyChild, emptyPlan, readSlice, type PlanState } from "./state";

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
function mapChildren(slices: Slices): { person: Person; ref: string }[] {
  const map = readHouseholdMap(slices[MAP_SLICE]);
  return map?.people.filter(({ role }) => role === "child").map((person) => ({ person, ref: person.k ?? `${person.id}@${map.madeOn}` })) ?? [];
}

/** Everything but the age on the start day, which the map's age bands don't settle. */
export function planFromMap(slices: Slices): PlanState | null {
  const children = mapChildren(slices).map(({ person, ref }) => {
    const used = new Set([...person.apps.map((app) => MAP_APPS[app]), ...(person.ai.some(isChatbot) ? ["chatbot" as const] : [])]);
    return { ...emptyChild(), apps: APP_IDS.filter((id) => used.has(id)), from: ref };
  });
  return children.length ? { version: 1, children } : null;
}

/** The saved plan if there is one. Otherwise a start from the map, saved only when the parent changes something. */
export function currentPlan(slices: Slices): PlanState {
  if (slices[PLAN_SLICE] !== undefined) return readSlice(slices[PLAN_SLICE]) ?? emptyPlan();
  return planFromMap(slices) ?? emptyPlan();
}

/** "11 to 12", so a parent can tell which child is which. Nothing once the child has left the map. */
export function bandLabels(state: PlanState, slices: Slices): (string | undefined)[] {
  const people = mapChildren(slices);
  return state.children.map(({ from }) => {
    const band = from && people.find(({ ref }) => ref === from)?.person.ageBand;
    return band ? AGE_BAND_LABELS[band] : undefined;
  });
}
