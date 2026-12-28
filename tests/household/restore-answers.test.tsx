import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The full version, for when keeping answers is switched on.
vi.mock("../../lib/first-phone/keep-switch", () => ({ KEEP_ANSWERS: true }));
import { STORAGE_KEY } from "../../lib/first-phone/choices";

const answers = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
let data: Map<string, string>;

beforeEach(() => {
  vi.resetModules();
  data = new Map();
  vi.stubGlobal("window", { localStorage: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Restoring a household file with first-phone answers (flow review, 23 Dec)", () => {
  it("keeps them for this tab only, even when they were kept before the download: the file holds no Keep tick", async () => {
    const browser = await import("../../lib/first-phone/browser");
    browser.setAnswers(answers, true);
    browser.restoreTemporaryAnswers(browser.readAnswers());
    expect(browser.readAnswers()).toEqual(answers);
    expect(data.has(STORAGE_KEY)).toBe(false);
    vi.resetModules();
    expect((await import("../../lib/first-phone/browser")).readAnswers()).toBeNull();
  });

  it("says so in the restore preview once restore-answers is open, and reads as before while it is closed", async () => {
    const { restoredAnswersLine } = await import("../../components/MemberHousehold");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(restoredAnswersLine(true)).toBe("First-phone answers included.");
    expect(restoredAnswersLine(false)).toBe("No first-phone answers in this download.");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,restore-answers");
    expect(restoredAnswersLine(true)).toBe("First-phone answers included. Restored answers disappear when you reload or close this tab unless you tick “Keep my answers on this device” on your plan.");
    expect(restoredAnswersLine(false)).toBe("No first-phone answers in this download.");
  });
});
