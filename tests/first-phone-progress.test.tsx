import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FirstPhonePackView } from "../components/FirstPhonePack";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FirstPhoneWalkthroughView, allKeys, keysFor } from "../components/FirstPhoneWalkthrough";
import { apps, pairings, steps } from "../lib/first-phone/facts";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";
import {
  EMPTY_PROGRESS, PROGRESS_KEY, progressFor, setTick, withProgress, type PhonePlans, type Progress,
} from "../lib/first-phone/progress";
import { answersAreFor, answersFor, readAnswers, setAnswers } from "../lib/first-phone/browser";
import { ProgressCleared, answersBelong, changeProgress, readSavedProgress as read, type Known } from "../lib/member/first-phone";
import { readBackup, restoreBackup } from "../lib/member/browser";
import { getMemberSchema } from "../lib/member/content";
import { parseBackupFile } from "../lib/member/state";

const facts = { apps, pairings, steps };
const readSavedProgress = (_facts: typeof facts, phone: "iphone" | "android") => read(allKeys(facts), phone);
/** Makes one change, from a page that has seen the record as it is now, and gives the saved record back. */
const change = async (phone: "iphone" | "android", edit: (plans: PhonePlans) => PhonePlans) => (await changeProgress(allKeys(facts), phone, [edit], readSavedProgress(facts, phone).known)).plans;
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
  // One at a time, in turn, as a browser's own locks work.
  let turn: Promise<unknown> = Promise.resolve();
  vi.stubGlobal("navigator", { locks: { request: (_name: string, work: () => unknown) => (turn = turn.catch(() => null).then(work)) } });
  return { ...storage, raw: () => storage.getItem(PROGRESS_KEY) };
}

afterEach(() => vi.unstubAllGlobals());

