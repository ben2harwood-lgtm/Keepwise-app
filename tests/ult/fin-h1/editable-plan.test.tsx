import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseTaskAction } from "../../../contracts/task";
import { publicFacts } from "../../../lib/first-phone/plan";
import { EMPTY_PROGRESS } from "../../../lib/first-phone/progress";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { buildProgramme, type PhoneContext } from "../../../features/household-home/programme";
import {
  assignOwner, emptyHome, moveAction, readSlice, setConfirmedBy, setReview, toggleConfirmation, toggleSkipped,
  type HouseholdHomeState,
} from "../../../features/household-home/state";
import { HouseholdHomeView } from "../../../features/household-home/ui/home-view";
import type { ActionId } from "../../../features/household-home/journeys";

// Private synthetic household, dated 2026-12-05. Fixed choices only; no names or free text.
const day = "2026-12-05";
const phone: PhoneContext = { facts: publicFacts, consultations: getHouseholdConsultations(), choices: null, progress: EMPTY_PROGRESS };
const travel: HouseholdHomeState = { ...emptyHome(), event: "travel" };
const ids = (home: HouseholdHomeState, today: string | null = null) =>
  buildProgramme(home, phone, today).actions.map(({ task }) => task.id as ActionId);
const noop = () => {};
const render = (home: HouseholdHomeState, today: string | null = null, edits = true) => renderToStaticMarkup(<HouseholdHomeView
  home={home} programme={buildProgramme(home, phone, today)} ready message="" onEvent={noop} onFocus={noop} onToggle={noop}
  {...(edits ? { onSkip: noop, onMove: noop, onOwner: noop, onReview: noop, onCalendar: noop, onConfirmedBy: noop } : {})} />);

describe("KW001 editable programme", () => {
  it("sets an action aside without losing it, and puts it back", () => {
    expect(ids(travel)).toEqual(["screen-routine", "handover-sheet"]);
    const aside = toggleSkipped(travel, "screen-routine");
    const programme = buildProgramme(aside, phone);
    expect(programme.actions.map(({ task }) => task.id)).toEqual(["handover-sheet"]);
    expect(programme.setAside.map(({ task }) => task.id)).toEqual(["screen-routine"]);
    expect(programme.next?.task.id).toBe("handover-sheet");
    expect(render(aside)).toContain("Set aside for now");
    expect(render(aside)).toContain("Put back in the plan");
    expect(ids(toggleSkipped(aside, "screen-routine"))).toEqual(["screen-routine", "handover-sheet"]);
  });

  it("keeps a confirmation when its action is set aside", () => {
    const done = toggleSkipped(toggleConfirmation(travel, "screen-routine", day), "screen-routine");
    expect(buildProgramme(done, phone).records.map(({ id }) => id)).toEqual(["screen-routine"]);
  });

  it("lets the adult reorder actions, and their order beats the focus order", () => {
    const moved = moveAction(travel, ids(travel), "handover-sheet", -1);
    expect(ids(moved)).toEqual(["handover-sheet", "screen-routine"]);
    expect(moveAction(moved, ids(moved), "handover-sheet", -1)).toBe(moved);
    const withFocus = { ...moved, focus: "routines" as const };
    expect(ids(withFocus)[0]).toBe("handover-sheet");
    expect(buildProgramme(withFocus, phone).next?.task.id).toBe("handover-sheet");
  });

  it("different inputs still produce different, explained programmes, with the unsupported need visible", () => {
    const relative = buildProgramme({ ...emptyHome(), event: "support-relative" }, phone);
    expect(relative.actions.map(({ task }) => task.id)).not.toEqual(ids(travel));
    expect(relative.gap).toMatch(/cannot give a helper access/);
    expect(render({ ...emptyHome(), event: "support-relative" })).toContain(relative.gap!);
  });
});

