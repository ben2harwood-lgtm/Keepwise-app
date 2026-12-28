import { audienceLine } from "./match";
import type { ChangeEntry } from "./types";

/** Every fixed line on the family updates screens. Approved as one claim (owner KW-CHANGES/screen), so a change to any line closes them all. */
export const COPY = {
  heading: "What’s changed for your family",
  intro: "We match these changes to your household map in this browser. Nothing about your family is sent to us to do it. Anyone using this browser while you’re signed in can see which updates match your family and what you’ve marked.",
  none: "None of the changes below match the ages, apps and devices on your map.",
  empty: "There are no current changes to show.",
  noMap: "Add your family’s ages, apps and devices to see which changes matter to you.",
  openHousehold: "Open your household",
  unmatched: "We can’t match these to your household just now, so this is the full list.",
  checking: "Checking access to your household…",
  others: "Changes that don’t match your map",
  why: "Why you’re seeing this",
  changed: "What changed",
  planned: "What’s planned",
  means: "What it means for you",
  todo: "What to do",
  sources: "Official pages we checked",
  checkedOn: "checked",
  rechecking: "One of the official pages has changed since we checked it. We’re checking this advice again. Please wait before you follow it, and use the official pages below meanwhile.",
  done: "Done",
  notForUs: "Not for us",
  toCheckOne: "1 update to check",
  toCheck: "updates to check",
  guides: "How we keep guides current",
  dateChanged: "Changed on",
  dateAnnounced: "Announced on",
  datePlanned: "Planned for",
  law: "Law",
  app: "App",
  device: "Device",
  ai: "AI",
} as const;

const DATE_LABEL = { changed: COPY.dateChanged, announced: COPY.dateAnnounced, planned: COPY.datePlanned } as const;

export function dateLine({ state, date }: Pick<ChangeEntry, "state" | "date">): string {
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return `${DATE_LABEL[state]} ${day}`;
}

/**
 * What Ben approves for one change: its title is the claim's wording and these are its lines. They cover everything a
 * member reads, who is shown it and which pages it cites. The days its sources were checked and are next due are left
 * out, so a recheck that finds nothing new doesn't need a new approval.
 */
export function changeLines(entry: Pick<ChangeEntry, "kind" | "state" | "date" | "changed" | "means" | "todo" | "link" | "affects" | "sources">): string[] {
  return [COPY[entry.kind], dateLine(entry), entry.changed, entry.means, entry.todo, ...(entry.link ? [entry.link.label, entry.link.href] : []),
    audienceLine(entry.affects), ...entry.sources.flatMap((s) => [s.title, s.url])];
}
