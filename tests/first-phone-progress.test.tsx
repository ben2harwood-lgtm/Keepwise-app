import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FirstPhonePackView } from "../components/FirstPhonePack";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FirstPhoneWalkthroughView, keysFor, readSavedProgress, saveProgress } from "../components/FirstPhoneWalkthrough";
import { apps, pairings, steps } from "../lib/first-phone/facts";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";
import {
  EMPTY_PROGRESS, PROGRESS_KEY, progressFor, setTick, withProgress, type Progress,
} from "../lib/first-phone/progress";
import { readBackup, restoreBackup } from "../lib/member/browser";
import { getMemberSchema } from "../lib/member/content";
import { parseBackupFile } from "../lib/member/state";

const facts = { apps, pairings, steps };
const day = "2026-12-12";
const plan = buildFirstPhonePlan({ ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: [] }, day);
const keys = keysFor(plan);
const complete: Progress = {
  version: 2, activeStage: "checkin", completed: Object.fromEntries(keys.map((key) => [key, day])),
};

function browser(original?: string) {
  const values = new Map<string, string>();
  if (original !== undefined) values.set(PROGRESS_KEY, original);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { values.set(key, value); }),
    removeItem: (key: string) => values.delete(key),
  };
  vi.stubGlobal("window", { localStorage: storage });
  return { ...storage, raw: () => storage.getItem(PROGRESS_KEY) };
}

afterEach(() => vi.unstubAllGlobals());

