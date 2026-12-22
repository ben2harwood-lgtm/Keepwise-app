import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ACTIVITY_IDS } from "../../lib/academy/activity-ids";
import { TRACKS } from "../../lib/academy/tracks";

it("lists every activity in every track, in order", () => {
  expect(ACTIVITY_IDS).toEqual(Object.fromEntries(TRACKS.map((t) => [t.id, t.activities.map((a) => a.id)])));
});

it.each(["lib/academy/progress.ts", "lib/academy/activity-ids.ts", "components/academy/AcademyProgress.tsx"])("%s does not load the lesson text", (file) => {
  expect(readFileSync(file, "utf8")).not.toMatch(/^import (?!type\b)[^;]*\/tracks/m);
});
