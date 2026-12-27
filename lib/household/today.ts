/**
 * The Today steps: one order for the dashboard's "This week" and the household page's "Do one thing now", so the
 * first step is the same in both places. Worked out from buildPlan's thisWeek each time; nothing new is stored.
 *
 * - In a home with children where no phone time is agreed for tonight, the first step is the one the picture on
 *   Today already asks for: agree tonight's phone time (the Routines section on the household page).
 * - Then the family code word, whenever it is still to do (every home of two or more people). It is the same step in
 *   every home and on every page, whatever this tab remembers, and it matches the Family code word tile.
 * - Then the plan's step that fits the concern chosen at set-up, while this tab still remembers it (it is held in
 *   memory only and never saved: the set-up says so). Otherwise the first step that is answered on the map, so it
 *   can be finished on the spot, or else the plan's first step.
 */
import type { HouseholdMap } from "./state";
import type { Plan, PlannedAction } from "./plan";
import { modeOf, nightOf } from "./routine";
import { checkInState } from "./plan";
import { DUE_NOW } from "./fold-words";

export type TodayStep = { kind: "times"; minutes: number } | { kind: "action"; action: PlannedAction };

/** The step heading the picture already uses (CLM-5301), as a step title. */
export const TIMES_STEP = { title: "Agree tonight’s phone time", minutes: 5, href: "#routines" } as const;
/** Rows "This week" shows on Today (the approved picture: three). */
export const TODAY_STEPS = 3;
/** The family code word step (lib/household/plan.ts householdActions). */
const CODE_WORD_KEY = "codeword";

import { rememberConcern, setupConcern } from "./concern";
export { rememberConcern, setupConcern };
type Remembered = ReturnType<typeof setupConcern>;

export const tonightAgreed = (map: HouseholdMap, today: string) => {
  const time = map.times?.[nightOf(today, modeOf(map))];
  return !!time && time !== "not-decided";
};

/** True when the first step is agreeing tonight's phone time: children at home and no time agreed for tonight. */
export function timesFirst(map: HouseholdMap, today: string, times: boolean) {
  return times && map.people.some((p) => p.role === "child") && !tonightAgreed(map, today);
}

function fitsConcern(action: PlannedAction, { concern, person }: NonNullable<Remembered>) {
  const [kind, who] = action.key.split(":");
  if (concern === "scams") return (kind === "checks" && who === person) || kind === "codeword";
  if (who !== person) return false;
  if (concern === "apps") return ["app", "phone", "tablet", "console", "bedtime"].includes(kind);
  return kind === "ai" || kind === "aiadult";
}

/** The plan step that fits the set-up concern, else the first answer step, else the first step. */
function nextAction(week: readonly PlannedAction[], concern: Remembered): PlannedAction | undefined {
  const byConcern = concern ? week.filter((a) => fitsConcern(a, concern))
    .sort((a, b) => Number(b.key.endsWith(":" + concern.person)) - Number(a.key.endsWith(":" + concern.person)))[0] : undefined;
  return byConcern ?? week.find((a) => a.answer) ?? week[0];
}

/** The plan step that leads: the family code word while it is to do, else nextAction. */
export function firstAction(plan: Plan, concern = setupConcern()): PlannedAction | undefined {
  return plan.thisWeek.find((a) => a.key === CODE_WORD_KEY) ?? nextAction(plan.thisWeek, concern);
}

/** thisWeek with the leading step, then the concern's (or answer) step, at the front. Same steps, only the order changes. */
export function orderedWeek(plan: Plan, concern = setupConcern()): PlannedAction[] {
  const first = firstAction(plan, concern);
  if (!first) return [];
  const rest = plan.thisWeek.filter((a) => a !== first);
  const second = first.key === CODE_WORD_KEY ? nextAction(rest, concern) : undefined;
  return second ? [first, second, ...rest.filter((a) => a !== second)] : [first, ...rest];
}

/**
 * The steps in Today's order, at most TODAY_STEPS. `times` is the times and times-step groups together: closed, This
 * week keeps the plan's own order, as approved on 20 December (Astra B05 J05-11).
 */
export function todaySteps(map: HouseholdMap, plan: Plan, today: string, times: boolean, concern = setupConcern()): TodayStep[] {
  const steps: TodayStep[] = (times ? orderedWeek(plan, concern) : plan.thisWeek).map((action) => ({ kind: "action", action }));
  if (timesFirst(map, today, times)) steps.unshift({ kind: "times", minutes: TIMES_STEP.minutes });
  return steps.slice(0, TODAY_STEPS);
}

/**
 * The step a Today link opens, held in this tab's memory only, never in the address (Astra B05 J05-4). Taken once by
 * the household page.
 */
let aimedStep: string | null = null;
export const aimAtStep = (key: string) => { aimedStep = key; };
export const takeStepTarget = () => { const key = aimedStep; aimedStep = null; return key; };

/** The household page id of a plan step's card, for links that open that step. */
export const stepId = (key: string) => "step-" + key.replace(/[^a-zA-Z0-9-]/g, "-");

/** "Due now." (CLM-3943, group household-page) beside the household page's This week link to the family check-in, once its one date has come; null before it. */
export const checkInHint = (map: HouseholdMap, today: string): string | null => checkInState(map, today).due ? DUE_NOW : null;
