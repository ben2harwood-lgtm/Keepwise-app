import type { Workflow } from "../../contracts/workflow";

export interface WorkflowView {
  step: Workflow["steps"][number];
  selections: string[];
}

/** Replays authored choice IDs, so arbitrary step IDs cannot jump into a branch. */
export function viewWorkflow(workflow: Workflow, history: readonly string[]): WorkflowView | null {
  const steps = new Map(workflow.steps.map((step) => [step.id, step]));
  let step = steps.get(workflow.firstStepId);
  const selections: string[] = [];
  for (const choiceId of history) {
    const choice = step?.choices.find((option) => option.id === choiceId);
    if (!choice) return null;
    step = steps.get(choice.nextStepId);
    if (!step) return null;
    selections.push(choice.label);
  }
  return step ? { step, selections } : null;
}
