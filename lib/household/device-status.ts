/**
 * Set-up status per device, read from the plan (pure). Nothing new is stored: each device's status is the status of
 * the settings check the plan already gives it, and its next look is that check's review date.
 */
import { CONSOLES, DEVICES, PHONES, type DeviceId } from "./catalogue";
import type { Plan, PlannedAction } from "./plan";
import type { Person } from "./state";

export type DeviceState = "checked" | "due" | "not-checked" | "set-aside";
export type DeviceStatus = { device: DeviceId; label: string; state: DeviceState; marked?: string; nextLook?: string };

const isTablet = (d: DeviceId) => d === "ipad" || d === "android-tablet";
/**
 * The plan's settings check for a device, if the plan has one for it. The phone and tablet checks each cover the
 * person's first device of that kind only (lib/household/plan.ts), so a second phone or tablet has no status yet.
 */
function checkKey(person: Person, device: DeviceId): string | null {
  if (PHONES.includes(device)) return person.devices.find((d) => PHONES.includes(d)) === device ? `phone:${person.id}` : null;
  if (isTablet(device)) return person.devices.find(isTablet) === device ? `tablet:${person.id}` : null;
  if (CONSOLES.includes(device)) return `console:${person.id}`;
  if (device === "school-device") return `schooldev:${person.id}`;
  return null;
}

const stateOf = (action: PlannedAction): DeviceState =>
  action.status === "done" ? "checked" : action.status === "later" ? "set-aside" : action.status === "open" ? "not-checked" : "due";

/** One row per phone or tablet, and one shared assertion for the console group. */
export function deviceStatuses(plan: Plan, person: Person): DeviceStatus[] {
  const consoles = person.devices.filter(d => CONSOLES.includes(d));
  return person.devices.flatMap((device): DeviceStatus[] => {
    const key = checkKey(person, device);
    const action = key && plan.actions.find((a) => a.key === key);
    if (!action) return [];
    const group = CONSOLES.includes(device);
    if (group && device !== consoles[0]) return [];
    const label = group && consoles.length > 1 ? `Consoles · ${consoles.map(d => DEVICES[d]).join(", ")}` : DEVICES[device];
    return [{ device, label, state: stateOf(action), marked: action.doneOn, nextLook: action.reviewOn }];
  });
}

export function uncoveredDevices(plan: Plan, person: Person) {
  return person.devices.filter(device => {
    const key = checkKey(person, device);
    return !key || !plan.actions.some(a => a.key === key);
  });
}

/** Count physical devices needing attention, not display rows. The console group is a single
 * row/check but represents each of its consoles; uncovered secondary phones/tablets still count. */
export function devicesNeedingCheck(plan: Plan, person: Person): number {
  const consoles = person.devices.filter(d => CONSOLES.includes(d)).length;
  return uncoveredDevices(plan, person).length + deviceStatuses(plan, person).reduce((count, status) => {
    if (status.state !== "due" && status.state !== "not-checked") return count;
    return count + (CONSOLES.includes(status.device) ? consoles : 1);
  }, 0);
}

export const DEVICE_STATE_WORDS: Record<DeviceState, string> = {
  checked: "Marked done on",
  due: "time to look again",
  "not-checked": "No check recorded",
  "set-aside": "set aside for now",
};
