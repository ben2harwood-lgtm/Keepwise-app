/**
 * Which agreed phone time applies on a given night (pure, so it is tested without a browser).
 * These are the household's own agreed times. KeepWise never reads or changes a device: the screen tells the adult
 * to set the same times in the phone's own controls (Downtime in Screen Time or Family Link).
 */
import { MODES, PHONES, type Mode } from "./catalogue";
import type { HouseholdMap, Person } from "./state";

export type Night = "school" | "weekend" | "holiday";
export const NIGHTS: Record<Night, string> = {
  school: "School nights",
  weekend: "Weekend nights",
  holiday: "Holiday nights",
};

/** The household's mode: absent means term time. */
export const modeOf = (map: Pick<HouseholdMap, "mode">): Mode => map.mode ?? "term";

/** The kind of night a local day ("YYYY-MM-DD") is, in this mode. Friday and Saturday nights are the weekend. */
export function nightOf(day: string, mode: Mode): Night {
  if (mode === "holiday") return "holiday";
  if (mode === "exams") return "school";
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return weekday === 5 || weekday === 6 ? "weekend" : "school";
}

/** The phone's own guide to set the agreed times, by the person's phone, if they have one. */
export function downtimeGuide(person: Person): { href: string; label: string } | null {
  const phone = person.devices.find((d) => PHONES.includes(d));
  if (!phone || (phone === "android-phone" && person.role !== "child")) return null;
  return phone === "iphone"
    ? { href: "/library/platforms/apple-screen-time", label: "Screen Time" }
    : { href: "/library/platforms/google-family-link", label: "Family Link" };
}

export const modeLabel = (mode: Mode) => MODES[mode];
