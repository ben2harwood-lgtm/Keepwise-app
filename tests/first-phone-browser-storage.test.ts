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

describe("first-phone answers in this browser", () => {
  it("restoring answers removes any kept record so it cannot come back", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    expect(b.answersKept()).toBe(true);
    b.restoreTemporaryAnswers(null);
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(b.readAnswers()).toBeNull();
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
    expect(() => b.restoreTemporaryAnswers(a)).toThrow("Could not confirm");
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
      b.restoreTemporaryAnswers(null, { keepStored: true });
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
    expect(data.get(STORAGE_KEY)).toBe(record(mine));
    expect(b.besideKept()).toBeNull();
  });

  it("tries again to save changes that didn't fit, but only over the same kept answers", async () => {
    const b = await import("../lib/first-phone/browser");
    b.setAnswers(a, true);
    const kept = data.get(STORAGE_KEY)!;
    const mine = { ...(a as object), apps: [] } as never;
    const write = window.localStorage.setItem;
    window.localStorage.setItem = () => { throw new Error("full"); };
    b.changeAnswers(mine, b.answersNow().started);
    expect([b.besideKept(), data.get(STORAGE_KEY)]).toEqual(["unsaved", kept]);
    // Saving them on purpose fails too, and what was kept is still there (roll-6 J01-4).
    expect(() => b.setAnswers(mine, true)).toThrow("full");
    expect([b.readAnswers(), data.get(STORAGE_KEY)]).toEqual([mine, kept]);
    window.localStorage.setItem = write;
    const began = b.answersNow().started;
    expect(began).toBe(kept);
    b.changeAnswers(mine, began);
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
    expect(() => b.restoreTemporaryAnswers(null)).toThrow();
  });

  it("replaces or removes only the kept answers this page knew of (fresh review S6)", async () => {
    vi.resetModules();
    const b = await import("../lib/first-phone/browser");
    const { serialiseKeptChoices } = await import("../lib/first-phone/choices");
    const mine = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] } as never;
    const others = { ageBand: "15-16", childPhone: "iphone", parentPhone: "iphone", apps: [] } as never;
    for (const [keep, seen] of [[true, null], [false, mine]] as const) {
      window.localStorage.setItem("first-phone:choices:v1", serialiseKeptChoices(others));
      expect(b.keepAnswersFrom(mine, keep, seen)).toBe("changed");
      expect(b.keptChoices()).toEqual(others);
      expect(b.readAnswers()).toEqual(mine);
      expect(b.besideKept()).toBe("elsewhere");
      // Asked again, the page now knows of them.
      expect(b.keepAnswersFrom(mine, keep, b.keptChoices())).toBe("done");
      expect(b.keptChoices()).toEqual(keep ? mine : null);
      b.setAnswers(null);
    }
  });

  it("still replaces the answers a parent began from when another tab only added a child's number", async () => {
    vi.resetModules();
    const b = await import("../lib/first-phone/browser");
    const { serialiseKeptChoices } = await import("../lib/first-phone/choices");
    const mine = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: [] };
    b.setAnswers(mine as never, true);
    const { started } = b.answersNow();
    window.localStorage.setItem("first-phone:choices:v1", serialiseKeptChoices(mine as never, [2]));
    b.changeAnswers({ ...mine, apps: ["roblox"] } as never, started);
    expect(b.keptChoices()).toMatchObject({ apps: ["roblox"] });
    expect(b.answersFor()).toEqual([]);
  });
});