describe("R1 maintain: who, review date and recheck", () => {
  it("assigns a fixed responsibility role, never a name, and carries it on the task", () => {
    const assigned = assignOwner(travel, "handover-sheet", "together");
    const task = buildProgramme(assigned, phone).actions.find(({ task }) => task.id === "handover-sheet")!.task;
    expect(task.ownerRole).toBe("together");
    expect(parseTaskAction(task)).toEqual(task);
    expect(readSlice({ ...assigned, assignments: [{ id: "handover-sheet", owner: "Grandma Jo" }] })).toBeNull();
    expect(assignOwner(assigned, "handover-sheet", null).assignments).toEqual([]);
  });

  it("brings a confirmed action back as a recheck once its review date arrives", () => {
    const done = setReview(toggleConfirmation(travel, "screen-routine", day), "screen-routine", "2027-01-05");
    const before = buildProgramme(done, phone, "2027-01-04");
    expect(before.actions[0].task).toMatchObject({ state: "marked-complete", reviewDate: "2027-01-05" });
    expect(before.next?.task.id).toBe("handover-sheet");
    const after = buildProgramme(done, phone, "2027-01-05");
    expect(after.actions[0].task.state).toBe("needs-recheck");
    expect(after.next?.task.id).toBe("screen-routine");
    expect(render(done, "2027-01-05")).toMatch(/Recheck this action: its review date was <time dateTime="2027-01-05">/);
    expect(parseTaskAction(after.actions[0].task)).toEqual(after.actions[0].task);
    expect(setReview(done, "screen-routine", "2027-02-30")).toBe(done);
    expect(setReview(done, "screen-routine", null).reviews).toEqual([]);
  });

  it("one press on a due recheck records a fresh confirmation and clears it", () => {
    const done = setReview(toggleConfirmation(travel, "screen-routine", day), "screen-routine", "2027-01-05");
    const rechecked = toggleConfirmation(done, "screen-routine", "2027-01-06");
    expect(rechecked.confirmations).toEqual([{ id: "screen-routine", day: "2027-01-06", contentVersion: expect.any(Number) }]);
    const programme = buildProgramme(rechecked, phone, "2027-01-06");
    expect(programme.actions[0].task.state).toBe("marked-complete");
    expect(programme.next?.task.id).toBe("handover-sheet");
    // Before the review date, a second press still undoes the confirmation.
    expect(toggleConfirmation(done, "screen-routine", "2027-01-04").confirmations).toEqual([]);
    // After a recheck, a further press undoes as usual.
    expect(toggleConfirmation(rechecked, "screen-routine", "2027-01-06").confirmations).toEqual([]);
  });

  it("offers a calendar file for a chosen review date", () => {
    const markup = render(setReview(travel, "screen-routine", "2027-01-05"));
    expect(markup).toContain('value="2027-01-05"');
    expect(markup).toContain("Download review date");
  });
});

describe("KW003 protection record: who and how, never automatic verification", () => {
  it("records which adult marked it complete, as reported, and still says it was marked, not checked", () => {
    const done = toggleConfirmation(travel, "screen-routine", day);
    expect(render(done)).toMatch(/Marked complete by you/);
    const other = setConfirmedBy(done, "screen-routine", "another-adult");
    expect(buildProgramme(other, phone).records[0]).toMatchObject({ by: "another-adult", day });
    const markup = render(other);
    expect(markup).toMatch(/Marked complete by another adult in your household, as you recorded it/);
    expect(markup).not.toMatch(/verified|observed by|technically checked|certified/i);
  });

  it("reads earlier saved slices unchanged and refuses anything outside fixed values", () => {
    const old = toggleConfirmation(travel, "screen-routine", day);
    expect(readSlice(JSON.parse(JSON.stringify(old)))).toEqual(old);
    const full = setConfirmedBy(setReview(assignOwner(moveAction(toggleSkipped(old, "handover-sheet"), ["screen-routine", "handover-sheet"], "handover-sheet", -1),
      "screen-routine", "carer"), "screen-routine", "2027-01-05"), "screen-routine", "another-adult");
    expect(readSlice(JSON.parse(JSON.stringify(full)))).toEqual(full);
    for (const edited of [
      { ...full, skipped: ["not-an-action"] },
      { ...full, skipped: ["handover-sheet", "handover-sheet"] },
      { ...full, order: ["screen-routine", "screen-routine"] },
      { ...full, reviews: [{ id: "screen-routine", day: "soon" }] },
      { ...full, reviews: [{ id: "screen-routine", day, note: "free text" }] },
      { ...full, confirmations: [{ ...full.confirmations[0], by: "Alex" }] },
      { ...full, assignments: [{ id: "screen-routine", owner: "adult" }, { id: "screen-routine", owner: "carer" }] },
    ]) expect(readSlice(edited)).toBeNull();
  });

  it("without edit handlers the view renders exactly the earlier controls", () => {
    const markup = render(toggleConfirmation(travel, "screen-routine", day), null, false);
    expect(markup).not.toContain("Change this action");
    expect(markup).not.toContain("Who did this?");
  });
});
