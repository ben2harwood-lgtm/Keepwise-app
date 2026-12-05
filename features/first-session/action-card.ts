import { validDay } from "../../contracts/primitives";
import { ACTIONS, EVENTS, JOURNEYS, type ActionId, type LifeEvent } from "../household-home/journeys";
import { assignOwner, emptyHome, setReview, type HouseholdHomeState } from "../household-home/state";

const roles = { adult: "An adult", together: "Do it together" } as const;

export function planActionCard(event: string, role: string, date: unknown) {
  if (!Object.prototype.hasOwnProperty.call(EVENTS, event)
    || !Object.prototype.hasOwnProperty.call(roles, role) || !validDay(date)) return null;
  const situation = event as LifeEvent;
  const action = ACTIONS[JOURNEYS[situation].actions[0]];
  return { situation: EVENTS[situation], title: action.title, why: action.why, href: action.href,
    owner: roles[role as keyof typeof roles], date };
}

/**
 * Keep the card in the household plan (FIN-H1): the situation, who starts the first action and its review date.
 * Earlier choices, confirmations and other actions in the plan are kept. Returns null for anything outside the
 * card's fixed choices.
 */
export function keepCardInHome(home: HouseholdHomeState | null, event: string, role: string, date: unknown): HouseholdHomeState | null {
  if (!planActionCard(event, role, date)) return null;
  const situation = event as LifeEvent;
  const first: ActionId = JOURNEYS[situation].actions[0];
  const current = home ?? emptyHome();
  return setReview(assignOwner({ ...current, event: situation }, first, role === "together" ? "together" : "adult"), first, date as string);
}
