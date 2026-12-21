import { validDay } from "../../contracts/primitives";
import { EVENTS, JOURNEYS, type ActionId, type LifeEvent } from "./journeys";
import { assignOwner, emptyHome, setReview, type HouseholdHomeState } from "./state";

/** Who starts the first action. Folded in from the first action card (KW135, features/first-session). */
export const STARTERS = { adult: "You start it", together: "We do it together" } as const;
export type Starter = keyof typeof STARTERS;

/** True when nothing has been chosen or recorded yet, so the page opens on the first run. */
export function isFirstRun(home: HouseholdHomeState): boolean {
  return home.event === null && home.confirmations.length === 0;
}

/**
 * Start the plan from the first run: the situation, who starts the first action and an optional review date.
 * Earlier confirmations and edits are kept. Returns null for anything outside the fixed choices.
 */
export function startPlan(home: HouseholdHomeState | null, event: string, starter: string, day: string | null): HouseholdHomeState | null {
  if (!Object.prototype.hasOwnProperty.call(EVENTS, event) || !Object.prototype.hasOwnProperty.call(STARTERS, starter)) return null;
  if (day !== null && !validDay(day)) return null;
  const situation = event as LifeEvent;
  const first: ActionId = JOURNEYS[situation].actions[0];
  const started = assignOwner({ ...(home ?? emptyHome()), event: situation }, first, starter === "together" ? "together" : "adult");
  return day ? setReview(started, first, day) : started;
}
