import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../../contracts/capability";
import { parseTaskAction } from "../../../contracts/task";
import { assemblePlan } from "../../../lib/first-phone/assemble";
import { publicFacts } from "../../../lib/first-phone/plan";
import { EMPTY_PROGRESS, setTick, taskKey } from "../../../lib/first-phone/progress";
import { getConversations, getCourses, getMemberSchema, getTools } from "../../../lib/member/content";
import { getHouseholdConsultations } from "../../../lib/member/changes";
import { emptyBackup, parseBackupFile } from "../../../lib/member/state";
import { EVENTS, FOCUSES, type LifeEvent } from "../../../features/household-home/journeys";
import { manifest } from "../../../features/household-home/manifest";
import { buildProgramme, type PhoneContext } from "../../../features/household-home/programme";
import { emptyHome, readSlice, toggleConfirmation, type HouseholdHomeState } from "../../../features/household-home/state";
import { HouseholdHomeView } from "../../../features/household-home/ui/home-view";

const day = "2026-11-27";
const phone: PhoneContext = {
  facts: publicFacts, consultations: getHouseholdConsultations(), choices: null, progress: EMPTY_PROGRESS,
};
const choice: PhoneContext["choices"] = {
  ageBand: "11-12", parentPhone: "android", childPhone: "iphone", apps: ["youtube"],
};
function forEvent(event: LifeEvent, patch?: Partial<HouseholdHomeState>) {
  return { ...emptyHome(), event, ...patch };
}

describe("dark family programme", () => {
  it("registers one strict manifest and leaves an empty plan before a choice", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(manifest).toMatchObject({ id: "KW001", slug: "household-home", reviewStatus: "draft", release: "dark" });
    expect(buildProgramme(emptyHome(), phone)).toMatchObject({ actions: [], next: null, records: [] });
  });

  it("assembles different life events out of existing courses, tools and practice", () => {
    const courses = new Set(getCourses().map(({ id }) => id));
    const tools = new Set(getTools().map(({ id }) => id));
    const practices = new Set(getConversations().map(({ id }) => id));
    const firstActions = new Set<string>();
    for (const event of Object.keys(EVENTS) as LifeEvent[]) {
      const result = buildProgramme(forEvent(event), phone);
      expect(result.next?.why).toBeTruthy();
      firstActions.add(result.next!.task.id);
      expect(practices.has(result.practiceHref!.split("/").at(-1)!)).toBe(true);
      for (const item of result.actions) {
        expect(parseTaskAction(item.task)).toEqual(item.task);
        const [, , section, id] = item.href.split("/");
        if (section === "courses") expect(courses.has(id)).toBe(true);
        else if (section === "tools") expect(tools.has(id)).toBe(true);
        else if (section === "practice") expect(practices.has(id)).toBe(true);
        else expect(item.href).toBe("/start");
      }
    }
    expect(firstActions.size).toBe(Object.keys(EVENTS).length);
    expect(buildProgramme(forEvent("travel"), phone).gap).toMatch(/destination-specific/i);
  });

  it("makes an explicit priority the first useful action and retains confirmed progress across events", () => {
    const initial = forEvent("new-device");
    expect(buildProgramme(initial, phone).next?.task.id).toBe("device-decision");
    const priority = { ...initial, focus: "privacy" as const };
    expect(buildProgramme(priority, phone).next?.task.id).toBe("photo-privacy");
    const complete = toggleConfirmation(priority, "photo-privacy", day);
    const next = buildProgramme(complete, phone);
    expect(next.next?.task.id).toBe("device-decision");
    expect(next.actions[0].task).toMatchObject({ state: "marked-complete", outputs: [{ kind: "adult-confirmation" }] });
    expect(next.records).toEqual([{
      day, title: "Agree who can see shared photos", id: "photo-privacy",
      content: "Plan item privacy-photos-and-digital-footprints · revision 1", current: true,
    }]);
    expect(buildProgramme({ ...complete, event: "university" }, phone).records).toEqual(next.records);
    expect(toggleConfirmation(complete, "photo-privacy", day).confirmations).toEqual([]);
  });

  it("opens the real matching first-phone step and reads existing dated ticks without writing", () => {
    const plan = assemblePlan(publicFacts, choice);
    const key = taskKey("today", plan.steps[0].id);
    const progress = setTick(EMPTY_PROGRESS, key, true, day);
    const initial = forEvent("first-phone");
    expect(buildProgramme(initial, phone).next?.href).toBe("/start");
    const assembled = buildProgramme(initial, { ...phone, progress, choices: choice });
    expect(assembled.next?.href).toBe(`/library/first-phone#first-phone-today-${plan.steps[1].id}`);
    expect(assembled.next?.localId).toBeUndefined();
    expect(assembled.records).toEqual([{
      id: key, title: plan.steps[0].title, day, content: "First-phone walkthrough", current: true,
    }]);
    expect(assembled.consultation?.consultedOn).toBeTruthy();
    const oldTick = { ...progress, completed: { [key]: null } };
    expect(buildProgramme(initial, { ...phone, progress: oldTick, choices: choice }).records[0].day).toBeNull();
    expect(initial.confirmations).toEqual([]);
  });
});

