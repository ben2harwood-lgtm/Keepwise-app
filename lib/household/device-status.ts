/**
 * Set-up status per device, read from the plan (pure). Nothing new is stored: each device's status is the status of
 * the settings check the plan already gives it, and its next look is that check's review date.
 */
import { CONSOLES, DEVICES, PHONES, type DeviceId } from "./catalogue";
import type { Plan, PlannedAction } from "./plan";
import type { Person } from "./state";

export type DeviceState = "checked" | "due" | "not-checked" | "set-aside";
export type DeviceStatus = { device: DeviceId; label: string; state: DeviceState; nextLook?: string };

/** The plan's settings check for a device, if the plan has one for it. */
function checkKey(person: Person, device: DeviceId): string | null {
  if (PHONES.includes(device)) return `phone:${person.id}`;
  if (device === "ipad" || device === "android-tablet") return `tablet:${person.id}`;
  if (CONSOLES.includes(device)) return `console:${person.id}`;
  if (device === "school-device") return `schooldev:${person.id}`;
  return null;
}

const stateOf = (action: PlannedAction): DeviceState =>
  action.status === "done" ? "checked" : action.status === "later" ? "set-aside" : action.status === "open" ? "not-checked" : "due";

/** One entry per device that has a settings check, in the person's own order. */
export function deviceStatuses(plan: Plan, person: Person): DeviceStatus[] {
  return person.devices.flatMap((device) => {
    const key = checkKey(person, device);
    const action = key && plan.actions.find((a) => a.key === key);
    if (!action) return [];
    const state = stateOf(action);
    return [{ device, label: DEVICES[device], state, ...(state === "checked" && action.reviewOn ? { nextLook: action.reviewOn } : {}) }];
  });
}

export const DEVICE_STATE_WORDS: Record<DeviceState, string> = {
  checked: "settings checked",
  due: "time to look again",
  "not-checked": "settings not checked yet",
  "set-aside": "set aside for now",
};
