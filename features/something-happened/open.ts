"use client";
import { peekRecord, type Slot } from "./browser";
import type { Problem } from "./key";
import { nextAccount, parseAccount } from "./logic/account";
import { nextBullying, parseBullying } from "./logic/bullying";
import { nextAction } from "./logic/path";
import { nextPhone, parsePhone } from "./logic/phone";
import { nextPicture, parsePicture, pictureAsks } from "./logic/picture";
import { parseRecord } from "./logic/record";
import type { Next } from "./logic/shared";
import { nextSpending, parseSpending } from "./logic/spending";

const read = <R>(parse: Slot<R>["parse"], next: (record: R, today: string) => Next<string, string>, asking?: (record: R) => boolean) => (problem: Problem, today: string) => {
  const found = peekRecord({ problem, parse });
  if (found.state !== "kept") return [];
  // A finished picture plan asks its questions again if it's opened, so what was kept with it says it's finished. Any other plan is
  // worked out from its answers, which reading it may have corrected. Everything still open counts, not only what comes
  // first: the soonest day may belong to something shown beside it.
  return found.plans.filter(({ done, record }) => !(done && asking?.(record))).map(({ record }) => next(record, today)).flatMap((step) => [step, ...(step.then ?? [])]);
};
const PATHS: [Problem, ReturnType<typeof read>][] = [
  ["money", read(parseRecord, nextAction)], ["phone", read(parsePhone, nextPhone)], ["account", read(parseAccount, nextAccount)],
  ["bullying", read(parseBullying, nextBullying)], ["picture", read(parsePicture, nextPicture, pictureAsks)], ["spending", read(parseSpending, nextSpending)],
];

/**
 * For the dashboard's one line: whether the signed-in adult has a kept plan that isn't finished, and the day of its
 * soonest next step. Null means that step is for now. It never says what the problem or the step is, because the
 * dashboard may be open in front of the child, or whoever it is about.
 */
export function openProblem(today: string): { on: string | null } | null {
  const days = PATHS.flatMap(([problem, next]) => next(problem, today))
    .filter((step) => step.id !== "finished")
    .map((step) => step.on && step.on > today ? step.on : null);
  if (!days.length) return null;
  return { on: days.includes(null) ? null : days.sort()[0] };
}
