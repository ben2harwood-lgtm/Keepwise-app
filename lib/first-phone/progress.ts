import { CHILD_PHONES, isMark, newMark, type ChildPhone } from "./choices";

/**
 * Set-up progress (KW-A3): which steps the parent has marked complete, and on what day.
 * Kept in this browser's localStorage only, under the July key so nobody loses July ticks.
 * Pure helpers: no network and no clock other than a passed-in date.
 */

export type StageId = "today" | "agreement" | "checkin";
export const STAGE_ORDER: StageId[] = ["today", "agreement", "checkin"];

/** The July key, kept so earlier ticks carry over. */
export const PROGRESS_KEY = "keepwise:first-phone:v1";

export interface Progress {
  version: 2;
  activeStage: StageId;
  /** Ticked step key to the day it was ticked (YYYY-MM-DD), or null for a July tick saved without a day. */
  completed: Record<string, string | null>;
}

export const EMPTY_PROGRESS: Progress = { version: 2, activeStage: "today", completed: {} };

// Numbered plans work even without a household map, and for siblings with identical answers.
export const CHILD_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type ChildNumber = (typeof CHILD_NUMBERS)[number];
export type JulyProgress = {
  version: 1;
  activeStage?: StageId;
  completed: string[];
  device?: ChildPhone;
  completedAt?: string;
};
export interface PhonePlans {
  version: 3;
  child: ChildNumber;
  completed: Record<string, Progress>;
  /** The validated pre-migration record, kept intact even after subsequent edits. */
  original?: JulyProgress | Progress;
}

/**
 * The stored record carries a random mark, which says nothing about the family. It stays until the ticks are cleared or
 * a file replaces them, so a tick meant for the earlier ones never lands in the new ones (Astra Q16 J01-2). Null on a
 * record from before the mark. It is never in a download.
 */
export function openRecord(raw: string): { made: string | null; saved: unknown } {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== "object" || value === null || Array.isArray(value) || !("made" in value)) return { made: null, saved: value };
  const { made, ...saved } = value;
  if (!isMark(made)) throw new Error("Unreadable first-phone progress");
  return { made, saved };
}
/** The record to store. Without `made` it starts a new one. */
export const sealRecord = (progress: PhonePlans | Progress | JulyProgress, made: string | null = newMark()): string =>
  JSON.stringify({ ...progress, ...(made !== null && { made }) });

export function planKey(child: ChildNumber, phone: ChildPhone): string {
  return `${child}:${phone}`;
}

export function progressFor(plans: PhonePlans, phone: ChildPhone): Progress {
  return plans.completed[planKey(plans.child, phone)] ?? EMPTY_PROGRESS;
}

export function withProgress(plans: PhonePlans, phone: ChildPhone, progress: Progress): PhonePlans {
  return { ...plans, completed: { ...plans.completed, [planKey(plans.child, phone)]: progress } };
}

/** Legacy records had only one child. Split mixed set-up ticks by phone, assigning conversations once. */
export function migrateProgress(original: JulyProgress | Progress, phone: ChildPhone): PhonePlans {
  const progress = original.version === 1 ? parseProgress(JSON.stringify(original)) : original;
  const ticks = Object.entries(progress.completed);
  const devices = CHILD_PHONES.filter((p) => ticks.some(([key]) => key.startsWith(`today:${p}-`)));
  const device = original.version === 1 ? original.device : undefined;
  const owner = device ?? (devices.length === 1 ? devices[0] : phone);
  const plans: PhonePlans = { version: 3, child: 1, completed: {}, original };
  for (const platform of CHILD_PHONES) {
    const completed = Object.fromEntries(ticks.filter(([key]) => {
      const setup = CHILD_PHONES.find((p) => key.startsWith(`today:${p}-`));
      return (setup ?? owner) === platform;
    }));
    if (platform === owner || Object.keys(completed).length) {
      plans.completed[planKey(1, platform)] = {
        version: 2, activeStage: platform === owner ? progress.activeStage : "today", completed,
      };
    }
  }
  return plans;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function taskKey(stageId: StageId, taskId: string): string {
  return `${stageId}:${taskId}`;
}

function stage(value: unknown): StageId {
  return STAGE_ORDER.includes(value as StageId) ? (value as StageId) : "today";
}

/**
 * July set-up task ids to today's step ids, for the child's phone July saved (`device`). Only one-to-one
 * matches are mapped. July's "content-location" covered two of today's steps, so it is left as it was.
 */
const JULY_SETUP: Record<string, (device: "iphone" | "android") => string | null> = {
  "real-age": (d) => `${d}-date-of-birth`,
  "device-controls-iphone": (d) => (d === "iphone" ? "iphone-family-group" : null),
  "device-controls-android": (d) => (d === "android" ? "android-family-link" : null),
  approvals: (d) => `${d}-approvals`,
  downtime: (d) => `${d}-quiet-period`,
  "apps-together": (d) => `${d}-apps-together`,
  "charging-home": (d) => `${d}-charging-spot`,
};

/** Fixed keys a July set-up can leave behind if it has no one-to-one match. */
export function isJulySetupKey(key: string): boolean {
  return key === "today:content-location"
    || (key.startsWith("today:") && Object.prototype.hasOwnProperty.call(JULY_SETUP, key.slice(6)));
}

function julyKey(key: string, device: unknown): string {
  if (!key.startsWith("today:") || (device !== "iphone" && device !== "android")) return key;
  const mapped = Object.prototype.hasOwnProperty.call(JULY_SETUP, key.slice(6)) ? JULY_SETUP[key.slice(6)](device) : null;
  return mapped ? taskKey("today", mapped) : key;
}

/**
 * Reads what is saved. A July (version 1) record is carried forward: its ticks are kept, with no day,
 * because July saved no day per tick, and July set-up ids become today's step ids where the match is
 * one-to-one. Anything unreadable gives empty progress.
 */
export function parseProgress(raw: string | null): Progress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const saved = JSON.parse(raw) as Record<string, unknown>;
    if (saved?.version === 1 && Array.isArray(saved.completed)) {
      const completed: Record<string, string | null> = {};
      for (const key of saved.completed) if (typeof key === "string") completed[julyKey(key, saved.device)] = null;
      return { version: 2, activeStage: stage(saved.activeStage), completed };
    }
    if (saved?.version === 2 && saved.completed && typeof saved.completed === "object" && !Array.isArray(saved.completed)) {
      const completed: Record<string, string | null> = {};
      for (const [key, day] of Object.entries(saved.completed as Record<string, unknown>)) {
        if (day === null || (typeof day === "string" && DAY.test(day))) completed[key] = day;
      }
      return { version: 2, activeStage: stage(saved.activeStage), completed };
    }
  } catch {
    // Unreadable progress is treated as none.
  }
  return EMPTY_PROGRESS;
}

/** Ticks (with the day) or unticks one step. Other saved ticks, shown or not, are kept. */
export function setTick(progress: Progress, key: string, ticked: boolean, today: string): Progress {
  const completed = { ...progress.completed };
  if (ticked) completed[key] = today;
  else delete completed[key];
  return { ...progress, completed };
}

/** The latest day among the given ticked keys, or null when none of them has a day. */
export function latestDay(progress: Progress, keys: string[]): string | null {
  const days = keys.map((k) => progress.completed[k]).filter((d): d is string => typeof d === "string");
  return days.length === 0 ? null : days.sort()[days.length - 1];
}

/** Today on this device, as YYYY-MM-DD. */
export function todayLocal(): string {
  const now = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}
