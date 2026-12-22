import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { YearlyRecheckCard, type RecheckViewProps } from "../../components/recheck/YearlyRecheckCard";
import { startMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { getMemberSchema } from "../../lib/member/content";
import { MEMBER_SLICES_KEY } from "../../lib/member/state";
import { setRecheckEmail } from "../../lib/recheck/actions";
import { loadRecheck, RECHECK_KEY, saveRecheck } from "../../lib/recheck/browser";
import { finishRecheck, setStopped } from "../../lib/recheck/schedule";

vi.mock("../../lib/recheck/actions", () => ({
  setRecheckEmail: vi.fn(async (on: boolean) => on ? "on" : "off"),
}));

// Keep hook state between renders in the Node runner, as in member-household.test.tsx.
const hooks = vi.hoisted(() => ({ slots: [] as unknown[], cursor: 0 }));
vi.mock("react", async original => ({
  ...await original<typeof import("react")>(),
  useMemo: (make: () => unknown) => make(),
  useTransition: () => [false, (run: () => void) => run()],
  useState(initial: unknown) {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = typeof initial === "function" ? initial() : initial;
    return [hooks.slots[i], (value: unknown) => { hooks.slots[i] = value; }];
  },
  useEffect(effect: () => void) {
    const i = hooks.cursor++;
    if (!(i in hooks.slots)) hooks.slots[i] = effect();
  },
}));

const map = startMap({ adults: [], children: ["11-12"], older: [] }, "2027-01-15");
const finished = finishRecheck(map, null, "2028-01-15");
const props = { baseSchema: getMemberSchema(), changed: [], email: { available: true, on: false } };
function card(): RecheckViewProps {
  hooks.cursor = 0;
  return YearlyRecheckCard(props)!.props;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2028-01-20T12:00:00Z"));
  const data = new Map([[MEMBER_SLICES_KEY, JSON.stringify(storeHousehold({}, map))]]);
  const localStorage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  };
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage }));
  hooks.slots = [];
  hooks.cursor = 0;
  YearlyRecheckCard(props); // Mount and load the household and re-check records.
});
afterEach(() => {
  for (const slot of hooks.slots) if (typeof slot === "function") slot();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("opts out on Stop even after saving an opt-in and unticking without saving", async () => {
  card().actions.toggleEmail(true);
  await card().actions.saveEmail();
  expect(card().emailNote).toBe("Saved.");
  card().actions.toggleEmail(false);
  await card().actions.stop();
  expect(vi.mocked(setRecheckEmail).mock.calls).toEqual([[true], [false]]);
  expect(loadRecheck()?.stopped).toBe(true);
});

it("refreshes the open card when another tab finishes, stops or clears reminders", () => {
  for (const record of [finished, setStopped(finished, true), null]) {
    saveRecheck(record);
    window.dispatchEvent(Object.assign(new Event("storage"), { key: RECHECK_KEY }));
    expect(card().record).toEqual(record);
  }
});

it("marks a due bundle done and clears the confirmation only when its record changes", () => {
  card().actions.done();
  expect(loadRecheck()).toEqual(finishRecheck(map, null, "2028-01-20"));
  window.dispatchEvent(Object.assign(new Event("storage"), { key: MEMBER_SLICES_KEY }));
  expect(card().note).toBe("Marked done by you.");
  saveRecheck(null);
  window.dispatchEvent(Object.assign(new Event("storage"), { key: null }));
  expect(card().record).toBeNull();
  expect(card().note).toBe("");
});

it.each([setStopped(null, true), finished])("ignores stale Done before the storage event for %j", record => {
  const { done } = card().actions;
  saveRecheck(record);
  done();
  expect(loadRecheck()).toEqual(record);
  expect(card().record).toEqual(record);
});

it("keeps another tab's latest completion when stopping and resuming before storage events", () => {
  const { stop } = card().actions;
  saveRecheck(finished);
  stop();
  expect(loadRecheck()).toEqual(setStopped(finished, true));
  const { resume } = card().actions;
  const newer = finishRecheck(map, null, "2028-01-19");
  saveRecheck(setStopped(newer, true));
  resume();
  expect(loadRecheck()).toEqual(newer);
});
