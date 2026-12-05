import { id, list, nullable, oneOf, readRecord, validDay, versionRefs, type VersionRef } from "./primitives";

export const TASK_STATES = [
  "not-started", "in-progress", "marked-complete", "observation-recorded", "needs-recheck", "unsupported",
] as const;

export const TASK_OWNER_ROLES = ["adult", "parent", "carer", "trusted-helper", "together"] as const;

export interface TaskOutputRef {
  kind: "printable" | "learning-result" | "adult-confirmation" | "evidence-receipt";
  id: string;
}

export interface TaskAction {
  id: string;
  ownerRole: (typeof TASK_OWNER_ROLES)[number];
  content: VersionRef[];
  state: (typeof TASK_STATES)[number];
  dueDate: string | null;
  reviewDate: string | null;
  outputs: TaskOutputRef[];
}

export function parseTaskOutputRef(value: unknown): TaskOutputRef | null {
  return readRecord<TaskOutputRef>(value, {
    kind: oneOf(["printable", "learning-result", "adult-confirmation", "evidence-receipt"]),
    id,
  });
}

export function parseTaskAction(value: unknown): TaskAction | null {
  const task = readRecord<TaskAction>(value, {
    id,
    ownerRole: oneOf(TASK_OWNER_ROLES),
    content: versionRefs(30, 1),
    state: oneOf(TASK_STATES),
    dueDate: nullable(validDay),
    reviewDate: nullable(validDay),
    outputs: list((entry) => parseTaskOutputRef(entry) !== null, 24),
  });
  if (!task) return null;
  const observed = task.outputs.some((output) => output.kind === "evidence-receipt");
  if (task.state === "observation-recorded" && !observed) return null;
  if (observed && task.state !== "observation-recorded" && task.state !== "needs-recheck") return null;
  return new Set(task.outputs.map(({ kind, id }) => `${kind}/${id}`)).size === task.outputs.length ? task : null;
}
