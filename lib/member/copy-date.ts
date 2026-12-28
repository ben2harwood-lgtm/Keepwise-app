import { validDay } from "../../contracts/primitives";
import { todayLocal } from "../first-phone/progress";
import { ACADEMY_SLICE } from "../academy/progress";
import { MARKS_SLICE, SLICE, readLogEntry, readMark } from "../household/state";
import { PROGRAMMES_SLICE } from "../programmes/state";
import type { MemberBackup } from "./state";

const days = (value: unknown): unknown[] => value && typeof value === "object" ? Object.values(value) : [];
const field = (value: unknown, key: string): unknown => value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined;

/**
 * Days on which something in a copy was already done: lessons marked complete, dated first-phone steps, the map's
 * making, check-ins, record entries and done marks, academy activities and programme steps. Never a day still to come
 * (set aside until, review on): those are plans, not changes (review of B03 F4, 25 Dec).
 */
function doneDays(backup: MemberBackup): unknown[] {
  const progress = backup.progress;
  const plans = progress.version === 3 ? Object.values(progress.completed) : [progress];
  const slices = backup.version === 2 ? backup.member.slices : {};
  const map = slices[SLICE];
  const marks = days(field(slices[MARKS_SLICE], "marks")).map(readMark);
  const runs = field(slices[PROGRAMMES_SLICE], "runs");
  return [
    ...Object.values(backup.member.lessons),
    ...plans.flatMap((plan) => Object.values(plan.completed)),
    field(map, "madeOn"),
    ...days(field(map, "checkIns")),
    ...days(field(map, "log")).map((entry) => readLogEntry(entry)?.day),
    ...marks.flatMap((mark) => [mark?.done?.day, mark?.reopen?.day]),
    ...days(field(slices[ACADEMY_SLICE], "done")),
    ...(Array.isArray(runs) ? runs.flatMap((run) => [field(run, "on"), field(run, "end"), ...days(field(run, "done"))]) : []),
  ];
}

/** The newest day something in the copy was done, up to today; null if none. */
function newestDone(backup: MemberBackup, today: string): string | null {
  let newest: string | null = null;
  for (const day of doneDays(backup)) {
    if (typeof day === "string" && validDay(day) && day <= today && (newest === null || day > newest)) newest = day;
  }
  return newest;
}

/**
 * True when this browser holds something done after the copy was saved, so restoring the copy would lose it (B03 F4).
 * A copy without a saved date is judged by the newest thing it records as done. With nothing done, it is not older.
 */
export function copyIsOlder(copy: MemberBackup, current: MemberBackup, today = todayLocal()): boolean {
  const saved = copy.savedOn && copy.savedOn <= today ? copy.savedOn : newestDone(copy, today);
  const changed = newestDone(current, today);
  return saved !== null && changed !== null && changed > saved;
}
