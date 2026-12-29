/**
 * The "household-programmes" slice (Team 11, Tier 2: household data, Children's Code).
 *
 * - Kept in this browser only, inside the member slices record (lib/member/browser.ts), beside Team 3's household
 *   map. Nothing here is sent anywhere.
 * - Fixed choices only: a programme id, a person id from the map (or "home"), one pick from the map's own
 *   catalogue, the start day, and the day each step was marked done. No names, free text, birthdays or schools.
 * - The reader accepts only the exact shape below and rejects the whole record otherwise.
 * - Never writes the household-map or household-marks slices.
 */
import { list, oneOf, readRecord, validDay } from "../../contracts/primitives";
import { addDays, isPersonId, type HouseholdMap, type PersonId } from "../household/state";
import { PHASES, PROGRAMMES, PROGRAMME_IDS, fitsPerson, keepsRun, pickAllowed, type Context, type ProgrammeId, type ProgrammeStep } from "./catalogue";

import { PROGRAMMES_SLICE } from "./slice";
export { PROGRAMMES_SLICE };
/** Programmes kept, running and finished. Enough for a busy year; at the limit, the reader chooses one to remove. */
export const MAX_RUNS = 16;
/** Each slice is capped at 8,000 characters by the member record; stay inside it, as Team 3's slices do. */
export const MAX_PROGRAMMES_CHARS = 7800;

export type Who = PersonId | "home";
export type Run = {
  p: ProgrammeId;
  who: Who;
  /** A device, AI tool or console key, for programmes that ask. */
  pick?: string;
  /** The day it was started. */
  on: string;
  /** Step id to the day it was marked done. */
  done: Record<string, string>;
  /** The day it was finished or stopped. */
  end?: string;
};
export type StoredProgrammes = { version: 1; runs: Run[] };

const isWho = (value: unknown): value is Who => value === "home" || isPersonId(value);

function plainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readRun(value: unknown): Run | null {
  const run = readRecord<Run>(value, {
    p: oneOf(PROGRAMME_IDS),
    who: isWho,
    pick: (v) => typeof v === "string",
    on: validDay,
    done: plainObject,
    end: validDay,
  }, ["pick", "end"]);
  if (!run) return null;
  const programme = PROGRAMMES[run.p];
  if ((run.who === "home") !== Boolean(programme.household)) return null;
  if ((run.pick !== undefined) !== Boolean(programme.pick)) return null;
  if (run.pick !== undefined && !pickAllowed(run.p, run.pick)) return null;
  if (run.end !== undefined && run.end < run.on) return null;
  const keys = Reflect.ownKeys(run.done);
  if (keys.length > programme.stepIds.length) return null;
  for (const key of keys) {
    const property = Object.getOwnPropertyDescriptor(run.done, key);
    if (typeof key !== "string" || !programme.stepIds.includes(key) || !property?.enumerable || !("value" in property)) return null;
    if (!validDay(property.value) || property.value < run.on) return null;
  }
  return run;
}

/** The slice reader registered for the member record. Returns the canonical record or null. */
export function readProgrammes(value: unknown): StoredProgrammes | null {
  const stored = readRecord<StoredProgrammes>(value, {
    version: oneOf([1]),
    runs: list((entry) => readRun(entry) !== null, MAX_RUNS),
  });
  if (!stored) return null;
  // At most one running programme of each kind for each person, and never two runs started the same day.
  const open = stored.runs.filter((run) => run.end === undefined).map((run) => `${run.p}/${run.who}`);
  if (new Set(open).size !== open.length) return null;
  const ids = stored.runs.map((run) => `${run.p}/${run.who}/${run.on}`);
  if (new Set(ids).size !== ids.length) return null;
  return JSON.stringify(stored).length <= MAX_PROGRAMMES_CHARS ? stored : null;
}

/* ---------- Working with runs (pure; the UI stores the result through useMember) ---------- */

/**
 * Runs for people still on the map that the programme still belongs with (a child moving up an age band keeps theirs).
 * Runs for someone removed from the map are dropped, and so are runs whose person id now belongs to someone the
 * programme couldn't be for (a removed child's id reused for an adult). The household map also deletes a person's runs when they're removed (Team 3's save).
 */
export function forMap(stored: StoredProgrammes | null, map: HouseholdMap | null): Run[] {
  if (!stored || !map) return [];
  return stored.runs.filter((run) => {
    if (run.who === "home") return true;
    const person = map.people.find(({ id }) => id === run.who);
    return person !== undefined && keepsRun(PROGRAMMES[run.p], person);
  });
}

/** For the household map: delete a removed person's runs, so their progress can never pass to someone new. */
export function withoutPerson(stored: StoredProgrammes, who: PersonId): StoredProgrammes {
  const runs = stored.runs.filter((run) => run.who !== who);
  return runs.length === stored.runs.length ? stored : { version: 1, runs };
}

/**
 * What gets stored: runs for people removed from the map are deleted, so they don't count towards the limit or
 * re-attach to someone new who is given the same person id later.
 */
