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

  it("still saves temporary answers when only an old auto-save cannot be removed", async () => {
    const b = await import("../lib/first-phone/browser");
    data.set(STORAGE_KEY, legacy);
    failRemove = true;
    expect(() => b.setAnswers(a, false)).not.toThrow();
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
    // Clearing removes both.
    reloaded.setTabAnswers(a);
    reloaded.setAnswers(null);
    expect(data.has(STORAGE_KEY)).toBe(false);
  });
});
