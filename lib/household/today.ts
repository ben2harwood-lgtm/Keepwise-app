/**
 * The Today steps: one order for the dashboard's "This week" and the household page's "Do one thing now", so the
 * first step is the same in both places. Worked out from buildPlan's thisWeek each time; nothing new is stored.
 *
 * - In a home with children where no phone time is agreed for tonight, the first step is the one the picture on
 *   Today already asks for: agree tonight's phone time (the Routines section on the household page).
 * - Then the plan's step that fits the concern chosen at set-up, while this tab still remembers it (it is held in
 *   memory only and never saved: the set-up says so). Otherwise the first step that is answered on the map, so it
 *   can be finished on the spot, or else the plan's first step.
 */
import type { FirstConcern, HouseholdMap, PersonId } from "./state";
import type { Plan, PlannedAction } from "./plan";
import { modeOf, nightOf } from "./routine";

export type TodayStep = { kind: "times"; minutes: number } | { kind: "action"; action: PlannedAction };

/** The step heading the picture already uses (CLM-5301), as a step title. */
export const TIMES_STEP = { title: "Agree tonight’s phone time", minutes: 5, href: "#routines" } as const;
/** Rows "This week" shows on Today (the approved picture: three). */
export const TODAY_STEPS = 3;

let remembered: { concern: FirstConcern; person: PersonId } | null = null;
/** Set-up's concern, for this tab's memory only. Cleared on reload; never written to storage or sent. */
export function rememberConcern(concern: FirstConcern | null, person?: PersonId) {
  remembered = concern && person ? { concern, person } : null;
}
export const setupConcern = () => remembered;

const tonightAgreed = (map: HouseholdMap, today: string) => {
  const time = map.times?.[nightOf(today, modeOf(map))];
  return !!time && time !== "not-decided";
};

/** True when the first step is agreeing tonight's phone time: children at home and no time agreed for tonight. */
export function timesFirst(map: HouseholdMap, today: string, times: boolean) {
  return times && map.people.some((p) => p.role === "child") && !tonightAgreed(map, today);
}

function fitsConcern(action: PlannedAction, { concern, person }: NonNullable<typeof remembered>) {
  const [kind, who] = action.key.split(":");
  if (concern === "scams") return (kind === "checks" && who === person) || kind === "codeword";
  if (who !== person) return false;
  if (concern === "apps") return ["app", "phone", "tablet", "console", "bedtime"].includes(kind);
  return kind === "ai" || kind === "aiadult";
}

/** The plan step that leads: the concern's step, else the first answer step, else the first step. */
export function firstAction(plan: Plan, concern = setupConcern()): PlannedAction | undefined {
  const week = plan.thisWeek;
  const byConcern = concern ? week.filter((a) => fitsConcern(a, concern))
    .sort((a, b) => Number(b.key.endsWith(":" + concern.person)) - Number(a.key.endsWith(":" + concern.person)))[0] : undefined;
  return byConcern ?? week.find((a) => a.answer) ?? week[0];
}

/** thisWeek with the leading step moved to the front. Same steps, only the order changes. */
export function orderedWeek(plan: Plan, concern = setupConcern()): PlannedAction[] {
  const first = firstAction(plan, concern);
  return first ? [first, ...plan.thisWeek.filter((a) => a !== first)] : [];
}

/** The steps in Today's order, at most TODAY_STEPS. */
export function todaySteps(map: HouseholdMap, plan: Plan, today: string, times: boolean, concern = setupConcern()): TodayStep[] {
  const steps: TodayStep[] = orderedWeek(plan, concern).map((action) => ({ kind: "action", action }));
  if (timesFirst(map, today, times)) steps.unshift({ kind: "times", minutes: TIMES_STEP.minutes });
  return steps.slice(0, TODAY_STEPS);
}

/** The household page id of a plan step's card, for links that open that step. */
export const stepId = (key: string) => "step-" + key.replace(/[^a-zA-Z0-9-]/g, "-");
