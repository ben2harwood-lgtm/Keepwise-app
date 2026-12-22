import { ACTIONS, type ActionId } from "./journeys";
import type { buildProgramme } from "./programme";
import type { HouseholdHomeState } from "./state";

/**
 * The recheck session, folded in from the household maintenance session (KW126, features/household-maintenance).
 * Each chosen goal gives at most one action, taken from the household plan, so a completion mark is kept in the
 * same action record as the rest of the plan.
 */
export const RECHECK_GOALS = {
  due: "Actions due for a recheck",
  notifications: "Notifications and group chats",
  permissions: "App and photo permissions",
} as const;
export type RecheckGoal = keyof typeof RECHECK_GOALS;
export const RECHECK_GOAL_IDS = Object.keys(RECHECK_GOALS) as RecheckGoal[];

const GOAL_ACTIONS: Record<Exclude<RecheckGoal, "due">, readonly ActionId[]> = {
  notifications: ["chat-boundaries", "screen-routine"],
  permissions: ["app-decision", "photo-privacy"],
};

export const RECHECK_REASONS = {
  due: "Its review date has arrived.",
  revised: "The plan has a newer revision of this action.",
  open: "This action is open in your plan.",
  extra: "This action is not in your plan yet. It fits what you chose.",
} as const;

export type RecheckItem = {
  goal: RecheckGoal;
  id: ActionId;
  title: string;
  why: string;
  href: string;
  reason: string;
};

type Programme = Pick<ReturnType<typeof buildProgramme>, "actions" | "setAside">;

export function toggleGoal(home: HouseholdHomeState, goal: RecheckGoal): HouseholdHomeState {
  const goals = home.recheckGoals ?? [];
  return { ...home, recheckGoals: goals.includes(goal) ? goals.filter((item) => item !== goal) : [...goals, goal] };
}

export function recheckSession(home: HouseholdHomeState, programme: Programme): RecheckItem[] {
  const chosen = home.recheckGoals ?? [];
  const planned = programme.actions.flatMap((item) => item.localId ? [{ id: item.localId, task: item.task }] : []);
  const setAside = new Set(programme.setAside.flatMap((item) => item.localId ? [item.localId] : []));
  const used = new Set<ActionId>();
  const item = (goal: RecheckGoal, id: ActionId, reason: string): RecheckItem => {
    used.add(id);
    const { title, why, href } = ACTIONS[id];
    return { goal, id, title, why, href, reason };
  };

  return RECHECK_GOAL_IDS.filter((goal) => chosen.includes(goal)).flatMap((goal): RecheckItem[] => {
    if (goal === "due") {
      const due = planned.find(({ id, task }) => task.state === "needs-recheck" && !used.has(id));
      return due ? [item(goal, due.id, due.task.reviewDate ? RECHECK_REASONS.due : RECHECK_REASONS.revised)] : [];
    }
    const fits = GOAL_ACTIONS[goal];
    const inPlan = planned.find(({ id, task }) => fits.includes(id) && task.state !== "marked-complete" && !used.has(id));
    if (inPlan) return [item(goal, inPlan.id, inPlan.task.state === "needs-recheck" ? RECHECK_REASONS.due : RECHECK_REASONS.open)];
    const confirmed = new Set(home.confirmations.filter(({ id, contentVersion }) => contentVersion === ACTIONS[id].version).map(({ id }) => id));
    const plannedIds = new Set(planned.map(({ id }) => id));
    const extra = fits.find((id) => !confirmed.has(id) && !setAside.has(id) && !plannedIds.has(id) && !used.has(id));
    return extra ? [item(goal, extra, RECHECK_REASONS.extra)] : [];
  });
}

/** A plain-text record of the session, made in the browser. Fixed labels and plan titles only. */
export function recheckText(home: HouseholdHomeState, items: readonly RecheckItem[], day: string): string {
  const goals = RECHECK_GOAL_IDS.filter((goal) => (home.recheckGoals ?? []).includes(goal)).map((goal) => RECHECK_GOALS[goal]);
  return [
    "Recheck session",
    `Made in this browser on ${day}.`,
    `Looking at: ${goals.join(", ") || "nothing chosen"}.`,
    "",
    ...items.flatMap((entry) => [entry.title, entry.reason, entry.why, ""]),
    items.length ? "" : "Nothing in your plan needs a recheck for these choices.",
    "Marks you make on the plan page are kept in your action record in this browser.",
    "",
  ].join("\n");
}
