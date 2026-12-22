import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { lessonFromHash } from "../../../components/MemberCourse";
import { manifest } from "../../../features/household-home/manifest";
import { isFirstRun, startPlan } from "../../../features/household-home/first-run";
import { buildProgramme, type PhoneContext } from "../../../features/household-home/programme";
import { RECHECK_REASONS, recheckSession, recheckText, toggleGoal } from "../../../features/household-home/recheck";
import { emptyHome, readSlice, setReview, toggleConfirmation, type HouseholdHomeState } from "../../../features/household-home/state";
import { HouseholdHomeView } from "../../../features/household-home/ui/home-view";
import { existsSync } from "node:fs";
import { publicFacts } from "../../../lib/first-phone/plan";
import { EMPTY_PROGRESS } from "../../../lib/first-phone/progress";

// Synthetic household, fixed choices only, dated 2026-12-21.
const phone: PhoneContext = { facts: publicFacts, consultations: [], choices: null, progress: EMPTY_PROGRESS };
const noop = () => {};
const render = (home: HouseholdHomeState, today: string | null = "2026-12-21") => renderToStaticMarkup(<HouseholdHomeView
  home={home} programme={buildProgramme(home, phone, today)} ready message="" today={today}
  onEvent={noop} onFocus={noop} onToggle={noop} onStart={noop} onGoal={noop} />);

describe("household-home first run (folded from first-session)", () => {
  it("opens on the first run only when nothing is chosen or recorded", () => {
    expect(isFirstRun(emptyHome())).toBe(true);
    const html = render(emptyHome());
    expect(html).toContain("Start your family plan");
    expect(html).toContain("Make my plan");
    expect(html).not.toContain("Plan your next step");
    expect(html).toContain("Where a young person is involved, an adult runs it with them.");
    const started = render({ ...emptyHome(), event: "travel" });
    expect(started).toContain("Plan your next step");
    expect(started).not.toContain("Start your family plan");
    expect(started).not.toContain("<legend");
  });

  it("starts the plan with the first action's owner and optional review date", () => {
    const home = startPlan(null, "secondary-school", "together", "2027-01-10")!;
    expect(home).toMatchObject({ event: "secondary-school", assignments: [{ id: "school-week", owner: "together" }],
      reviews: [{ id: "school-week", day: "2027-01-10" }] });
    expect(readSlice(home)).toEqual(home);
    expect(startPlan(null, "travel", "adult", null)).toMatchObject({ event: "travel", assignments: [{ id: "screen-routine", owner: "adult" }] });
    expect(startPlan(null, "travel", "adult", null)?.reviews).toBeUndefined();
    expect(startPlan(null, "moon", "adult", null)).toBeNull();
    expect(startPlan(null, "travel", "child", null)).toBeNull();
    expect(startPlan(null, "travel", "adult", "tomorrow")).toBeNull();
  });
});

describe("household-home recheck session (folded from household-maintenance)", () => {
  const travel: HouseholdHomeState = { ...emptyHome(), event: "travel" };

  it("keeps chosen goals in the plan slice and rejects unknown ones", () => {
    const home = toggleGoal(toggleGoal(travel, "permissions"), "due");
    expect(home.recheckGoals).toEqual(["permissions", "due"]);
    expect(readSlice(home)).toEqual(home);
    expect(toggleGoal(home, "due").recheckGoals).toEqual(["permissions"]);
    expect(readSlice({ ...home, recheckGoals: ["alerts"] })).toBeNull();
    expect(readSlice({ ...home, recheckGoals: ["due", "due"] })).toBeNull();
  });

  it("gives one plan action per goal and a due recheck once its review date arrives", () => {
    let home = toggleGoal(toggleGoal(travel, "notifications"), "permissions");
    let items = recheckSession(home, buildProgramme(home, phone, "2026-12-21"));
    expect(items.map(({ goal, id, reason }) => [goal, id, reason])).toEqual([
      ["notifications", "screen-routine", RECHECK_REASONS.open],
      ["permissions", "app-decision", RECHECK_REASONS.extra],
    ]);
    home = setReview(toggleConfirmation(toggleGoal(travel, "due"), "screen-routine", "2026-12-01"), "screen-routine", "2026-12-20");
    items = recheckSession(home, buildProgramme(home, phone, "2026-12-21"));
    expect(items).toMatchObject([{ goal: "due", id: "screen-routine", reason: RECHECK_REASONS.due }]);
    expect(recheckSession(home, buildProgramme(home, phone, "2026-12-19"))).toEqual([]);
  });

  it("marks completion through the plan's own action record", () => {
    const home = toggleGoal(travel, "notifications");
    const done = toggleConfirmation(home, "screen-routine", "2026-12-21");
    expect(buildProgramme(done, phone).records.map(({ id }) => id)).toEqual(["screen-routine"]);
    expect(recheckSession(done, buildProgramme(done, phone)).map(({ id }) => id)).toEqual(["chat-boundaries"]);
  });

  it("renders the session with readable checkboxes and a local text record", () => {
    const home = toggleGoal(travel, "notifications");
    const html = render(home);
    expect(html).toContain("Recheck session");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('download="recheck-session-2026-12-21.txt"');
    const text = recheckText(home, recheckSession(home, buildProgramme(home, phone)), "2026-12-21");
    expect(text).toContain("Looking at: Notifications and group chats.");
    expect(text).toContain("Write down a routine for the week");
    expect(render(home, null)).not.toContain("download=");
  });
});

describe("household-home manifest", () => {
  it("stays adult-only, draft and dark, and cites existing source records", () => {
    expect(manifest).toMatchObject({ audience: ["adult"], reviewStatus: "draft", release: "dark" });
    expect(manifest.sourceIds.length).toBeGreaterThan(0);
    for (const id of manifest.sourceIds) expect(existsSync(`content/sources/household-independence/${id}.json`)).toBe(true);
  });
});

describe("course lesson links (library-search)", () => {
  it("reads only a lesson fragment within the course", () => {
    expect(lessonFromHash("#lesson-3", 5)).toBe(2);
    expect(lessonFromHash("#lesson-1", 5)).toBe(0);
    expect(lessonFromHash("#lesson-6", 5)).toBeNull();
    expect(lessonFromHash("#lesson-0", 5)).toBeNull();
    expect(lessonFromHash("#main", 5)).toBeNull();
    expect(lessonFromHash("", 5)).toBeNull();
  });
});
