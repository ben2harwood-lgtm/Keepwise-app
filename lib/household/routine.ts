/**
 * Which agreed phone time applies on a given night (pure, so it is tested without a browser).
 * These are the household's own agreed times. KeepWise never reads or changes a device: the screen tells the adult
 * to set the same times in the phone's own controls (Downtime in Screen Time or Family Link).
 */
import { MODES, PHONES, type AwayTime, type Mode } from "./catalogue";
import type { HouseholdMap, Person } from "./state";

export type Night = "school" | "weekend" | "holiday";
export const NIGHTS: Record<Night, string> = {
  school: "School nights",
  weekend: "Weekend nights",
  holiday: "Holiday nights",
};
export const NIGHT_HINTS: Record<Night, string> = {
  school: "Sun to Thu",
  weekend: "Fri and Sat",
  holiday: "every night",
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

/** The person's agreed time for that kind of night, or undefined when nobody has chosen one. */
export function awayOn(person: Person, night: Night): AwayTime | undefined {
  if (night === "school") return person.away;
  return person.routine?.[night];
}

/** Tonight's time in words, for a tile or summary: "Phone away at 20:30", "Not decided yet", or undefined if unanswered. */
export function tonightWords(map: HouseholdMap, person: Person, today: string): string | undefined {
  const time = awayOn(person, nightOf(today, modeOf(map)));
  if (time === undefined) return undefined;
  return time === "not-decided" ? "Not decided yet" : `Phone away at ${time}`;
}

/** Whose routines the screen offers: children first, then the adults (grown-ups' rules too). Older relatives are left out. */
export function routinePeople(map: HouseholdMap): Person[] {
  const order = { child: 0, you: 1, adult: 2, older: 3 } as const;
  return map.people.filter((p) => p.role !== "older").sort((a, b) => order[a.role] - order[b.role]);
}

/** The phone's own guide to set the agreed times, by the person's phone, if they have one. */
export function downtimeGuide(person: Person): { href: string; label: string } | null {
  const phone = person.devices.find((d) => PHONES.includes(d));
  if (!phone) return null;
  return phone === "iphone"
    ? { href: "/library/platforms/apple-screen-time", label: "Set the same times in Downtime (Screen Time)" }
    : { href: "/library/platforms/google-family-link", label: "Set the same times in Downtime (Family Link)" };
}

export const modeLabel = (mode: Mode) => MODES[mode];
