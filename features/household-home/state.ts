import { integer, list, nullable, oneOf, readRecord, validDay } from "../../contracts/primitives";
import type { TaskAction } from "../../contracts/task";
import { ACTIONS, EVENTS, FOCUSES, type ActionId, type Focus, type LifeEvent } from "./journeys";
import { RECHECK_GOAL_IDS, type RecheckGoal } from "./recheck";

/** Who marked it complete, as the adult reports it. Never a name: a fixed role only. */
export const CONFIRMED_BY = { you: "you", "another-adult": "another adult in your household" } as const;
export type ConfirmedBy = keyof typeof CONFIRMED_BY;
type Confirmation = { id: ActionId; day: string; contentVersion: number; by?: ConfirmedBy };

/** Who is responsible for an action. Fixed roles from the task contract, never names. */
export const OWNERS = {
  adult: "You",
  carer: "Another adult in your household",
  "trusted-helper": "A trusted helper",
  together: "Together",
} as const satisfies Partial<Record<TaskAction["ownerRole"], string>>;
export type Owner = keyof typeof OWNERS;
type Assignment = { id: ActionId; owner: Owner };
type Review = { id: ActionId; day: string };

export type HouseholdHomeState = {
  version: 1;
  event: LifeEvent | null;
  focus: Focus | null;
  confirmations: Confirmation[];
  /** Actions the adult set aside ("not for us now"). They stay listed so they can be restored. */
  skipped?: ActionId[];
  /** The adult's own order. Actions not listed keep the suggested order after these. */
  order?: ActionId[];
  assignments?: Assignment[];
  /** Review dates. A confirmed action whose review date has arrived needs a recheck. */
  reviews?: Review[];
  /** What the adult chose to look at in the recheck session. */
  recheckGoals?: RecheckGoal[];
};

const lifeEvents = Object.keys(EVENTS) as LifeEvent[];
const focuses = Object.keys(FOCUSES) as Focus[];
const taskIds = Object.keys(ACTIONS) as ActionId[];

export function emptyHome(): HouseholdHomeState {
  return { version: 1, event: null, focus: null, confirmations: [] };
}

function readConfirmation(value: unknown): Confirmation | null {
  const confirmation = readRecord<Confirmation>(value, {
    id: oneOf(taskIds),
    day: validDay,
    contentVersion: integer(1, 100),
    by: oneOf(Object.keys(CONFIRMED_BY) as ConfirmedBy[]),
  }, ["by"]);
  return confirmation && confirmation.contentVersion <= ACTIONS[confirmation.id].version ? confirmation : null;
}

const owners = Object.keys(OWNERS) as Owner[];
const isAction = oneOf(taskIds);
const actionList = list(isAction, taskIds.length);
const isAssignment = (value: unknown) => readRecord<Assignment>(value, { id: isAction, owner: oneOf(owners) }) !== null;
const isReview = (value: unknown) => readRecord<Review>(value, { id: isAction, day: validDay }) !== null;
const unique = (ids: readonly string[]) => new Set(ids).size === ids.length;

/** Only this feature’s fixed choices, roles, dates and dated adult confirmations belong in its saved slice. */
export function readSlice(value: unknown): HouseholdHomeState | null {
  const home = readRecord<HouseholdHomeState>(value, {
    version: oneOf([1]),
    event: nullable(oneOf(lifeEvents)),
    focus: nullable(oneOf(focuses)),
    confirmations: list((entry) => readConfirmation(entry) !== null, taskIds.length),
    skipped: actionList,
    order: actionList,
    assignments: list(isAssignment, taskIds.length),
    reviews: list(isReview, taskIds.length),
    recheckGoals: list(oneOf(RECHECK_GOAL_IDS), RECHECK_GOAL_IDS.length),
  }, ["skipped", "order", "assignments", "reviews", "recheckGoals"]);
  if (!home) return null;
  return unique(home.confirmations.map(({ id }) => id)) && unique(home.skipped ?? []) && unique(home.order ?? [])
    && unique((home.assignments ?? []).map(({ id }) => id)) && unique((home.reviews ?? []).map(({ id }) => id))
    && unique(home.recheckGoals ?? [])
    ? home : null;
}

function without<T extends { id: ActionId }>(entries: readonly T[] | undefined, id: ActionId) {
  return (entries ?? []).filter((entry) => entry.id !== id);
}

/** Set an action aside, or restore it. Its record and confirmation are kept either way. */
export function toggleSkipped(home: HouseholdHomeState, id: ActionId): HouseholdHomeState {
  const skipped = home.skipped ?? [];
  return { ...home, skipped: skipped.includes(id) ? skipped.filter((item) => item !== id) : [...skipped, id] };
}

/** Move an action one place within the given visible order. */
export function moveAction(home: HouseholdHomeState, visible: readonly ActionId[], id: ActionId, by: -1 | 1): HouseholdHomeState {
  const order = [...visible];
  const from = order.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= order.length) return home;
  [order[from], order[to]] = [order[to], order[from]];
  return { ...home, order };
}

export function assignOwner(home: HouseholdHomeState, id: ActionId, owner: Owner | null): HouseholdHomeState {
  const assignments = without(home.assignments, id);
  return { ...home, assignments: owner ? [...assignments, { id, owner }] : assignments };
}

export function setReview(home: HouseholdHomeState, id: ActionId, day: string | null): HouseholdHomeState {
  if (day !== null && !validDay(day)) return home;
  const reviews = without(home.reviews, id);
  return { ...home, reviews: day ? [...reviews, { id, day }] : reviews };
}

/** Record who marked an existing confirmation complete. */
export function setConfirmedBy(home: HouseholdHomeState, id: ActionId, by: ConfirmedBy): HouseholdHomeState {
  return { ...home, confirmations: home.confirmations.map((item) => item.id === id ? { ...item, by } : item) };
}

/** True when the action's review date has arrived (by `today`) and the confirmation was made before it. */
export function reviewDue(home: HouseholdHomeState, id: ActionId, confirmedOn: string, today: string | null): boolean {
  const review = home.reviews?.find((item) => item.id === id)?.day ?? null;
  return today !== null && review !== null && review <= today && confirmedOn < review;
}

export function toggleConfirmation(home: HouseholdHomeState, id: ActionId, day: string): HouseholdHomeState {
  const remaining = home.confirmations.filter((item) => item.id !== id);
  const current = home.confirmations.find((confirmation) =>
    confirmation.id === id && confirmation.contentVersion === ACTIONS[id].version);
  // A current confirmation is undone by a second press, unless its review date has arrived:
  // then the press is the recheck, and records a fresh confirmation.
  if (current && !reviewDue(home, id, current.day, day)) {
    return { ...home, confirmations: remaining };
  }
  return validDay(day) ? {
    ...home,
    confirmations: [...remaining, { id, day, contentVersion: ACTIONS[id].version }],
  } : home;
}
