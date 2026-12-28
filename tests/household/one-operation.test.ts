// One sign-out or deletion is one record, for one adult and one press (Astra R73, 28 Dec). Nothing else clears a plan.
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { answersPress, beginClear, beginLeaving, beginSignOut, beginSignOutEverywhere, CHECK_MS, LEAVING_KEY, openBrowser, outstanding, OWNER_KEY, PENDING_MS, pressRefused } from "../../lib/household/browser-privacy";
import { MEMBER_KEY } from "../../lib/member/state";
import * as sync from "../../lib/sync/client";

const adult = (owner: string, life = 3_600_000) => ({ owner, backup: btoa(owner.repeat(32)), expires: Date.now() + life });
const choose = vi.fn(async (): Promise<"attach" | "discard"> => "attach");
const visit = (id: string | null, left = false) => openBrowser(async () => id ? adult(id) : null, choose, left);
const plan = () => window.localStorage.getItem(MEMBER_KEY);
const own = () => JSON.parse(window.sessionStorage.getItem(LEAVING_KEY)!) as { press: string };
const storage = () => {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); }, removeItem: (key: string) => { map.delete(key); },
  };
};
/** Turns of the Web Lock, held back until the test lets one through. */
let turn: () => Promise<void>;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
  vi.stubGlobal("window", { dispatchEvent: () => true, localStorage: storage(), sessionStorage: storage() });
  vi.stubGlobal("indexedDB", new IDBFactory());
  turn = async () => {};
  vi.stubGlobal("navigator", { userAgent: "Safari", onLine: true, locks: { request: async (name: string, ...rest: unknown[]) => { if (name === OWNER_KEY) await turn(); return (rest.at(-1) as () => unknown)(); } } });
  choose.mockReset().mockResolvedValue("attach");
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
/** Timers and the module imports behind them. */
const settle = async (ms = 0) => { await vi.advanceTimersByTimeAsync(ms); await new Promise(resolve => setImmediate(resolve)); await vi.advanceTimersByTimeAsync(0); };

it.each([["sign out", beginSignOut], ["sign out everywhere", beginSignOutEverywhere], ["deletion", beginLeaving]])(
  "keeps a new tab locked while a %s is on its way, then gives the plan back if it failed (J01-3)", async (_, begin) => {
    await visit("a"); window.localStorage.setItem(MEMBER_KEY, "mine");
    begin();
    let opened: unknown;
    void visit("a").then(account => { opened = account; });
    await settle(PENDING_MS - 3_000);
    expect(opened).toBeUndefined(); expect(plan()).toBe("mine");
    await settle(5_000);
    expect(opened).toMatchObject({ owner: "a" }); expect(plan()).toBe("mine");
    expect(outstanding()).toEqual([]);
  });
it("clears nothing when a sign-out failed and the hour later runs out (J01-3)", async () => {
  await visit("a"); window.localStorage.setItem(MEMBER_KEY, "mine");
  beginSignOut();
  await settle(PENDING_MS);
  expect(await visit(null)).toBe("expired"); expect(plan()).toBe("mine");
});
it("takes only the answer to the same press, the same kind and the same adult (J01-2, J01-6)", async () => {
  await visit("a");
  beginSignOutEverywhere();
  const { press } = own();
  expect(answersPress("everywhere", press, "a")).toBe(true);
  for (const [type, value, whose] of [["delete", press, "a"], ["sign-out", press, "a"], ["everywhere", press, "b"], ["everywhere", press, null], ["everywhere", "f".repeat(32), "a"], ["everywhere", null, "a"]] as const)
    expect(answersPress(type, value, whose)).toBe(false);
  await settle(11 * 60_000); // Abandoned.
  expect(answersPress("everywhere", press, "a")).toBe(false);
});
it("asks whose choices they are when they were saved while waiting for the lock (J01-5)", async () => {
  turn = async () => { turn = async () => {}; window.localStorage.setItem(MEMBER_KEY, "somebody's"); };
  choose.mockImplementation(async () => { expect(window.localStorage.getItem(OWNER_KEY)).toBeNull(); return "attach"; });
  await visit("b");
  expect(choose).toHaveBeenCalledTimes(1);
  expect(window.localStorage.getItem(OWNER_KEY)).toBe("b");
});
it("clears nothing for an adult whose sign-in ended while waiting for the lock (J01-7)", async () => {
  await visit("a"); window.localStorage.setItem(MEMBER_KEY, "mine");
  turn = async () => { vi.setSystemTime(Date.now() + 10_000); };
  await expect(openBrowser(async () => adult("b", 5_000), choose)).rejects.toThrow();
  expect(plan()).toBe("mine"); expect(window.localStorage.getItem(OWNER_KEY)).toBe("a");
});
it("stops a clear that has run out of time before it removes anything (J01-7)", async () => {
  await visit("a"); window.localStorage.setItem(MEMBER_KEY, "mine");
  let answer!: (state: "private") => void;
  vi.spyOn(sync, "markClearedHere").mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
  const late = expect(visit("b")).rejects.toThrow();
  await settle(); await settle();
  await settle(CHECK_MS); await late;
  answer("private");
  await settle();
  expect(plan()).toBe("mine");
});

