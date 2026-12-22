/**
 * What's due this week (wave 3, item 6): the in-app list on the Today dashboard. Worked out from the plan each time,
 * never stored. Lists the plan actions whose review day (or the day a set-aside step comes back) falls within the next
 * seven days, soonest first, then the next family check-in. No email: the notices sender is off.
 */
import { checkInState, type Plan, type PlannedAction } from "./plan";
import { addDays, type HouseholdMap } from "./state";

export const DUE_DAYS = 7;
/** Rows shown on the dashboard before "more in your household plan". */
export const DUE_SHOWN = 4;

export interface DueItem {
  key: string;
  title: string;
  day: string;
  /** "now": the review day has passed or the guidance changed; "recheck": a done step's review day; "returns": set aside until then. */
  kind: "now" | "recheck" | "returns";
}

function dueDay(action: PlannedAction, today: string): Omit<DueItem, "key" | "title"> | null {
  if (action.status === "later" && action.laterUntil) return { day: action.laterUntil, kind: "returns" };
  if (action.status === "done" && action.reviewOn) return { day: action.reviewOn, kind: action.reviewOn <= today ? "now" : "recheck" };
  if ((action.status === "recheck" || action.status === "updated") && action.doneOn) return { day: action.reviewOn && action.reviewOn < today ? action.reviewOn : today, kind: "now" };
  return null;
}

export function dueThisWeek(map: HouseholdMap, plan: Plan, today: string) {
  const until = addDays(today, DUE_DAYS);
  const items: DueItem[] = plan.actions.flatMap((action) => {
    const due = dueDay(action, today);
    return due && due.day <= until ? [{ key: action.key, title: action.title, ...due }] : [];
  }).sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
  const checkIn = checkInState(map, today);
  return { items, until, checkIn: { day: checkIn.dueOn, due: checkIn.due } };
}
