/** What to do next, for one child and for the whole family. */
import { buildPlan, type PlanStep, type StepId } from "./plan";
import type { Rules } from "./rules";
import type { Child, PlanState } from "./state";

export const isDone = (child: Child, step: StepId) => child.done.some((mark) => mark.step === step);

/** The earliest step not yet marked, across every child with an age chosen. */
export function nextForFamily(state: PlanState, today: string, rules: Rules, wanted: (step: PlanStep) => boolean = () => true): { step: PlanStep; index: number } | undefined {
  return state.children
    .flatMap((child, index) => child.age
      ? buildPlan(child.age, child.apps, today, rules).steps.filter((step) => !isDone(child, step.id) && wanted(step)).map((step) => ({ step, index })) : [])
    .sort((a, b) => a.step.day.localeCompare(b.step.day))[0];
}

/**
 * Other children who still have this same step to do, by position. Same means the same words, so a parent never marks
 * advice they haven't read. Ofcom's list is one list for everyone, whatever each child's version says.
 */
export function sameStepFor(state: PlanState, index: number, step: PlanStep, today: string, rules: Rules): number[] {
  return state.children.flatMap((child, i) => {
    if (i === index || !child.age || isDone(child, step.id)) return [];
    const theirs = buildPlan(child.age, child.apps, today, rules).steps.find(({ id }) => id === step.id);
    return theirs && (step.id === "list" || JSON.stringify(theirs) === JSON.stringify(step)) ? [i] : [];
  });
}
