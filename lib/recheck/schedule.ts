/**
 * KW-RECHECK: when the household's yearly re-check bundle is due. Pure, worked out from the dates the household map
 * already keeps (lib/household/state.ts: madeOn, a child's bandOn, a person's swapped) and this browser's small
 * re-check record below. No new personal data: the record holds the day of the last bundle, whether the adult stopped
 * the card, and for each child on the map the age band and device types it already lists, so a later change can be
 * told apart from a yearly "still right?" confirmation. It is removed with the household (lib/recheck/browser.ts).
 *
 * Days are "YYYY-MM-DD" strings on the adult's own calendar, added up in UTC, so a clock change (BST) never moves a
 * date. A bundle is never offered twice within RECHECK_WINDOW_DAYS of the last one.
 */
import { boolean, nullable, oneOf, readRecord, uniqueTextList, validDay } from "../../contracts/primitives";
import { AGE_BANDS, DEVICES, keys, type AgeBand, type DeviceId } from "../household/catalogue";
import { addDays, isPersonId, type PersonId, type StoredMap } from "../household/state";

export const RECHECK_WINDOW_DAYS = 30;
export type RecheckReason = "year" | "band" | "device";

export interface ChildSeen {
  band: AgeBand;
  devices: DeviceId[];
  /** The child's last phone replacement day when the bundle was finished (null if none). Lets a replacement later
   *  on completion day be told apart from one made before it. Absent in records written before this field. */
  swapped?: string | null;
}
export interface RecheckRecord {
  v: 1;
  /** The day the adult last finished a bundle, or null. */
  last: string | null;
  /** The adult turned the card off ("Stop these reminders"). */
  stopped: boolean;
  /** Each child's age band and device types when the last bundle was finished. */
  seen: Partial<Record<PersonId, ChildSeen>>;
}
export const EMPTY_RECORD: RecheckRecord = { v: 1, last: null, stopped: false, seen: {} };

const DEVICE_IDS = keys(DEVICES);

/** Same month and day `years` later. 29 February becomes 28 February in a year without one. */
export function anniversary(day: string, years: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const year = y + years;
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return `${String(year).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** Whole years from `from` to `to` (0 before the first anniversary, or if `to` is earlier). */
export function wholeYears(from: string, to: string): number {
  if (to < from) return 0;
  let years = Number(to.slice(0, 4)) - Number(from.slice(0, 4));
  while (years > 0 && anniversary(from, years) > to) years -= 1;
  return years;
}

export interface RecheckState {
  due: boolean;
  /** Why a bundle is (or will be, once the window passes) due. */
  reasons: RecheckReason[];
  /** While inside the window after the last bundle: the first day another can be offered. */
  waitUntil: string | null;
  /** The next yearly date after today. */
  nextYearlyOn: string;
}

export function recheckState(map: StoredMap, record: RecheckRecord | null, today: string): RecheckState {
  const r = record ?? EMPTY_RECORD;
  const years = wholeYears(map.madeOn, today);
  const nextYearlyOn = anniversary(map.madeOn, years + 1);
  if (r.stopped || !validDay(today) || today < map.madeOn) return { due: false, reasons: [], waitUntil: null, nextYearlyOn };
  const base = r.last && r.last > map.madeOn ? r.last : map.madeOn;
  const reasons: RecheckReason[] = [];
  if (years >= 1 && (r.last === null || r.last < anniversary(map.madeOn, years))) reasons.push("year");
  const children = map.people.filter((p) => p.role === "child");
  if (children.some((c) => {
    if (!c.ageBand || !c.bandOn || c.bandOn < base || c.bandOn > today) return false;
    const previousBand = r.seen[c.id]?.band;
    if (previousBand === c.ageBand) return false;
    // On completion day only a different recorded band proves a later change.
    return c.bandOn > base || (c.bandOn === r.last && previousBand !== undefined);
  })) {
    reasons.push("band");
  }
  // A phone replaced since the last bundle, or a device type the child didn't have then. On completion day a
  // replacement counts only if the record shows the child's replacement day changed after the bundle was finished.
  if (children.some((c) => (c.swapped && c.swapped <= today && (c.swapped > base ||
        (c.swapped === r.last && r.seen[c.id] !== undefined && "swapped" in r.seen[c.id]! && r.seen[c.id]!.swapped !== c.swapped))) ||
      (r.seen[c.id] && c.devices.some((d) => !r.seen[c.id]!.devices.includes(d))))) {
    reasons.push("device");
  }
  const waitUntil = r.last ? addDays(r.last, RECHECK_WINDOW_DAYS) : null;
  const waiting = waitUntil !== null && today < waitUntil;
  return { due: reasons.length > 0 && !waiting, reasons, waitUntil: waiting ? waitUntil : null, nextYearlyOn };
}

/** What the record holds once the adult finishes today's bundle. Finishing twice on one day changes nothing. */
export function finishRecheck(map: StoredMap, record: RecheckRecord | null, today: string): RecheckRecord {
  const seen: RecheckRecord["seen"] = {};
  for (const c of map.people) {
    if (c.role === "child" && c.ageBand) seen[c.id] = { band: c.ageBand, devices: [...c.devices].sort(), swapped: c.swapped ?? null };
  }
  return { v: 1, last: today, stopped: record?.stopped ?? false, seen };
}

export function setStopped(record: RecheckRecord | null, stopped: boolean): RecheckRecord {
  return { ...(record ?? EMPTY_RECORD), stopped };
}

/** Accepts only the exact shape above; anything else reads as no record. */
export function readRecheckRecord(value: unknown): RecheckRecord | null {
  return readRecord<RecheckRecord>(value, {
    v: (x: unknown) => x === 1,
    last: nullable(validDay),
    stopped: boolean,
    seen: isSeen,
  });
}

const isChild = (value: unknown) => readRecord<ChildSeen>(value, {
  band: oneOf(AGE_BANDS),
  devices: uniqueTextList(oneOf(DEVICE_IDS), DEVICE_IDS.length),
  swapped: nullable(validDay),
}, ["swapped"]) !== null;

function isSeen(value: unknown): boolean {
  if (typeof value !== "object" || value === null || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype) return false;
  const entries = Object.entries(value);
  return entries.length <= 20 && entries.every(([id, child]) => isPersonId(id) && isChild(child));
}