export function pruneRuns(stored: StoredProgrammes, map: HouseholdMap): StoredProgrammes {
  const runs = forMap(stored, map);
  return runs.length === stored.runs.length ? stored : { version: 1, runs };
}

export function context(map: HouseholdMap, run: Pick<Run, "who" | "pick">, viewer?: PersonId | null): Context {
  const person = run.who === "home" ? undefined : map.people.find(({ id }) => id === run.who);
  return { map, person, pick: run.pick, viewer };
}

export type StepStatus = "done" | "now" | "soon";
export interface RunStep extends ProgrammeStep { status: StepStatus; doneOn?: string; from: string }
export interface RunView {
  run: Run;
  steps: RunStep[];
  next: RunStep | null;
  done: number;
  total: number;
  finished: boolean;
}

/** A run's steps with what is done, what is for now, and what is for later (from its phase's day). */
export function viewRun(map: HouseholdMap, run: Run, today: string, viewer?: PersonId | null): RunView {
  const steps = PROGRAMMES[run.p].steps(context(map, run, viewer)).map((step): RunStep => {
    const from = addDays(run.on, PHASES[step.phase].offset);
    const doneOn = run.done[step.id];
    return { ...step, from, ...(doneOn ? { status: "done" as const, doneOn } : { status: from <= today ? "now" as const : "soon" as const }) };
  });
  const done = steps.filter((s) => s.status === "done").length;
  const next = steps.find((s) => s.status === "now") ?? steps.find((s) => s.status === "soon") ?? null;
  return { run, steps, next, done, total: steps.length, finished: run.end !== undefined };
}

export const EMPTY: StoredProgrammes = { version: 1, runs: [] };

/** A run finished today with marks, that starting again with another choice would overwrite. */
export function wouldReplace(stored: StoredProgrammes, p: ProgrammeId, who: Who, pick: string | undefined, today: string): boolean {
  return stored.runs.some((run) => run.p === p && run.who === who && run.on === today && run.end !== undefined
    && run.pick !== pick && Object.keys(run.done).length > 0);
}

/**
 * Start a programme. Returns the record unchanged when it can't be started (already running, not a fit, full, or it
 * would overwrite today's finished marks and `replace` isn't set).
 */
export function start(stored: StoredProgrammes, map: HouseholdMap, p: ProgrammeId, who: Who, pick: string | undefined, today: string, replace = false): StoredProgrammes {
  if (!validDay(today)) return stored;
  const programme = PROGRAMMES[p];
  if (programme.household ? who !== "home" : who === "home") return stored;
  if (who !== "home") {
    const person = map.people.find(({ id }) => id === who);
    if (!person || !fitsPerson(programme, person)) return stored;
  }
  if (programme.pick ? pick === undefined || !pickAllowed(p, pick) : pick !== undefined) return stored;
  if (stored.runs.some((run) => run.p === p && run.who === who && run.end === undefined)) return stored;
  // Started again on the day it was finished: carry on with the same run rather than keep two that look alike.
  const sameDay = stored.runs.find((run) => run.p === p && run.who === who && run.on === today);
  // Marks carry over only when it's the same device, tool or console; a different pick starts fresh, once confirmed.
  if (!replace && wouldReplace(stored, p, who, pick, today)) return stored;
  if (sameDay) return { version: 1, runs: stored.runs.map((run) => run === sameDay ? { p, who, ...(pick !== undefined ? { pick } : {}), on: today, done: run.pick === pick ? run.done : {} } : run) };
  const run: Run = { p, who, ...(pick !== undefined ? { pick } : {}), on: today, done: {} };
  // Never let go of a saved programme to make room: the reader removes one themselves.
  if (stored.runs.length >= MAX_RUNS) return stored;
  return { version: 1, runs: [...stored.runs, run] };
}

const sameRun = (a: Run, b: Pick<Run, "p" | "who" | "on">) => a.p === b.p && a.who === b.who && a.on === b.on;

export function markStep(stored: StoredProgrammes, target: Run, stepId: string, done: boolean, today: string): StoredProgrammes {
  if (!PROGRAMMES[target.p].stepIds.includes(stepId) || !validDay(today)) return stored;
  return {
    version: 1,
    runs: stored.runs.map((run) => {
      if (!sameRun(run, target)) return run;
      const next = { ...run.done };
      if (done) next[stepId] = today < run.on ? run.on : today; else delete next[stepId];
      return { ...run, done: next };
    }),
  };
}

/** Finish (or stop) a programme. It stays in the list as finished. */
export function finish(stored: StoredProgrammes, target: Run, today: string): StoredProgrammes {
  if (!validDay(today)) return stored;
  return { version: 1, runs: stored.runs.map((run) => sameRun(run, target) ? { ...run, end: today < run.on ? run.on : today } : run) };
}

/** Remove a programme and its marks from this browser. */
export function remove(stored: StoredProgrammes, target: Run): StoredProgrammes {
  return { version: 1, runs: stored.runs.filter((run) => !sameRun(run, target)) };
}
