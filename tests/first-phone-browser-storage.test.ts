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
});
