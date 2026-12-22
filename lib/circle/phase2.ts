// KW-CIRCLE2: Circle phase 2. Fixed keys only (no free text, names or child data). The same keys are
// written into supabase/migrations/kw_circle.sql; tests/circle2.test.ts keeps the two in step.
import { guestActions } from "./plan";

export const circle2Limits = { households: 4, adults: 8, inviteHours: 24, graceDays: 14, drillsPerAdult: 12 } as const;

/** Actions for the shared plan and each adult's own tasks. The first three are phase 1's. */
export const planActions = {
  ...guestActions,
  pause: "Agree to pause and check before sending money or codes.",
  updates: "Turn on automatic updates on your own phone.",
  "two-step": "Turn on two-step sign-in for your main email.",
} as const;
export type PlanAction = keyof typeof planActions;

/** Scheduled practice prompts. Shown on the adult's own Circle page on the date set. */
export const drillKinds = {
  "code-word": "Practise saying your family code word with someone in your Circle.",
  callback: "Practise hanging up and calling back on a number you already know.",
  pause: "Practise the pause: picture an urgent request for money, then stop and check.",
} as const;
export type DrillKind = keyof typeof drillKinds;

/** "I checked this": a name from this list and a date. Each adult sees only their own. */
export const checkNames = {
  "code-word": "Our family code word",
  "callback-number": "My call-back numbers",
  "phone-updates": "My phone’s updates",
  "email-sign-in": "My email’s sign-in settings",
  "bank-alerts": "My bank’s alert settings",
} as const;
export type CheckName = keyof typeof checkNames;

export const householdLabels = ["Household A", "Household B", "Household C", "Household D"] as const;

/** Statements about Circle. Each is a claim in content/claims/register.json (pending Ben). */
export const circle2Copy = {
  intro: "Up to 4 households and 8 adults share one family plan. Each adult joins with their own account.",
  ownOnly: "Each adult sees the shared plan, their own tasks and their own check-ins. Nobody sees another adult’s check-ins.",
  leave: "Any adult can leave at any time. It takes effect at once and nobody is told why.",
  counts: "Other adults see only how many adults and households are in the Circle.",
  noChildData: "Circle holds no child details, messages, photos or locations.",
  remindersOff: "Email reminders are off unless you switch them on for yourself.",
  grace: "When the paid period ends, the Circle stays readable for 14 days, then everything in it is deleted.",
  noMonitoring: "Circle does not monitor anyone. Check-ins are ticks you choose to record.",
  startRefused: "This account can’t start a Circle. Starting one needs your own current membership that renews. You can still join one by a personal link.",
} as const;

export type Seat = { seat: number; household: number; state: "joined"; tasks: PlanAction[] }
  | { seat: number; household: number; state: "pending"; until: string };
export type Circle2Member = {
  status: "member";
  role: "payer" | "adult";
  phase: "active" | "grace";
  closes?: string;
  seat: number;
  household: number;
  adults: number;
  households: number;
  shared: PlanAction[];
  tasks: PlanAction[];
  reminders: boolean;
  drills: { kind: DrillKind; due: string }[];
  checkins: { name: CheckName; on: string }[];
  seats?: Seat[];
  scheduled?: { id: string; seat: number; kind: DrillKind; due: string }[];
  invited?: number;
  token?: string;
};
/**
 * canStart: the database's own answer (kw_circle2_can_start) to whether this adult may start a Circle, so the page offers it
 * only when "create" would succeed. reason "not-eligible": a start was refused because the adult may not start one.
 */
export type Circle2State = { status: "none"; canStart?: true } | { status: "denied"; reason?: "not-eligible" }
  | { status: "unavailable" } | Circle2Member;

const has = (list: object, key: unknown) => typeof key === "string" && Object.prototype.hasOwnProperty.call(list, key);
const keyList = (list: object, value: unknown) => Array.isArray(value) && value.length <= Object.keys(list).length &&
  new Set(value).size === value.length && value.every(key => has(list, key));
const SEAT = /^[2-8]$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const HASH_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const fields = (value: object) => Object.keys(value).sort().join(",");

