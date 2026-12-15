/**
 * Puts a first-phone plan together from a set of facts and the four choices (KW-A2).
 * Pure: no network, no storage, and no clock other than the date passed in.
 *
 * This file imports no facts itself, so the free /plan page can run it in the browser on the
 * public facts only (see `publicFacts` in plan.ts) without the members' text being sent to it.
 */
import {
  AGE_BAND_LABELS,
  parseChoices,
  type AppId,
  type ChildPhone,
  type FirstPhoneChoices,
} from "./choices";
import type { AppFact, NotSaid, Pairing, SourceLink, Step } from "./facts";

/** Visitors see the question a check can answer, but not the instructions for running it. */
export type PublicStep = Omit<Step, "how" | "limit" | "check" | "help">;

export interface FactSet<S extends PublicStep = Step> {
  pairings: Pairing[];
  steps: Record<ChildPhone, S[]>;
  apps: AppFact[];
}

export interface PlanAppLine {
  id: AppId;
  name: string;
  minAge: number | null;
  /** Facts only: the maker's stated rule, then the age band chosen. Never a verdict. */
  line: string;
  conditions: string[];
  parentPages: SourceLink[];
  parentNote: string;
  notSaid: NotSaid | null;
  source: string;
  lastChecked: string;
}

export interface LaterStage {
  id: "agree-together" | "recheck-30-day";
  title: string;
  /** For the re-check: 30 days after the date passed in (YYYY-MM-DD), or null when none was passed. */
  date: string | null;
}

export interface PlanSources {
  label: string;
  urls: string[];
}

export interface FirstPhonePlan<S extends PublicStep = Step> {
  title: string;
  choices: FirstPhoneChoices;
  summary: string;
  /** Comes first, so a limit is seen before anything else. */
  pairing: Pairing;
  steps: S[];
  apps: PlanAppLine[];
  laterStages: LaterStage[];
  sources: PlanSources[];
  lastChecked: string;
}

export const PLAN_TITLE = "Before you hand it over";

/** Flag the route described by the step, without guessing what other equipment the parent has. */
export function stepRequirement(pairing: Pairing, id: string): string | null {
  if (id.endsWith("-charging-spot") || id === "iphone-date-of-birth") return null;
  if (pairing.childPhone === "iphone" && pairing.parentPhone !== "iphone") {
    return "Only follow these instructions if you can use your own iPhone for Family Sharing.";
  }
  if (id === "android-contacts" && pairing.parentPhone !== "android") {
    return "Only follow these instructions from a parent’s Android device.";
  }
  if (pairing.parentPhone === "none") {
    return "Only follow these instructions if you can use the Family Link app as a parent.";
  }
  return null;
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function parseDay(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return date.toISOString().slice(0, 10) === iso ? date : null;
}

/** "2026-11-11" to "11 November 2026". */
export function formatDay(iso: string): string {
  const date = parseDay(iso);
  if (!date) throw new Error("Not a date: use YYYY-MM-DD");
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/** "2026-11-14" plus 30 days is "2026-12-14". */
export function addDays(iso: string, days: number): string {
  const date = parseDay(iso);
  if (!date) throw new Error("Not a date: use YYYY-MM-DD");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function summaryFor(choices: FirstPhoneChoices): string {
  const child = choices.childPhone === "iphone" ? "an iPhone" : "an Android phone";
  const parent =
    choices.parentPhone === "iphone" ? "You use an iPhone."
    : choices.parentPhone === "android" ? "You use an Android phone."
    : "You don't have a smartphone.";
  return `For a child aged ${AGE_BAND_LABELS[choices.ageBand]} with ${child}. ${parent}`;
}

/**
 * The plan as data: the pairing note first, then the ordered steps for the child's phone, then one
 * line per chosen app, then the two later stages as headings. Anything but valid choices is rejected.
 * @param today optional YYYY-MM-DD; when given, the 30-day re-check carries its date.
 */
export function assemblePlan<S extends PublicStep>(
  facts: FactSet<S>,
  input: unknown,
  today?: string,
): FirstPhonePlan<S> {
  const choices = parseChoices(input);
  if (!choices) throw new Error("Invalid first-phone choices");
  const pairing = facts.pairings.find(
    (p) => p.parentPhone === choices.parentPhone && p.childPhone === choices.childPhone,
  );
  if (!pairing) throw new Error("No pairing for those phones");
  const steps = facts.steps[choices.childPhone];

  const apps: PlanAppLine[] = choices.apps.map((id) => {
    const app = facts.apps.find((a) => a.id === id);
    if (!app) throw new Error("No facts for that app");
    return {
      id,
      name: app.name,
      minAge: app.minAge,
      line: `${app.ageLine} Your age band is ${AGE_BAND_LABELS[choices.ageBand]}.`,
      conditions: app.conditions,
      parentPages: app.parentPages,
      parentNote: app.parentNote,
      notSaid: app.notSaid,
      source: app.source,
      lastChecked: app.lastChecked,
    };
  });

  const used = [pairing, ...steps, ...choices.apps.map((id) => facts.apps.find((a) => a.id === id)!)];
  const sources: PlanSources[] = used.map((fact) => ({
    label: "title" in fact ? fact.title : fact.name,
    urls: [fact.source, ...fact.otherSources.filter((u) => u !== fact.source)],
  }));

  return {
    title: PLAN_TITLE,
    choices,
    summary: summaryFor(choices),
    pairing,
    steps,
    apps,
    laterStages: [
      { id: "agree-together", title: "Agree together", date: null },
      { id: "recheck-30-day", title: "30-day re-check", date: today === undefined ? null : addDays(today, 30) },
    ],
    sources,
    lastChecked: used.map((f) => f.lastChecked).sort()[0],
  };
}