it("asks again when the choices change after the question was answered (Q12 J01-5)", async () => {
  window.localStorage.setItem(MEMBER_KEY, "first");
  const answers: ("discard" | "attach")[] = ["discard", "attach"];
  const asked: (string | null)[] = [];
  choose.mockImplementation(async () => { asked.push(plan()); return answers.shift()!; });
  let checks = 0;
  // Another tab saves something else while the account is checked after the answer.
  await openBrowser(async () => { if (++checks === 2) window.localStorage.setItem(MEMBER_KEY, "second"); return adult("b"); }, choose);
  expect(asked).toEqual(["first", "second"]);
  expect(plan()).toBe("second"); expect(window.localStorage.getItem(OWNER_KEY)).toBe("b");
});
it.each(["a", "b", null])("gives a plan back whose clearing was cut short, unless another adult signs in (then: %s, Q12 J01-7)", async (then) => {
  await visit("a"); window.localStorage.setItem(MEMBER_KEY, "mine");
  vi.spyOn(sync, "markClearedHere").mockImplementationOnce(() => new Promise(() => undefined));
  const late = expect(visit("b")).rejects.toThrow();
  await settle(); await settle(); await settle(CHECK_MS); await late;
  expect(window.localStorage.getItem(OWNER_KEY)).toBe("clearing:a"); expect(plan()).toBe("mine");
  const opened = await visit(then);
  expect(plan()).toBe(then === "b" ? null : "mine");
  if (then) expect(window.localStorage.getItem(OWNER_KEY)).toBe(then);
  else { expect(opened).toBe("expired"); await visit("a"); expect(plan()).toBe("mine"); }
});
it("lets only the answer to a press end its wait (Q12 J01-3)", async () => {
  await visit("a");
  beginSignOutEverywhere();
  const { press } = own();
  // Another tab, with a press of its own or none, opens an address that looks like a refusal.
  const mine = window.sessionStorage;
  vi.stubGlobal("window", { ...window, localStorage: window.localStorage, sessionStorage: storage() });
  for (const other of [null, "f".repeat(32), press]) pressRefused(other);
  expect(outstanding()).toHaveLength(1);
  vi.stubGlobal("window", { ...window, localStorage: window.localStorage, sessionStorage: mine });
  pressRefused(press);
  expect(outstanding()).toEqual([]); expect(mine.getItem(LEAVING_KEY)).toBeNull();
});
it("keeps every press apart, so one that is refused never ends another tab's wait (roll-44 Q03 J01-7)", async () => {
  await visit("a");
  const { press: first } = beginSignOutEverywhere();
  const mine = window.sessionStorage;
  vi.stubGlobal("window", { ...window, localStorage: window.localStorage, sessionStorage: storage() });
  const { press: second } = beginLeaving();
  expect(outstanding().map(({ press }) => press).sort()).toEqual([first, second].sort());
  pressRefused(second);
  expect(outstanding().map(({ press }) => press)).toEqual([first]);
  let opened: unknown;
  void visit("a").then((account) => { opened = account; });
  await settle(PENDING_MS - 3_000);
  expect(opened).toBeUndefined();
  await settle(5_000);
  expect(opened).toMatchObject({ owner: "a" });
  vi.stubGlobal("window", { ...window, localStorage: window.localStorage, sessionStorage: mine });
});
it("clears for nobody in particular only where the button says so and the server says nobody is signed in (roll-44 Q03 J01-2)", async () => {
  await visit("a");
  for (const [begin, nobody, yes] of [[beginSignOut, true, false], [beginClear, false, false], [beginClear, true, true]] as const) {
    const { press } = begin();
    expect(answersPress("sign-out", press, null, nobody)).toBe(yes);
    expect(answersPress("sign-out", "f".repeat(32), null, nobody)).toBe(false);
    for (const type of ["delete", "everywhere"] as const) expect(answersPress(type, press, null, nobody)).toBe(false);
  }
});
