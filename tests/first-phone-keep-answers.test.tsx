import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_KEY } from "../lib/first-phone/choices";

// The real /start component in the Node runner, as in first-phone-start-press.test.tsx.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async (original) => {
  const real = await original<typeof import("react")>();
  return {
    ...real,
    useReducer(reducer: (s: unknown, a: unknown) => unknown, initial: unknown) {
      const i = hooks.cursor++;
      if (!(i in hooks.slots)) hooks.slots[i] = initial;
      return [hooks.slots[i], (action: unknown) => { hooks.slots[i] = reducer(hooks.slots[i], action); }];
    },
    useRef(initial: unknown) { const i = hooks.cursor++; return hooks.slots[i] ??= { current: initial }; },
    // FirstPhoneQuestions keeps its offline message in useState (main, PR 413): one slot, like the reducer's.
    useState(initial: unknown) {
      const i = hooks.cursor++;
      if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === "function" ? (initial as () => unknown)() : initial;
      return [hooks.slots[i], (next: unknown) => { hooks.slots[i] = typeof next === "function" ? (next as (s: unknown) => unknown)(hooks.slots[i]) : next; }];
    },
    // Runs once, after the slots are made, as mounting does. It records which kept answers the parent began from.
    useEffect(effect: () => void) { const i = hooks.cursor++; if (!(i in hooks.slots)) { hooks.slots[i] = true; effect(); } },
  };
});
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const before = { ageBand: "11-12", childPhone: "iphone", parentPhone: "iphone", apps: ["whatsapp"] } as never;
const after = { ageBand: "13-14", childPhone: "android", parentPhone: "android", apps: ["roblox"] } as never;
let data: Map<string, string>;

beforeEach(() => {
  vi.resetModules();
  hooks.slots = []; push.mockClear();
  data = new Map();
  // Kept answers are replaced without asking only while this tab holds the lock (Astra Q18 J01-1).
  vi.stubGlobal("navigator", { locks: { request: async (_: string, work: () => unknown) => work() } });
  vi.stubGlobal("window", { setTimeout, addEventListener: vi.fn(), removeEventListener: vi.fn(), localStorage: {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  } });
});
afterEach(() => vi.unstubAllGlobals());

async function answerAgain(choices: unknown) {
  const { FirstPhoneQuestions } = await import("../components/FirstPhoneQuestions");
  hooks.cursor = 0;
  (FirstPhoneQuestions() as unknown as { props: { onFinish: (c: unknown) => void } }).props.onFinish(choices);
  await vi.waitFor(() => expect(push).toHaveBeenCalled());
}

describe("Change my answers leaves kept answers to the adult", () => {
  it("holds changed answers in this tab until the adult chooses to replace the kept ones (Astra roll-106 Q11 J01-1)", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(before, true);
    const kept = data.get(STORAGE_KEY);
    await answerAgain(after);
    expect([browser.readAnswers(), browser.besideKept(), data.get(STORAGE_KEY)]).toEqual([after, "elsewhere", kept]);
    expect(browser.keepAnswersFrom(after as never, true, kept!)).toBe("done");
    expect(browser.answersKept()).toBe(true);
    expect(JSON.parse(data.get(STORAGE_KEY)!)).toMatchObject({ keep: true, choices: after });
    // A reload drops this tab's memory: the new answers are still there.
    vi.resetModules();
    expect((await import("../lib/first-phone/browser")).readAnswers()).toEqual(after);
  });

  it("leaves kept answers kept when nothing was changed", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(before, true);
    const kept = data.get(STORAGE_KEY);
    await answerAgain(before);
    expect([browser.answersKept(), data.get(STORAGE_KEY)]).toEqual([true, kept]);
  });

  it("holds only the newest change when the plan is asked for twice", async () => {
    const browser = await import("../lib/first-phone/browser");
    const { FirstPhoneQuestions } = await import("../components/FirstPhoneQuestions");
    browser.setAnswers(before, true);
    const kept = data.get(STORAGE_KEY);
    hooks.cursor = 0;
    const { onFinish } = (FirstPhoneQuestions() as unknown as { props: { onFinish: (c: unknown) => void } }).props;
    onFinish(after);
    await vi.waitFor(() => expect(push).toHaveBeenCalledTimes(1));
    const last = { ...(after as object), apps: [] };
    onFinish(last);
    await vi.waitFor(() => expect(push).toHaveBeenCalledTimes(2));
    expect([browser.readAnswers(), browser.besideKept(), data.get(STORAGE_KEY)]).toEqual([last, "elsewhere", kept]);
  });

  it("leaves answers that were not kept for this tab only, as before", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(before);
    await answerAgain(after);
    expect(browser.answersKept()).toBe(false);
    expect(data.has(STORAGE_KEY)).toBe(false);
    expect(browser.readAnswers()).toEqual(after);
  });

  it("keeps changes made after loading a file in this tab, and the saved answers as they were (Astra R10 J01-1)", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(before, true);
    browser.setTabAnswers(after);
    expect(browser.besideKept()).toBe("file");
    await answerAgain({ ...(after as object), apps: [] });
    expect(browser.readAnswers()).toMatchObject({ ageBand: "13-14", apps: [] });
    expect(JSON.parse(data.get(STORAGE_KEY)!).choices).toEqual(before);
    expect(browser.besideKept()).toBe("file");
  });

  it("keeps the old kept answers when the browser is full", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(before, true);
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => { throw new Error("full"); });
    await answerAgain(after);
    expect(browser.readAnswers()).toEqual(after);
    expect(browser.besideKept()).toBe("elsewhere");
    expect(JSON.parse(data.get(STORAGE_KEY)!).choices).toEqual(before);
  });

  it.each([["has no locks", {}], ["refuses the lock", { locks: { request: async () => { throw new Error("SecurityError"); } } }]])(
    "leaves the saved answers alone in a browser that %s, (Astra Q18 J01-1)", async (_, navigator) => {
      vi.stubGlobal("navigator", navigator);
      const browser = await import("../lib/first-phone/browser");
      browser.setAnswers(before, true);
      const kept = data.get(STORAGE_KEY);
      await answerAgain(after);
      expect([browser.readAnswers(), browser.besideKept(), data.get(STORAGE_KEY)]).toEqual([after, "elsewhere", kept]);
    });

  it("never saves answers whose box was unticked, even when another tab has kept others", async () => {
    const browser = await import("../lib/first-phone/browser");
    browser.setAnswers(after);
    data.set(STORAGE_KEY, JSON.stringify({ keep: true, choices: before }));
    await answerAgain({ ...(after as object), apps: [] });
    expect(browser.readAnswers()).toMatchObject({ ageBand: "13-14", apps: [] });
    expect(JSON.parse(data.get(STORAGE_KEY)!).choices).toEqual(before);
    expect(browser.besideKept()).toBe("elsewhere");
  });
});
