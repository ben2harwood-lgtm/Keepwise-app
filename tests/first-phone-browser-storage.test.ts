import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "../lib/first-phone/choices";

const a = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
const legacy = JSON.stringify({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] });
let data: Map<string, string>;
let failRemove = false;
let failGet = false;

beforeEach(() => {
  vi.resetModules();
  data = new Map(); failRemove = false; failGet = false;
  vi.stubGlobal("window", { localStorage: {
    getItem: (k: string) => { if (failGet) throw new Error("blocked"); return data.get(k) ?? null; },
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { if (failRemove) throw new Error("blocked"); data.delete(k); },
  } });
});
afterEach(() => vi.unstubAllGlobals());

/** The record without its random marks (lib/first-phone/choices.ts). */
const bare = (raw = data.get(STORAGE_KEY)) => {
  if (raw === undefined) return raw;
  const { id: _id, made: _made, ...rest } = JSON.parse(raw);
  return JSON.stringify(rest);
};

describe("first-phone answers in this browser", () => {
  it("a restore sets only this tab, and never touches what another tab saved meanwhile (roll-20 Q03 J01-3)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    expect(b.answersKept()).toBe(true);
    const saved = data.get(STORAGE_KEY);
    b.restoreTemporaryAnswers(null);
    expect(data.get(STORAGE_KEY)).toBe(saved);
    data.delete(STORAGE_KEY); b.restoreTemporaryAnswers(a);
    expect(b.readAnswers()).toEqual(a);
  });

  it("returns copies, so a caller cannot change the restored answers", async () => {
    const b = await import("../lib/first-phone/browser");
    b.restoreTemporaryAnswers(a);
    (b.readAnswers() as { apps: string[] }).apps.push("tiktok");
    expect((b.readAnswers() as { apps: string[] }).apps).toEqual(["whatsapp"]);
  });

  it("rejects answers that do not parse", async () => {
    const b = await import("../lib/first-phone/browser");
    expect(() => b.restoreTemporaryAnswers({ ageBand: "bogus" } as never)).toThrow("Invalid saved choices");
  });

  it("keeps an old auto-save hidden even when it cannot be removed", async () => {
    const b = await import("../lib/first-phone/browser");
    data.set(STORAGE_KEY, legacy);
    failRemove = true;
    expect(b.readAnswers()).toBeNull();
    expect(b.answersKept()).toBe(false);
  });

  it("does not claim a withdrawal or clear worked while a kept record remains", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    failRemove = true;
    expect(() => b.setAnswers(a, false)).toThrow("Could not clear saved choices");
    expect(data.has(STORAGE_KEY)).toBe(true); // still saved, so the caller is told it was not cleared
  });

  it("survives blocked storage", async () => {
    const b = await import("../lib/first-phone/browser");
    failGet = true;
    expect(b.readAnswers()).toBeNull();
    expect(b.answersKept()).toBe(false);
  });

  it("keeps the kept record readable and says so when withdrawal fails", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    failRemove = true;
    expect(() => b.setAnswers(null)).toThrow("Could not clear saved choices");
    expect(b.answersKept()).toBe(true);
    expect(b.readAnswers()).not.toBeNull();
  });

  it("still saves temporary answers when an old auto-save cannot be removed, and says it may still be here (R10 J01-3)", async () => {
    const b = await import("../lib/first-phone/browser");
    data.set(STORAGE_KEY, legacy);
    failRemove = true;
    expect(() => b.setAnswers(a, false)).toThrow("Could not confirm");
    expect(data.get(STORAGE_KEY)).toBe(legacy);
    expect(b.readAnswers()).toMatchObject({ ageBand: "11-12" });
  });

  it("copies answers on the way in", async () => {
    const b = await import("../lib/first-phone/browser");
    const mine = { ...(a as object), apps: ["whatsapp"] } as never;
    b.restoreTemporaryAnswers(mine);
    (mine as { apps: string[] }).apps.push("tiktok");
    expect(b.readAnswers()).toEqual({ ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] });
  });

  it("never reports a removal it can't read back, and still makes the plan in this tab (A05 J03-8)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    failRemove = true; failGet = true;
    expect(() => b.setAnswers(a, false)).toThrow("Could not confirm");
    expect(b.readAnswers()).toMatchObject({ ageBand: "11-12" });
    expect(() => b.setAnswers(null)).toThrow("Could not confirm");
  });

  it("a loaded file lasts for this tab and never replaces kept answers (A05 J03-9)", async () => {
    const b = await import("../lib/first-phone/browser");
    const kept = { ageBand: "13-14", childPhone: "android", parentPhone: "android", apps: [] } as never;
    b.setAnswers(kept, true);
    b.setTabAnswers(a);
    expect(b.readAnswers()).toMatchObject({ ageBand: "11-12" });
    expect(b.answersKept()).toBe(false);
    expect(b.keptOnDevice()).toBe(true);
    expect(b.answersToBackUp()).toEqual(kept);
    vi.resetModules();
    const reloaded = await import("../lib/first-phone/browser");
    expect(reloaded.readAnswers()).toEqual(kept);
    expect(reloaded.answersKept()).toBe(true);
    // Editing the file's answers doesn't save them either: only the parent's own Keep tick does (R10 J01-1).
    reloaded.setTabAnswers(a);
    reloaded.changeAnswers({ ...(a as object), apps: ["roblox"] } as never, reloaded.answersNow().started);
    reloaded.changeAnswers({ ...(a as object), apps: [] } as never, reloaded.answersNow().started);
    expect(reloaded.readAnswers()).toMatchObject({ ageBand: "11-12", apps: [] });
    expect(reloaded.besideKept()).toBe("file");
    expect(JSON.parse(data.get(STORAGE_KEY)!).choices).toEqual(kept);
    // Another tab clears the kept ones: this tab no longer says anything is saved here.
    const record = data.get(STORAGE_KEY)!; data.delete(STORAGE_KEY);
    expect(reloaded.besideKept()).toBeNull();
    data.set(STORAGE_KEY, record);
    // Clearing removes both.
    reloaded.setTabAnswers(a);
    reloaded.setAnswers(null);
    expect(data.has(STORAGE_KEY)).toBe(false);
  });

  it("leaves a saved record it can't read alone when a file is loaded or answers change (R10 J01-2)", async () => {
    const b = await import("../lib/first-phone/browser");
    const record = JSON.stringify({ keep: true, choices: a });
    for (const [saved, blocked] of [[record, true], ["{broken", false]] as const) for (const set of [b.setTabAnswers, (choices: never) => b.changeAnswers(choices, null)]) {
      data.set(STORAGE_KEY, saved); failGet = blocked;
      b.restoreTemporaryAnswers(null);
      expect(b.savedUnreadable()).toBe(true);
      expect(() => set({ ...(a as object), apps: [] } as never)).toThrow("Could not read saved choices");
      expect(b.readAnswers()).toMatchObject({ apps: [] });
      expect(data.get(STORAGE_KEY)).toBe(saved);
      failGet = false;
    }
    // The parent's own clear still removes it.
    b.setAnswers(null);
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(b.savedUnreadable()).toBe(false);
  });

  it("replaces kept answers only when they are the ones the parent began from (roll-6 J01-1)", async () => {
    const b = await import("../lib/first-phone/browser");
    const record = (choices: unknown) => JSON.stringify({ keep: true, choices });
    const mine = { ...(a as object), apps: [] } as never;
    // Nothing was kept at the start. Another tab keeps some before this parent finishes.
    const started = b.answersNow().started;
    data.set(STORAGE_KEY, record(a));
    b.changeAnswers(mine, started);
    expect(data.get(STORAGE_KEY)).toBe(record(a));
    expect(b.readAnswers()).toEqual(mine);
    expect(b.besideKept()).toBe("elsewhere");
    // Some were kept at the start, and another tab changed them.
    b.setAnswers(a, true);
    const first = b.answersNow().started;
    const other = record({ ...(a as object), apps: ["roblox"] });
    data.set(STORAGE_KEY, other);
    b.changeAnswers(mine, first);
    expect(data.get(STORAGE_KEY)).toBe(other);
    // The parent's own choice still saves them.
    b.setAnswers(mine, true);
    expect(bare()).toBe(record(mine));
    expect(b.besideKept()).toBeNull();
  });

  it("puts changed answers over the kept ones only when the adult asks, and leaves both when that fails (roll-106 Q11 J01-1)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    const kept = data.get(STORAGE_KEY)!;
    const mine = { ...(a as object), apps: [] } as never;
    const write = window.localStorage.setItem;
    window.localStorage.setItem = () => { throw new Error("full"); };
    b.changeAnswers(mine, b.answersNow().started);
    expect([b.besideKept(), data.get(STORAGE_KEY)]).toEqual(["elsewhere", kept]);
    // Saving them on purpose fails too, and what was kept is still there (roll-6 J01-4).
    expect(() => b.setAnswers(mine, true)).toThrow("full");
    expect([b.readAnswers(), data.get(STORAGE_KEY)]).toEqual([mine, kept]);
    window.localStorage.setItem = write;
    const began = b.answersNow().started;
    expect(began).toBe(kept);
    b.changeAnswers(mine, began);
    expect([b.answersKept(), b.readAnswers(), data.get(STORAGE_KEY)]).toEqual([false, mine, kept]);
    expect(b.keepAnswersFrom(mine, true, kept)).toBe("done");
    expect([b.answersKept(), b.readAnswers()]).toEqual([true, mine]);
  });

  it("drops this tab's answers when everything is cleared, even if the saved ones won't go (roll-6 J01-5)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    b.setTabAnswers({ ...(a as object), apps: ["roblox"] } as never);
    failRemove = true;
    expect(() => b.setAnswers(null)).toThrow("Could not clear saved choices");
    expect(b.readAnswers()).toEqual(a);
    expect(b.besideKept()).toBeNull();
  });

  it("never backs up this tab's answers in place of kept ones the browser won't show (roll-6 J01-2)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    failGet = true;
    expect(() => b.setTabAnswers({ ...(a as object), apps: ["roblox"] } as never)).toThrow("Could not read");
    expect(() => b.answersToBackUp()).toThrow("Could not read");
    failGet = false;
    expect(b.answersToBackUp()).toEqual(a);
  });

  it("never reports a removal that silently did nothing", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    window.localStorage.removeItem = () => {};
    expect(() => b.setAnswers(null)).toThrow("Could not clear saved choices");
  });

  it("replaces or removes only the kept answers this page knew of (fresh review S6)", async () => {
    vi.resetModules();
    const b = await import("../lib/first-phone/browser");
    const { serialiseKeptChoices } = await import("../lib/first-phone/choices");
    const mine = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] } as never;
    const others = { ageBand: "15-16", childPhone: "iphone", parentPhone: "iphone", apps: [] } as never;
    for (const [keep, seen] of [[true, null], [false, serialiseKeptChoices(mine)]] as const) {
      window.localStorage.setItem("first-phone:choices:v1", serialiseKeptChoices(others));
      expect(b.keepAnswersFrom(mine, keep, seen)).toBe("changed");
      expect(b.keptChoices()).toEqual(others);
      expect(b.readAnswers()).toEqual(mine);
      expect(b.besideKept()).toBe("elsewhere");
      // Asked again, the page now knows of them.
      expect(b.keepAnswersFrom(mine, keep, b.keptRecord())).toBe("done");
      expect(b.keptChoices()).toEqual(keep ? mine : null);
      b.setAnswers(null);
    }
  });

  const store = (raw: string) => { data.set(STORAGE_KEY, raw); };
  const other = { ageBand: "15-16", childPhone: "android", parentPhone: "iphone", apps: [] };
  const files = async () => ({ b: await import("../lib/first-phone/browser"), kept: (await import("../lib/first-phone/choices")).serialiseKeptChoices });

  it("keeps a child another tab named, and this parent's changes in this tab (Q18 J01-1)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const { started } = b.answersNow();
    // The other tab changes the same record, so its lineage stays.
    const named = kept(a, [2], { id: "2".repeat(16), made: JSON.parse(started!).made });
    store(named);
    b.changeAnswers(other as never, started);
    expect([data.get(STORAGE_KEY), b.readAnswers(), b.besideKept()]).toEqual([named, other, "elsewhere"]);
  });

  it("never treats a readable record as absent after a removal it couldn't confirm (Q18 J01-2)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    failRemove = failGet = true;
    expect(() => b.setAnswers(null)).toThrow("Could not confirm");
    failRemove = failGet = false;
    // Another tab saves healthy answers, and this one has some of its own.
    store(kept(other as never));
    expect(() => b.setTabAnswers(a, null)).toThrow("Could not read");
    expect(b.storedAnswers()).toMatchObject({ state: "withdrawn", asked: false });
    expect([b.readAnswers(), b.keptChoices(), b.savedUnreadable()]).toEqual([a, null, true]);
    expect(() => b.answersToBackUp()).toThrow("Could not read");
    expect(() => b.keepAnswersFrom(a, true, null)).toThrow("Could not read");
    expect(() => b.clearAnswersFrom(null)).toThrow("Could not confirm");
    expect(data.get(STORAGE_KEY)).toBe(kept(other as never));
  });

  it("tells a record saved since from the one it was asked to remove (Q18 J01-2)", async () => {
    const { b, kept } = await files();
    const get = window.localStorage.getItem;
    b.setAnswers(a, true);
    let looks = 0;
    window.localStorage.getItem = (k: string) => { if (++looks > 1) throw new Error("blocked"); return get(k); };
    failRemove = true;
    expect(() => b.setAnswers(null)).toThrow("Could not confirm");
    window.localStorage.getItem = get;
    failRemove = false;
    // The one it was asked to remove is still there: never shown, and Clear tries again.
    expect(b.storedAnswers()).toMatchObject({ state: "withdrawn", asked: true });
    expect(b.readAnswers()).toBeNull();
    // Another tab's record is not that one.
    store(kept(other as never));
    expect(b.answersNow()).toMatchObject({ choices: other, problem: null });
    expect(b.answersToBackUp()).toEqual(other);
  });

  it("never backs up this tab's answers in place of a damaged record (Q18 J01-2)", async () => {
    const { b } = await files();
    b.setAnswers(a);
    store("{damaged");
    expect(() => b.answersToBackUp()).toThrow("Could not read");
    expect([b.readAnswers(), data.get(STORAGE_KEY)]).toEqual([a, "{damaged"]);
  });

  it("clears only the answers the page showed (Q18 J01-10)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    for (const newer of [kept(other as never), kept(a, [2])]) {
      store(newer);
      expect(b.clearAnswersFrom(seen)).toBe("changed");
      expect(data.get(STORAGE_KEY)).toBe(newer);
    }
    // This tab's own answers go at once, so that the newer ones can be shown.
    b.setTabAnswers(other as never);
    expect([b.clearAnswersFrom(seen), b.readAnswers()]).toEqual(["changed", a]);
    // Keeping the same answers here leaves the child another tab named.
    b.setAnswers(a, true);
    expect(bare()).toBe(kept(a, [2]));
    // Shown the newer ones, the parent decides again.
    expect(b.clearAnswersFrom(b.keptRecord())).toBe("done");
    expect([data.size, b.readAnswers()]).toEqual([0, null]);
    // Damaged answers show nowhere, so clearing them is the way out.
    store("{damaged");
    expect(b.clearAnswersFrom(null)).toBe("done");
    expect(data.size).toBe(0);
  });

  it("removes nothing it can't look at first, but drops this tab's answers (Q18 J01-10)", async () => {
    const { b } = await files();
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    b.setTabAnswers(other as never);
    failGet = true;
    expect(() => b.clearAnswersFrom(seen)).toThrow("Could not confirm");
    failGet = false;
    expect([b.readAnswers(), data.has(STORAGE_KEY), b.storedAnswers().state]).toEqual([null, true, "withdrawn"]);
    expect(b.clearAnswersFrom(seen)).toBe("done");
    expect(data.size).toBe(0);
  });

  it("drops this tab's copies of answers cleared in another tab, and only those (Q18 J01-11)", async () => {
    const { b } = await files();
    const lost = () => { data.delete(STORAGE_KEY); };
    // The same answers, held here since the box was unticked, then kept and cleared elsewhere.
    b.setAnswers(a, true);
    b.setTabAnswers(a, null);
    lost();
    expect(b.answersNow().choices).toBeNull();
    // Changes meant to replace the cleared ones.
    b.setAnswers(a, true);
    b.changeAnswers(other as never, b.keptRecord());
    expect(b.besideKept()).toBe("elsewhere");
    lost();
    expect(b.readAnswers()).toBeNull();
    // Other answers made or loaded here were never saved, so they stay.
    b.setAnswers(a, true);
    b.setTabAnswers(other as never);
    lost();
    expect(b.readAnswers()).toEqual(other);
    // This tab's own untick isn't another tab's clear.
    b.setAnswers(a, true);
    b.setAnswers(a, false);
    expect(b.readAnswers()).toEqual(a);
    // Cleared elsewhere before Keep is pressed again: they don't come back.
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    lost();
    expect(b.keepAnswersFrom(a, false, seen)).toBe("gone");
    expect([b.readAnswers(), data.size]).toEqual([null, 0]);
  });

  it("never brings a child's number back after a clear (Q18 J01-12)", async () => {
    const { b } = await files();
    const ends: Record<string, () => void> = {
      "Clear": () => b.setAnswers(null),
      "sign-out or a restore": () => { data.delete(STORAGE_KEY); b.restoreTemporaryAnswers(null); },
      "another tab": () => { data.delete(STORAGE_KEY); b.readAnswers(); },
    };
    for (const [by, end] of Object.entries(ends)) {
      b.setAnswers(a, true);
      const write = window.localStorage.setItem;
      window.localStorage.setItem = () => { throw new Error("full"); };
      b.answersAreFor(2, a);
      window.localStorage.setItem = write;
      expect(b.answersFor(), by).toEqual([2]);
      end();
      b.setAnswers(a, true);
      expect(b.answersFor(), by).toEqual([]);
    }
  });

  it("asks again before removing answers another tab has said are for another child (roll-20 Q03 J01-1)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    const named = kept(a, [2], { id: "2".repeat(16), made: JSON.parse(seen!).made });
    store(named);
    for (const ask of [() => b.keepAnswersFrom(a, false, seen), () => b.clearAnswersFrom(seen)]) {
      expect(ask()).toBe("changed");
      expect(data.get(STORAGE_KEY)).toBe(named);
    }
    // The page now knows of it.
    expect(b.keepAnswersFrom(a, false, named)).toBe("done");
    expect([data.size, b.readAnswers()]).toEqual([0, a]);
  });

  it("never clears the same answers saved again after a clear before they are shown (roll-72 Q01 J01-11)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    const again = kept(a, [], { id: "4".repeat(16), made: "5".repeat(16) });
    store(again);
    expect(b.clearAnswersFrom(seen)).toBe("changed");
    expect(data.get(STORAGE_KEY)).toBe(again);
    expect(b.clearAnswersFrom(again)).toBe("done");
    expect(data.size).toBe(0);
  });

  it.each(["untick", "change"] as const)("drops a copy of cleared answers even when others were saved in between (%s, roll-72 Q01 J01-12)", async (by) => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const seen = b.keptRecord()!;
    const { made } = JSON.parse(seen);
    store(kept(other as never, [], { id: "6".repeat(16), made }));
    const mine = by === "untick" ? a : { ...(a as object), apps: ["roblox"] } as never;
    if (by === "untick") expect(b.keepAnswersFrom(a, false, seen)).toBe("changed");
    else expect(b.changeAnswers(mine, seen)).toEqual({ started: seen });
    expect(b.readAnswers()).toEqual(mine);
    data.delete(STORAGE_KEY);
    expect(b.readAnswers()).toBeNull();
    // Answers loaded from a file were never a copy of them.
    b.setAnswers(a, true);
    b.setTabAnswers(mine);
    store(kept(other as never, [], { id: "7".repeat(16), made: JSON.parse(b.keptRecord()!).made }));
    expect(b.keepAnswersFrom(mine, false, seen)).toBe("changed");
    data.delete(STORAGE_KEY);
    expect(b.readAnswers()).toEqual(mine);
  });

  it("starts a second press from the record it began from, and leaves one saved since alone (roll-20 Q03 J01-2)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const saved = b.changeAnswers(other as never, b.keptRecord());
    if (saved === "gone") throw new Error("gone");
    expect(saved.started).toBe(data.get(STORAGE_KEY));
    // Another tab saves before the parent presses again.
    const newer = kept(a, [3], { id: "3".repeat(16), made: JSON.parse(saved.started!).made });
    store(newer);
    expect(b.changeAnswers(other as never, saved.started)).toEqual({ started: saved.started });
    expect([data.get(STORAGE_KEY), b.besideKept()]).toEqual([newer, "elsewhere"]);
  });

  it("never brings back answers cleared while they waited to be saved (roll-20 Q03 J01-4, J01-5)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const started = b.keptRecord();
    data.delete(STORAGE_KEY);
    expect(b.changeAnswers(other as never, started)).toBe("gone");
    expect([data.size, b.readAnswers()]).toEqual([0, null]);
    // Cleared, and the very same answers saved again by someone else.
    const again = kept(a, [], { id: "4".repeat(16), made: "5".repeat(16) });
    store(again);
    expect(b.changeAnswers(other as never, started)).toBe("gone");
    expect(b.keepAnswersFrom(a, false, started)).toBe("gone");
    expect([data.get(STORAGE_KEY), b.readAnswers()]).toEqual([again, a]);
  });

  it("never brings back answers whose saved record was cleared while a change waited, however they were held (roll-106 Q05 J01-2)", async () => {
    const { b, kept } = await files();
    for (const replaced of [false, true]) {
      b.setAnswers(a, true);
      const first = b.changeAnswers(other as never, b.keptRecord());
      if (first === "gone") throw new Error("gone");
      // Cleared in another tab, and perhaps others kept, before this change has its turn.
      if (replaced) store(kept(a, [3], { id: "8".repeat(16), made: "8".repeat(16) })); else data.delete(STORAGE_KEY);
      expect(b.changeAnswers({ ...(other as object), apps: [] } as never, replaced ? null : first.started)).toBe("gone");
      expect(b.readAnswers()).toEqual(replaced ? a : null);
      data.delete(STORAGE_KEY); b.readAnswers();
    }
  });

  it("asks before the same answers, given here on their own, replace a record another tab kept for a child (roll-106 Q11 J01-2)", async () => {
    const { b, kept } = await files();
    b.setTabAnswers(a, null);
    const theirs = kept(a, [2], { id: "9".repeat(16), made: "9".repeat(16) });
    store(theirs);
    expect(b.keepAnswersFrom(a, true, null)).toBe("changed");
    expect([data.get(STORAGE_KEY), b.readAnswers(), b.besideKept()]).toEqual([theirs, a, "elsewhere"]);
    // Told of it, the adult chooses again. The new record is theirs, and names nobody.
    expect(b.keepAnswersFrom(a, true, theirs)).toBe("done");
    expect([b.answersFor(), JSON.parse(data.get(STORAGE_KEY)!).made === "9".repeat(16)]).toEqual([[], false]);
  });

  it("doesn't take a replaced record's child for its own when Keep waited for its turn (roll-102 Q03 J01-1)", async () => {
    const { b, kept } = await files();
    const started = b.answersNow().started;
    store(kept(a, [2], { id: "1".repeat(16), made: "1".repeat(16) }));
    b.changeAnswers(a, started);
    b.readAnswers();
    const theirs = kept(a, [3], { id: "2".repeat(16), made: "2".repeat(16) });
    store(theirs);
    expect(b.keepAnswersFrom(a, true, started)).toBe("gone");
    expect(data.get(STORAGE_KEY)).toBe(theirs);
  });

  it("forgets a child only this tab remembered once the record is another one, or is saved (Q16 J01-1, J01-2)", async () => {
    const { b, kept } = await files();
    b.setAnswers(a, true);
    const { made } = JSON.parse(data.get(STORAGE_KEY)!);
    const first = data.get(STORAGE_KEY)!;
    const write = window.localStorage.setItem;
    window.localStorage.setItem = () => { throw new Error("full"); };
    expect(b.answersAreFor(2, a)).toBe("here");
    window.localStorage.setItem = write;
    expect(b.answersFor()).toEqual([2]);
    expect(b.answersAreFor(2, a)).toBe("saved");
    // Another tab changes the answers, then enters the first ones again for another child.
    store(kept(other as never, [], { id: "6".repeat(16), made }));
    expect(b.childrenFor(a)).toEqual([]);
    store(kept(a, [], { id: "7".repeat(16), made }));
    expect(b.childrenFor(a)).toEqual([]);
    store(first);
    expect(b.answersFor()).toEqual([]);
  });

  it("changes nothing that is saved while another tab may be writing (Q16 J01-3)", async () => {
    const { b } = await files();
    vi.stubGlobal("navigator", { locks: {} });
    b.setAnswers(a, true);
    const saved = data.get(STORAGE_KEY);
    expect(() => b.keepAnswersFrom(a, true, saved!, false)).toThrow("Another tab");
    expect(() => b.keepAnswersFrom(a, false, saved!, false)).toThrow("Another tab");
    expect(() => b.clearAnswersFrom(saved!, false)).toThrow("Another tab");
    expect(b.changeAnswers(other as never, saved!)).toEqual({ started: saved });
    expect([data.get(STORAGE_KEY), b.besideKept()]).toEqual([saved, "elsewhere"]);
    // Without locks nothing is ever saved, so an adult may always remove what an earlier version left.
    vi.stubGlobal("navigator", {});
    expect(() => b.keepAnswersFrom(a, true, saved!, false)).toThrow("Another tab");
    expect(b.clearAnswersFrom(saved!, false)).toBe("done");
    expect(data.size).toBe(0);
  });

  it("hides an old auto-save at once, and removes it only in its turn and only while it is still there (roll-20 Q03 J01-3)", async () => {
    const { b, kept } = await files();
    const waiting: (() => unknown)[] = [];
    vi.stubGlobal("navigator", { locks: { request: (_: string, work: () => unknown) => new Promise((done) => { waiting.push(() => done(work())); }) } });
    store(legacy);
    expect(b.answersNow()).toMatchObject({ choices: null, problem: null });
    expect(data.get(STORAGE_KEY)).toBe(legacy);
    // Another tab keeps some on purpose first.
    store(kept(other as never));
    await vi.waitFor(() => expect(waiting).toHaveLength(1));
    waiting[0]!();
    await Promise.resolve();
    expect(bare()).toBe(kept(other as never));
  });

  it("takes no child's number from the kept answers for a file with the same four answers (roll-72 Q02 J01-2)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    expect(b.answersAreFor(2, a)).toBe("saved");
    const before = JSON.parse(data.get(STORAGE_KEY)!).made;
    b.setTabAnswers(a);
    expect(b.answersFor()).toEqual([]);
    b.setAnswers(a, true);
    expect(b.answersFor()).toEqual([]);
    expect(JSON.parse(data.get(STORAGE_KEY)!).made).not.toBe(before);
  });

  it("takes no child's number from the same answers another tab kept while these were being given", async () => {
    const b = await import("../lib/first-phone/browser");
    const { started } = b.answersNow();
    b.setAnswers(a, true); b.answersAreFor(2, a);
    b.changeAnswers(a, started);
    expect(b.readAnswers()).toEqual(a);
    expect(b.answersFor()).toEqual([]);
    // Nor when the adult then ticks Keep, or opens them again later (roll-102 Q03 J01-1).
    const { made } = JSON.parse(data.get(STORAGE_KEY)!);
    b.setAnswers(a, true);
    expect(b.answersFor()).toEqual([]);
    expect(JSON.parse(data.get(STORAGE_KEY)!).made).not.toBe(made);
    vi.resetModules();
    expect((await import("../lib/first-phone/browser")).answersFor()).toEqual([]);
  });

  it("asks again before clearing the same answers kept afresh after a clear (roll-72 Q02 J01-3)", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    const seen = b.keptRecord();
    b.setAnswers(null); b.setAnswers(a, true);
    const now = data.get(STORAGE_KEY);
    expect(b.clearAnswersFrom(seen)).toBe("changed");
    expect(data.get(STORAGE_KEY)).toBe(now);
    expect(b.clearAnswersFrom(now!)).toBe("done");
    expect(data.has(STORAGE_KEY)).toBe(false);
  });
});