/** A UK calendar date, YYYY-MM-DD. */
export function ukDate(at = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(at);
}
const realDay = (value: string) => {
  const at = new Date(value + "T12:00:00Z");
  return !Number.isNaN(at.getTime()) && at.toISOString().slice(0, 10) === value;
};

/**
 * Checks one request from the page. Returns the database arguments, or null for anything else:
 * extra fields, unknown keys, free text, missing consent. The database checks every rule again.
 */
export type Circle2Request =
  | { action: "state" | "create" | "leave"; args: Record<string, never> }
  | { action: "invite"; args: { household: string }; mint: true }
  | { action: "reinvite"; args: { seat: string }; mint: true }
  | { action: "accept"; args: { token: string } }
  | { action: "cancel" | "remove"; args: { seat: string } }
  | { action: "plan"; args: { shared: PlanAction[] } }
  | { action: "tasks"; args: { seat?: string; self?: "true"; tasks: PlanAction[] } }
  | { action: "drill"; args: { seat?: string; self?: "true"; kind: DrillKind; due: string } }
  | { action: "undrill"; args: { id: string } }
  | { action: "reminders"; args: { on: boolean } }
  | { action: "checkin"; args: { name: CheckName } }
  | { action: "uncheck"; args: { name: CheckName; on: string } };

export function readCircle2Request(input: unknown): Circle2Request | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const v = input as Record<string, unknown>;
  const shape = fields(v);
  const target = (): { seat: string } | { self: "true" } | null =>
    typeof v.seat === "string" && SEAT.test(v.seat) && v.self === undefined ? { seat: v.seat }
      : v.self === true && v.seat === undefined ? { self: "true" } : null;
  switch (v.action) {
    case "state": case "leave":
      return shape === "action" ? { action: v.action, args: {} } : null;
    case "create":
      return shape === "action,consent" && v.consent === true ? { action: "create", args: {} } : null;
    case "invite":
      return shape === "action,consent,household" && v.consent === true && typeof v.household === "string" &&
        /^[1-4]$/.test(v.household) ? { action: "invite", args: { household: v.household }, mint: true } : null;
    case "reinvite":
      return shape === "action,consent,seat" && v.consent === true && typeof v.seat === "string" && SEAT.test(v.seat)
        ? { action: "reinvite", args: { seat: v.seat }, mint: true } : null;
    case "accept":
      return shape === "action,consent,token" && v.consent === true && typeof v.token === "string" && HASH_TOKEN.test(v.token)
        ? { action: "accept", args: { token: v.token } } : null;
    case "cancel": case "remove":
      return shape === "action,seat" && typeof v.seat === "string" && SEAT.test(v.seat) ? { action: v.action, args: { seat: v.seat } } : null;
    case "plan":
      return shape === "action,shared" && keyList(planActions, v.shared) ? { action: "plan", args: { shared: v.shared as PlanAction[] } } : null;
    case "tasks": {
      const who = target();
      return who && (shape === "action,seat,tasks" || shape === "action,self,tasks") && keyList(planActions, v.tasks)
        ? { action: "tasks", args: { ...who, tasks: v.tasks as PlanAction[] } } : null;
    }
    case "drill": {
      const who = target();
      return who && (shape === "action,due,kind,seat" || shape === "action,due,kind,self") && has(drillKinds, v.kind) &&
        typeof v.due === "string" && DAY.test(v.due) && realDay(v.due) && v.due >= ukDate()
        ? { action: "drill", args: { ...who, kind: v.kind as DrillKind, due: v.due } } : null;
    }
    case "undrill":
      return shape === "action,id" && typeof v.id === "string" && UUID.test(v.id) ? { action: "undrill", args: { id: v.id } } : null;
    case "reminders":
      return shape === "action,on" && typeof v.on === "boolean" ? { action: "reminders", args: { on: v.on } } : null;
    case "checkin":
      return shape === "action,name" && has(checkNames, v.name) ? { action: "checkin", args: { name: v.name as CheckName } } : null;
    case "uncheck":
      return shape === "action,name,on" && has(checkNames, v.name) && typeof v.on === "string" && DAY.test(v.on) && realDay(v.on)
        ? { action: "uncheck", args: { name: v.name as CheckName, on: v.on } } : null;
    default:
      return null;
  }
}