describe("first-phone plans in this browser", () => {
  it("starts a sibling with identical answers at zero and keeps all 21 of the first child's ticks", () => {
    browser();
    const start = readSavedProgress(facts, "iphone", true);
    expect(keys).toHaveLength(21);
    const first = saveProgress(start, withProgress(start.plans, "iphone", complete));
    saveProgress(first, { ...first.plans, child: 2 });
    const second = readSavedProgress(facts, "iphone");
    expect(second.plans.child).toBe(2);
    expect(progressFor(second.plans, "iphone")).toEqual(EMPTY_PROGRESS);
    const progress = progressFor(second.plans, "iphone");
    const view = renderToStaticMarkup(
      <FirstPhoneWalkthroughView plan={plan} progress={progress} child={second.plans.child} />,
    );
    expect(view).toMatch(/<option[^>]*selected[^>]*>Child 2<\/option>/);
    expect(view).toContain("0 of 21 marked complete");
    const pack = renderToStaticMarkup(
      <FirstPhonePackView plan={plan} progress={progress} child={second.plans.child} signpost="Help" />,
    );
    expect(pack).toContain("checklist for Child 2");
    expect(pack).not.toContain("Marked complete by you");
    const one = setTick(EMPTY_PROGRESS, keys[0], true, "2026-12-13");
    const edited = saveProgress(second, withProgress(second.plans, "iphone", one));
    saveProgress(edited, { ...edited.plans, child: 1 });
    expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(complete);
    expect(progressFor({ ...edited.plans, child: 2 }, "iphone")).toEqual(one);
  });

  it("keeps all eleven conversation ticks and the stage on their original platform", () => {
    browser();
    const start = readSavedProgress(facts, "iphone");
    saveProgress(start, withProgress(start.plans, "iphone", complete));
    const android = readSavedProgress(facts, "android");
    expect(keys.filter((key) => !key.startsWith("today:"))).toHaveLength(11);
    expect(progressFor(android.plans, "android")).toEqual(EMPTY_PROGRESS);
    const tick = setTick(EMPTY_PROGRESS, "agreement:come-to-me", true, "2026-12-13");
    saveProgress(android, withProgress(android.plans, "android", tick));
    const { plans } = readSavedProgress(facts, "iphone");
    expect(progressFor(plans, "iphone")).toEqual(complete);
    expect(progressFor(plans, "android")).toEqual(tick);
  });

  it("migrates once, splits mixed setup ticks and retains the original through edits and backup restore", () => {
    const original = { ...complete, completed: { ...complete.completed, "today:android-lock": day } };
    const store = browser(JSON.stringify(original));
    readSavedProgress(facts, "iphone"); // the pack is read-only
    expect(store.setItem).not.toHaveBeenCalled();
    readSavedProgress(facts, "iphone", true);
    const loaded = readSavedProgress(facts, "android", true);
    expect(store.setItem).toHaveBeenCalledTimes(1);
    expect(progressFor(loaded.plans, "iphone")).toEqual(complete);
    expect(progressFor(loaded.plans, "android").completed).toEqual({ "today:android-lock": day });
    const updated = saveProgress(loaded, withProgress(loaded.plans, "iphone", EMPTY_PROGRESS));
    const schema = getMemberSchema();
    const backup = readBackup(schema);
    const restored = parseBackupFile(JSON.stringify(backup), schema);
    store.removeItem(PROGRESS_KEY);
    restoreBackup(restored!, schema);
    const { plans } = readSavedProgress(facts, "iphone", true);
    expect(plans).toEqual(updated.plans);
    expect(plans.original).toEqual(original);
    expect(progressFor(plans, "iphone")).toEqual(EMPTY_PROGRESS);
  });

  it("honours July's saved device and does not invent dates or copy conversations onto another phone", () => {
    const original = { version: 1, device: "android", completed: ["today:real-age", "agreement:come-to-me"] };
    browser(JSON.stringify(original));
    const { plans } = readSavedProgress(facts, "iphone", true);
    expect(plans.original).toEqual(original);
    expect(progressFor(plans, "iphone")).toEqual(EMPTY_PROGRESS);
    expect(progressFor(plans, "android").completed).toEqual({
      "today:android-date-of-birth": null, "agreement:come-to-me": null,
    });
  });

  it("keeps the old bytes and usable progress if migration fails, and can retry", () => {
    const raw = JSON.stringify(complete, null, 2);
    const store = browser(raw);
    store.setItem.mockImplementationOnce(() => { throw new Error("quota"); });
    const failed = readSavedProgress(facts, "android", true);
    expect(failed.unsaved).toBe(true);
    expect(store.raw()).toBe(raw);
    expect(progressFor(failed.plans, "android")).toEqual(EMPTY_PROGRESS);
    expect(progressFor(failed.plans, "iphone")).toEqual(complete);
    expect(readSavedProgress(facts, "iphone", true).plans.original).toEqual(complete);
    expect(JSON.parse(store.raw()!).version).toBe(3);
  });

  it("leaves the whole saved record intact on a failed edit and retains the edit for retry", () => {
    const store = browser(JSON.stringify(complete));
    const before = readSavedProgress(facts, "iphone", true);
    store.setItem.mockImplementationOnce(() => { throw new Error("quota"); });
    const failed = saveProgress(before, withProgress(before.plans, "iphone", EMPTY_PROGRESS));
    expect(failed.unsaved).toBe(true);
    expect(store.raw()).toBe(before.raw);
    const view = renderToStaticMarkup(
      <FirstPhoneWalkthroughView plan={plan} progress={progressFor(failed.plans, "iphone")} unsaved={failed.unsaved} />,
    );
    expect(view).toContain('role="alert"');
    expect(view).not.toContain("Progress is saved");
    expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(complete);
    expect(saveProgress(failed, failed.plans).unsaved).toBeFalsy();
    expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(EMPTY_PROGRESS);
  });

  it("never overwrites an unreadable record or another tab's changes", () => {
    const store = browser();
    const before = readSavedProgress(facts, "iphone");
    for (const raw of ["{", '{"version":4}', JSON.stringify({ ...complete, name: "unexpected" })]) {
      store.setItem(PROGRESS_KEY, raw);
      expect(() => readSavedProgress(facts, "iphone", true)).toThrow();
      expect(saveProgress(before, before.plans).unsaved).toBe(true);
      expect(store.raw()).toBe(raw);
    }
  });

  it("rejects unrecognised child, platform, tick and recovery fields in backups", () => {
    browser(JSON.stringify(complete));
    const { plans } = readSavedProgress(facts, "iphone", true);
    const schema = getMemberSchema();
    const backup = readBackup(schema);
    for (const invalid of [
      { ...plans, child: "name" },
      { ...plans, completed: { "1:tablet": complete } },
      { ...plans, completed: { "1:android": complete } },
      { ...plans, completed: { "1:iphone": { ...complete, completed: { unknown: day } } } },
      { ...plans, original: { ...complete, notes: "unexpected" } },
    ]) expect(parseBackupFile(JSON.stringify({ ...backup, progress: invalid }), schema)).toBeNull();
  });
});

it("resumes at the first gap after reopening in another stage, without completing the gap", () => {
  browser();
  const start = readSavedProgress(facts, "iphone");
  const partial = setTick({ ...complete, activeStage: "checkin" }, keys[1], false, day);
  saveProgress(start, withProgress(start.plans, "iphone", partial));
  const reopened = readSavedProgress(facts, "iphone");
  const progress = progressFor(reopened.plans, "iphone");
  const onStage = vi.fn();
  const view = FirstPhoneWalkthroughView({ plan, progress, onStage });
  const html = renderToStaticMarkup(view);
  expect(html).toContain("20 of 21 marked complete");
  expect(html).toContain("Resume at " + plan.steps[1].title);
  expect(html).not.toContain("data-record");
  const resume = view.props.children.flatMap((c: React.ReactElement) => c?.props?.children)
    .find((c: React.ReactElement) => c?.props?.["data-resume"]);
  resume.props.onClick();
  expect(onStage).toHaveBeenCalledWith("today", "first-phone-today-iphone-family-group");
  expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(partial);
});
