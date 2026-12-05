import { validDay } from "../../contracts/primitives";

export const taskChoices = [
  ["official-guidance", "Read the official guidance"],
  ["official-contact", "Find the provider’s official contact route"],
  ["recheck", "Recheck account access and activity"],
] as const;

export type TaskId = (typeof taskChoices)[number][0];
export type PracticeTasks = Partial<Record<TaskId, { date: string; complete: boolean }>>;

export function updateTask(tasks: PracticeTasks, id: TaskId, change: { date: string } | { complete: boolean }): PracticeTasks {
  const task = tasks[id];
  if (!task || ("date" in change && change.date !== "" && !validDay(change.date))) return tasks;
  return { ...tasks, [id]: { ...task, ...change } };
}
