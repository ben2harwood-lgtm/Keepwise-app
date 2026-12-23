import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FirstPhoneQuestions, SETTLE_MS, type QuestionsAction, type QuestionsState } from "../components/FirstPhoneQuestions";

// The real /start component in the Node runner: its reducer, refs and handlers, with state kept between calls.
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
    useEffect() { hooks.cursor++; },
  };
});
const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

type View = { props: { state: QuestionsState; onAction: (a: QuestionsAction) => void; onFinish: (c: unknown) => void } };
const view = () => { hooks.cursor = 0; return FirstPhoneQuestions() as unknown as View; };
const press = (action: QuestionsAction) => view().props.onAction(action);

describe("/start: a quick double press answers one question (testers, 23 Dec)", () => {
  beforeEach(() => { hooks.slots = []; push.mockClear(); vi.useFakeTimers(); vi.stubGlobal("window", globalThis); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("ignores the second press that lands on the next question's answers while the screen changes", () => {
    press({ type: "age", value: "11-12" });
    // The second press of the double press now lands on the next question's first answer.
    vi.advanceTimersByTime(120);
    press({ type: "child", value: "iphone" });
    expect(view().props.state).toMatchObject({ step: 1, ageBand: "11-12", childPhone: null });
  });

  it("still takes the next answer once the new question has settled", () => {
    press({ type: "age", value: "11-12" });
    vi.advanceTimersByTime(SETTLE_MS);
    press({ type: "child", value: "iphone" });
    vi.advanceTimersByTime(SETTLE_MS);
    press({ type: "parent", value: "android" });
    vi.advanceTimersByTime(SETTLE_MS);
    press({ type: "toggle-app", id: "roblox" });
    press({ type: "toggle-app", id: "whatsapp" });
    expect(view().props.state).toMatchObject({ step: 3, ageBand: "11-12", childPhone: "iphone", parentPhone: "android", apps: ["roblox", "whatsapp"] });
  });
});
