import { existsSync, readFileSync, readdirSync } from "node:fs";
import { ADVANCED_TRACKS } from "../../lib/academy/advanced";
import { TRACKS } from "../../lib/academy/tracks";

/** One page of the academy, the ages who see it and every line of its own wording. */
export interface Page { path: string; ages: readonly string[]; lines: string[] }

/** Fields that never reach the reader as words. */
const NOT_WORDS = new Set(["id", "kind", "outcome", "href", "pillar", "claim", "route", "band"]);

function words(value: unknown, key = ""): string[] {
  if (typeof value === "string") return NOT_WORDS.has(key) ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((entry) => words(entry, key));
  return value && typeof value === "object" ? Object.entries(value).flatMap(([name, entry]) => words(entry, name)) : [];
}

const SESSION_AGES: Record<string, readonly string[]> = {
  teens: ["13-14", "15-16", "17-18", "adults"], "ai-at-work": ["adults"], grandparent: ["adults"],
};

export function academyPages(): Page[] {
  return [
    ...TRACKS.flatMap((track) => [
      { path: `/library/academy/${track.id}`, ages: [track.id], lines: words({ ...track, activities: [] }) },
      ...track.activities.map((activity) => ({ path: `/library/academy/${track.id}/${activity.id}`, ages: [track.id], lines: words(activity) })),
    ]),
    ...ADVANCED_TRACKS.flatMap((track) => [
      { path: `/library/advanced/${track.id}`, ages: SESSION_AGES[track.id], lines: words({ ...track, sessions: [] }) },
      ...track.sessions.map((session) => ({ path: `/library/advanced/${track.id}/${session.id}`, ages: SESSION_AGES[track.id], lines: words(session) })),
    ]),
  ].map((page) => ({ ...page, lines: [...new Set(page.lines)] }));
}

/** Every line passed for an age group in docs/reviews/, word for word (rules: scripts/age-group-review.mjs). */
export function passedLines(folder = "docs/reviews"): Map<string, Set<string>> {
  const passed = new Map<string, Set<string>>();
  for (const file of existsSync(folder) ? readdirSync(folder) : []) {
    for (const line of readFileSync(`${folder}/${file}`, "utf8").split("\n")) {
      const found = /^- CLM-[\w-]+ approved for Academy ([\w, -]+): (.+)$/.exec(line);
      for (const age of found?.[1].split(", ") ?? []) passed.set(age, (passed.get(age) ?? new Set()).add(found![2]));
    }
  }
  return passed;
}

/** The lines on a page that some age who sees it has no review for. */
export const unreviewed = ({ ages, lines }: Page, passed: Map<string, Set<string>>) =>
  lines.filter((line) => !ages.every((age) => passed.get(age)?.has(line)));
