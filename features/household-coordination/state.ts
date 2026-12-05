import { integer, list, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import { TASK_OWNER_ROLES, type TaskAction } from "../../contracts/task";
import type { MemberState } from "../../lib/member/state";

export const coordinationSlug = "household-coordination";
export const ruleIds = ["ask-for-help", "agree-apps", "ask-before-paying", "charging-place", "adults-listen", "adults-explain"] as const;
export const reasons = ["first-agreement", "routine-change", "review", "correction"] as const;
export const taskIds = ["review-settings", "try-routine", "talk-about-requests", "plan-next-review"] as const;
export const taskStates = ["not-started", "in-progress", "marked-complete", "needs-recheck"] as const;
export type RuleId = (typeof ruleIds)[number];
type Reason = (typeof reasons)[number];
type TaskId = (typeof taskIds)[number];

type Decision = {
  version: number;
  day: string;
  reason: Reason | "undo";
  rules: RuleId[];
};
export type BoardTask = Pick<TaskAction, "ownerRole" | "reviewDate"> & {
  id: TaskId;
  state: (typeof taskStates)[number];
  completedOn: string | null;
};
type Review = {
  scheduledFor: string;
  step: number;
  status: "scheduled" | "in-progress" | "skipped" | "completed";
  completedOn: string | null;
};
export type Coordination = {
  revision: number;
  history: Decision[];
  tasks: BoardTask[];
  review: Review | null;
};

export const freshCoordination = (): Coordination => ({ revision: 0, history: [], tasks: [], review: null });
export const initialRules: readonly RuleId[] = ["ask-for-help", "adults-listen", "adults-explain"];
export const maxDecisions = 24;
const hasAdultCommitment = (rules: readonly RuleId[]) => rules.includes("adults-listen") || rules.includes("adults-explain");
const sameRules = (a: readonly RuleId[], b: readonly RuleId[]) => a.length === b.length && a.every((id) => b.includes(id));

function readDecision(input: unknown) {
  return readRecord<Decision>(input, {
    version: integer(1, maxDecisions),
    day: validDay,
    reason: oneOf([...reasons, "undo"]),
    rules: uniqueTextList(oneOf(ruleIds), ruleIds.length, 1),
  });
}

function readTask(input: unknown) {
  const task = readRecord<BoardTask>(input, {
    id: oneOf(taskIds),
    ownerRole: oneOf(TASK_OWNER_ROLES),
    state: oneOf(taskStates),
    reviewDate: nullable(validDay),
    completedOn: nullable(validDay),
  });
  return task && (task.state === "marked-complete") === (task.completedOn !== null) ? task : null;
}

function readReview(input: unknown) {
  const review = readRecord<Review>(input, {
    scheduledFor: validDay,
    step: integer(0, 3),
    status: oneOf(["scheduled", "in-progress", "skipped", "completed"]),
    completedOn: nullable(validDay),
  });
  if (!review) return null;
  if (review.status === "completed") return review.step === 3 && review.completedOn ? review : null;
  if (review.completedOn || review.status === "scheduled" && review.step !== 0) return null;
  return review;
}

export function readSlice(input: unknown): Coordination | null {
  const value = readRecord<Coordination>(input, {
    revision: integer(0, 2_147_483_647),
    history: list((entry) => readDecision(entry) !== null, maxDecisions),
    tasks: list((entry) => readTask(entry) !== null, taskIds.length),
    review: nullable((entry) => readReview(entry) !== null),
  });
  if (!value || value.revision < value.history.length || new Set(value.tasks.map((task) => task.id)).size !== value.tasks.length) return null;
  const validHistory = value.history.every((entry, index) =>
    entry.version === index + 1 && hasAdultCommitment(entry.rules)
    && (entry.reason !== "undo" || index >= 2 && sameRules(entry.rules, value.history[index - 2].rules)));
  return validHistory ? value : null;
}

export type CoordinationAction =
  | { type: "accept"; reason: Reason; rules: RuleId[] }
  | { type: "undo" }
  | { type: "task"; id: TaskId; ownerRole: BoardTask["ownerRole"]; state: BoardTask["state"]; reviewDate: string | null }
  | { type: "schedule"; date: string }
  | { type: "begin" | "next" | "skip" | "clear" };

function edit(current: Coordination, action: CoordinationAction, day: string): Coordination {
  switch (action.type) {
    case "accept":
      return { ...current, history: [...current.history, {
        version: current.history.length + 1, day, reason: action.reason, rules: [...action.rules],
      }] };
    case "undo": {
      const previous = current.history[current.history.length - 2];
      if (!previous) throw new Error("No earlier agreement");
      return { ...current, history: [...current.history, {
        version: current.history.length + 1, day, reason: "undo", rules: [...previous.rules],
      }] };
    }
    case "task": {
      const { id, ownerRole, state, reviewDate } = action;
      const prior = current.tasks.find((task) => task.id === id);
      const priorDate = prior?.ownerRole === ownerRole ? prior.completedOn : null;
      const completedOn = state === "marked-complete" ? priorDate ?? day : null;
      return { ...current, tasks: [...current.tasks.filter((task) => task.id !== id), { id, ownerRole, state, reviewDate, completedOn }] };
    }
    case "schedule":
      return { ...current, review: current.review && current.review.status !== "completed"
        ? { ...current.review, scheduledFor: action.date }
        : { scheduledFor: action.date, step: 0, status: "scheduled", completedOn: null } };
    case "begin":
      if (!current.review || current.review.status === "completed") throw new Error("No open review");
      return { ...current, review: { ...current.review, status: "in-progress" } };
    case "next": {
      const review = current.review;
      if (!review || review.status !== "in-progress") throw new Error("Review is paused");
      return {
        ...current,
        review: review.step === 3
          ? { ...review, status: "completed", completedOn: day }
          : { ...review, step: review.step + 1 },
      };
    }
    case "skip":
      if (!current.review || current.review.status === "completed") throw new Error("No open review");
      return { ...current, review: { ...current.review, status: "skipped" } };
    case "clear":
      return freshCoordination();
  }
}

export function reviseMemberCoordination(
  member: MemberState, expectedRevision: number, action: CoordinationAction, day: string,
): MemberState {
  if (member.version !== 2 || !validDay(day)) throw new Error("Unsupported coordination save");
  const saved = member.slices[coordinationSlug];
  const current = saved === undefined ? freshCoordination() : readSlice(saved);
  if (!current) throw new Error("Invalid saved coordination");
  if (current.revision !== expectedRevision) throw new Error("Coordination changed in another view");
  const next = readSlice({ ...edit(current, action, day), revision: current.revision + 1 });
  if (!next) throw new Error("Invalid coordination change");
  return { ...member, slices: { ...member.slices, [coordinationSlug]: next } };
}