describe("first-phone plans in this browser", () => {
  it("starts a sibling with identical answers at zero and keeps all 21 of the first child's ticks", async () => {
    browser();
    expect(keys).toHaveLength(21);
    await change("iphone", (plans) => withProgress(plans, "iphone", complete));
    await change("iphone", (plans) => ({ ...plans, child: 2 }));
    const second = readSavedProgress(facts, "iphone");
    expect(second.plans.child).toBe(2);
    const progress = progressFor(second.plans, "iphone");
    expect(progress).toEqual(EMPTY_PROGRESS);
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
    const edited = await change("iphone", (plans) => withProgress(plans, "iphone", one));
    await change("iphone", (plans) => ({ ...plans, child: 1 }));
    expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(complete);
    expect(progressFor({ ...edited, child: 2 }, "iphone")).toEqual(one);
  });

  it("keeps all eleven conversation ticks and the stage on their original platform", async () => {
    browser();
    await change("iphone", (plans) => withProgress(plans, "iphone", complete));
    const android = readSavedProgress(facts, "android");
    expect(keys.filter((key) => !key.startsWith("today:"))).toHaveLength(11);
    expect(progressFor(android.plans, "android")).toEqual(EMPTY_PROGRESS);
    const tick = setTick(EMPTY_PROGRESS, "agreement:come-to-me", true, "2026-12-13");
    await change("android", (plans) => withProgress(plans, "android", tick));
    const { plans } = readSavedProgress(facts, "iphone");
    expect(progressFor(plans, "iphone")).toEqual(complete);
    expect(progressFor(plans, "android")).toEqual(tick);
  });

  it("never puts a late tick into ticks saved after a clear or a restore (Q16 J01-2, J01-4)", async () => {
    const store = browser();
    const tick = (plans: PhonePlans) => withProgress(plans, "iphone", complete);
    const save = (known: Known) => changeProgress(allKeys(facts), "iphone", [tick], known);
    const { known } = await save(false);
    // A page that saw no ticks can't add to ticks that are there now (Astra roll-72 Q02 J01-1), and names nobody first.
    const first = vi.fn();
    const held = store.raw();
    await expect(changeProgress(allKeys(facts), "iphone", [tick], false, first)).rejects.toBeInstanceOf(ProgressCleared);
    expect(first).not.toHaveBeenCalled();
    expect(store.raw()).toBe(held);
    expect(known).toMatch(/^[0-9a-f]{16}$/);
    expect(readSavedProgress(facts, "iphone").known).toBe(known);
    // Another tab's ticks in the same record keep it the same record.
    await change("android", (plans) => plans);
    expect((await save(known)).known).toBe(known);
    // Cleared, then started again, or a file restored: another record, even with the same ticks in it.
    const schema = getMemberSchema();
    const file = readBackup(schema);
    expect(JSON.stringify(file)).not.toContain(known);
    const replacements = [() => { store.removeItem(PROGRESS_KEY); return change("iphone", (plans) => plans); }, () => restoreBackup(file, schema)];
    for (const replace of replacements) {
      await replace();
      const now = store.raw();
      await expect(save(known)).rejects.toBeInstanceOf(ProgressCleared);
      expect(store.raw()).toBe(now);
    }
    // Ticks from before the marks stay without one, so their successors differ too.
    const old = browser(JSON.stringify(complete));
    expect((await save(true)).known).toBe(true);
    old.removeItem(PROGRESS_KEY);
    await change("iphone", (plans) => plans);
    await expect(save(true)).rejects.toBeInstanceOf(ProgressCleared);
  });

  it("migrates once, splits mixed setup ticks and retains the original through edits and backup restore", async () => {
    const original = { ...complete, completed: { ...complete.completed, "today:android-lock": day } };
    const store = browser(JSON.stringify(original));
    expect(readSavedProgress(facts, "iphone").older).toBe(true);
    expect(store.setItem).not.toHaveBeenCalled();
    await change("iphone", (plans) => plans);
    const loaded = readSavedProgress(facts, "android");
    expect(loaded.older).toBe(false);
    expect(progressFor(loaded.plans, "iphone")).toEqual(complete);
    expect(progressFor(loaded.plans, "android").completed).toEqual({ "today:android-lock": day });
    const updated = await change("iphone", (plans) => withProgress(plans, "iphone", EMPTY_PROGRESS));
    const schema = getMemberSchema();
    const backup = readBackup(schema);
    const restored = parseBackupFile(JSON.stringify(backup), schema);
    store.removeItem(PROGRESS_KEY);
    restoreBackup(restored!, schema);
    const { plans } = readSavedProgress(facts, "iphone");
    expect(plans).toEqual(updated);
    expect(plans.original).toEqual(original);
    expect(progressFor(plans, "iphone")).toEqual(EMPTY_PROGRESS);
  });

  it("honours July's saved device and does not invent dates or copy conversations onto another phone", () => {
    const original = { version: 1, device: "android", completed: ["today:real-age", "agreement:come-to-me"] };
    browser(JSON.stringify(original));
    const { plans } = readSavedProgress(facts, "iphone");
    expect(plans.original).toEqual(original);
    expect(progressFor(plans, "iphone")).toEqual(EMPTY_PROGRESS);
    expect(progressFor(plans, "android").completed).toEqual({
      "today:android-date-of-birth": null, "agreement:come-to-me": null,
    });
  });

  it("leaves the whole saved record intact when a change can't be written, and can try again", async () => {
    const store = browser(JSON.stringify(complete));
    const before = store.raw();
    const clear = (plans: PhonePlans) => withProgress(plans, "iphone", EMPTY_PROGRESS);
    store.setItem.mockImplementationOnce(() => { throw new Error("quota"); });
    await expect(change("iphone", clear)).rejects.toThrow("quota");
    expect(store.raw()).toBe(before);
    const view = renderToStaticMarkup(<FirstPhoneWalkthroughView plan={plan} progress={EMPTY_PROGRESS} unsaved="failed" />);
    expect(view).toContain('role="alert"');
    expect(view).not.toContain("Progress is saved");
    await change("iphone", clear);
    expect(progressFor(readSavedProgress(facts, "iphone").plans, "iphone")).toEqual(EMPTY_PROGRESS);
  });

  it("never overwrites an unreadable record, an empty one included", async () => {
    const store = browser();
    for (const raw of ["", "{", '{"version":4}', JSON.stringify({ ...complete, name: "unexpected" })]) {
      store.setItem(PROGRESS_KEY, raw);
      expect(() => readSavedProgress(facts, "iphone")).toThrow();
      await expect(change("iphone", (plans) => plans)).rejects.toThrow();
      expect(store.raw()).toBe(raw);
    }
  });

  it("keeps both tabs' ticks when they save together, and saves nothing without a lock (Astra R38 J01-2)", async () => {
    const store = browser();
    const ticked = (key: string) => (plans: PhonePlans) =>
      withProgress(plans, "iphone", setTick(progressFor(plans, "iphone"), key, true, day));
    await change("iphone", ticked(keys[0]));
    await Promise.all(keys.slice(1).map((key) => change("iphone", ticked(key))));
    expect(Object.keys(progressFor(readSavedProgress(facts, "iphone").plans, "iphone").completed).sort()).toEqual([...keys].sort());
    const before = store.raw();
    vi.stubGlobal("navigator", {});
    await expect(change("iphone", (plans) => ({ ...plans, child: 3 }))).rejects.toThrow("two tabs");
    expect(store.raw()).toBe(before);
  });

  it("never uses one child's answers with another child's ticks until an adult says so (Astra R38 J01-1)", async () => {
    const { choices } = plan;
    for (const keep of [true, false]) {
      browser();
      setAnswers(null);
      setAnswers(choices, keep);
      // Nothing to mix up yet: one child, no ticks.
      expect(answersBelong(readSavedProgress(facts, "iphone").plans, choices)).toBe(true);
      expect(answersAreFor(1, choices)).toBe("saved");
      const second = await change("iphone", (plans) => ({ ...withProgress(plans, "iphone", complete), child: 2 }));
      expect(answersBelong(second, choices)).toBe(false);
      answersAreFor(2, choices);
      expect(answersFor()).toEqual([1, 2]);
      expect(answersBelong(second, choices)).toBe(true);
      expect(readAnswers()).toEqual(choices);
      // Other answers belong to nobody until an adult says, whichever child is open.
      const others = { ...choices, apps: ["roblox" as const] };
      setAnswers(others, keep);
      expect(answersFor()).toEqual([]);
      expect(answersBelong(second, others)).toBe(false);
      expect(answersBelong({ ...second, child: 1 }, others)).toBe(false);
      // A page still showing the first answers can't name its child on these.
      expect(answersAreFor(1, choices)).toBe(false);
      expect(answersFor()).toEqual([]);
    }
  });

  it("rejects unrecognised child, platform, tick and recovery fields in backups", () => {
    browser(JSON.stringify(complete));
    const { plans } = readSavedProgress(facts, "iphone");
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