describe("bounded local state and evidence language", () => {
  it("accepts only finite choices, known action IDs, versions and actual dates", () => {
    const valid = toggleConfirmation(forEvent("travel", { focus: "routines" }), "screen-routine", day);
    expect(readSlice(readSlice(valid))).toEqual(valid);
    for (const event of ["school-name", "travel somewhere", "", 3, {}, []]) {
      expect(readSlice({ ...valid, event })).toBeNull();
    }
    for (const focus of ["school", "A fictional child", "", true]) {
      expect(readSlice({ ...valid, focus })).toBeNull();
    }
    for (const edited of [
      { ...valid, childName: "Fictional" },
      { ...valid, confirmations: [{ id: "private-data", day, contentVersion: 1 }] },
      { ...valid, confirmations: [{ id: "screen-routine", day: "2026-02-30", contentVersion: 1 }] },
      { ...valid, confirmations: [{ id: "screen-routine", day, contentVersion: 2 }] },
      { ...valid, confirmations: [...valid.confirmations, ...valid.confirmations] },
      { ...valid, confirmations: [{ ...valid.confirmations[0], outcome: "observed" }] },
    ]) expect(readSlice(edited)).toBeNull();
    expect(Object.keys(FOCUSES)).toHaveLength(4);
  });

  it("can round trip the opt-in S2 slice without carrying any text from the guides or practice", () => {
    const schema = { ...getMemberSchema(), sliceReaders: { "household-home": readSlice } };
    const backup = emptyBackup(schema);
    if (backup.version !== 2) throw new Error("Expected an opted-in backup");
    backup.member.slices["household-home"] = toggleConfirmation(forEvent("travel"), "screen-routine", day);
    const file = JSON.stringify(backup);
    expect(parseBackupFile(file, schema)).toEqual(backup);
    expect(file).not.toContain("Write down a routine");
    expect(parseBackupFile(file, getMemberSchema())).toBeNull();
  });

  it("renders a dated adult mark, keeps fixture text off the real record and keeps help paths open", () => {
    const home = toggleConfirmation(forEvent("travel"), "screen-routine", day);
    const markup = renderToStaticMarkup(<HouseholdHomeView
      home={home} programme={buildProgramme(home, phone)} ready message=""
      onEvent={() => {}} onFocus={() => {}} onToggle={() => {}}
    />);
    expect(markup).toMatch(/Marked complete by you on <time dateTime="2026-11-27">27 November 2026<\/time>/);
    expect(markup).not.toMatch(/Fictional test fixture|fictional observation/i);
    expect(markup).toContain('href="/library/tools"');
    expect(markup).toContain('href="/library/tools/caregiver-sheet"');
    expect(markup).not.toMatch(/verified|certified|family safe/i);
  });
});
