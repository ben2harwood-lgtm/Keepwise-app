// An open page closes when its check runs out, and a plan opened offline is checked once the phone reconnects.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OFFLINE_KEY } from "../../lib/household/browser-privacy";
import { ENDING_MS, RECHECK_MS, RENEW_MS, watchSession } from "../../lib/household/session-watch";

// The bound account is covered with the real functions in offline-reconnect.test.ts.
const [confirm, extend, carryOn, allowed] = vi.hoisted(() => [vi.fn(), vi.fn(), vi.fn(), vi.fn()]);
vi.mock("../../lib/household/browser-privacy", async original => ({
  ...await original<typeof import("../../lib/household/browser-privacy")>(), confirmOpened: confirm, extendOpened: extend, carryOnOffline: carryOn, offlineAllowed: allowed,
}));

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const offline = async () => { throw new TypeError("Load failed"); };
const answer = (owner = "a", member = true) => ({ owner, backup: "key", expires: Date.now() + HOUR, member, offline: 0 });
const removed = vi.fn();
const phone = { onLine: true };
let page: EventTarget & { visibilityState: string };
let reload: ReturnType<typeof vi.fn>;
let stop: (() => void) | undefined;
let covered: boolean[];
const watch = (check: () => Promise<ReturnType<typeof answer> | null>, backup = "", left = 7 * DAY) => {
  stop = watchSession({ owner: "a", backup, expires: Date.now() + left }, check, reload as () => void, { cover: (hidden) => covered.push(hidden) });
};
const settle = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  removed.mockReset();
  confirm.mockReset().mockReturnValue(true);
  extend.mockReset().mockReturnValue(true);
  carryOn.mockReset().mockReturnValue(true);
  allowed.mockReset().mockResolvedValue(null);
  phone.onLine = true;
  vi.stubGlobal("navigator", phone);
  vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: { removeItem: removed } }));
  vi.stubGlobal("document", page);
  reload = vi.fn();
  covered = [];
});
afterEach(() => { stop?.(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it.each([
  ["signed out or deleted elsewhere", async () => null],
  ["the membership over", async () => answer("a", false)],
  ["another adult", async () => answer("b")],
])("closes a plan opened offline when it reconnects and finds %s", async (_, check) => {
  watch(check);
  await settle();
  expect(reload).not.toHaveBeenCalled();
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(reload).toHaveBeenCalledTimes(1);
  // Before the reload, which may find no connection again.
  expect(removed).toHaveBeenCalledWith(OFFLINE_KEY);
  expect(removed.mock.invocationCallOrder[0]).toBeLessThan(reload.mock.invocationCallOrder[0]);
});

// The server was reached but can't say: that is no word that the adult has lost the page (roll-44 Q03 J01-9).
it.each([["the account service is down", "Something failed", false], ["a new release no longer knows the question", "Server Action was not found on the server", true]])(
  "hides a plan opened offline, and keeps what is typed, when %s", async (_, message, stale) => {
    const offer = vi.fn();
    stop = watchSession({ owner: "a", backup: "", expires: Date.now() + DAY }, async () => { throw new Error(message); }, reload as () => void,
      { cover: (hidden) => covered.push(hidden), offer });
    window.dispatchEvent(new Event("online"));
    await settle();
    expect(reload).not.toHaveBeenCalled(); expect(removed).not.toHaveBeenCalled();
    expect(covered).toEqual([true]); expect(offer).toHaveBeenCalledWith(expect.any(Function), !stale);
    if (stale) { offer.mock.lastCall![0](); expect(reload).toHaveBeenCalledTimes(1); }
  });

it("tries again within half a minute when the phone says it is online but nothing gets through", async () => {
  let up = false;
  watch(async () => { if (!up) throw new TypeError("Load failed"); return null; });
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(reload).not.toHaveBeenCalled();
  up = true;
  await vi.advanceTimersByTimeAsync(30_000);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("leaves it open for the same member, then follows the new check's own hour", async () => {
  const hour = answer();
  const check = vi.fn(async () => hour);
  watch(check);
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(HOUR - RENEW_MS - 1);
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(check).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(RENEW_MS);
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("never reloads over a sign-out that is on its way, and asks again", async () => {
  confirm.mockReturnValue(false);
  const check = vi.fn(async () => answer());
  watch(check);
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(check).toHaveBeenCalledTimes(2);
});

it("stays open while there is no answer, and asks again each hour and when looked at", async () => {
  phone.onLine = false;
  const check = vi.fn(offline);
  watch(check);
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(RECHECK_MS);
  expect(check).toHaveBeenCalledTimes(2);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(check).toHaveBeenCalledTimes(3);
  expect(reload).not.toHaveBeenCalled();
  expect(covered).toEqual([]);
  await vi.advanceTimersByTimeAsync(7 * DAY);
  // Never past the window: hidden, but kept, as nobody has said that the adult has lost it (roll-80 Q07 J01-4).
  expect(covered).toEqual([true]); expect(reload).not.toHaveBeenCalled();
});

it.each([["online", null], ["online", "a"], ["return", null], ["return", "a"]] as const)(
  "keeps what is typed when an offline plan's time runs out, until the server answers on %s with %s (roll-80 Q07 J01-4)", async (how, who) => {
    let up = false;
    const offer = vi.fn();
    stop = watchSession({ owner: "a", backup: "", expires: Date.now() + HOUR }, async () => { if (!up) throw new TypeError("Load failed"); return who && answer(who); },
      reload as () => void, { cover: (hidden) => covered.push(hidden), offer });
    // A sleep, in which timers stood still.
    vi.setSystemTime(Date.now() + 2 * HOUR);
    page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(covered).toEqual([true]); expect(offer).toHaveBeenLastCalledWith(expect.any(Function), true); expect(reload).not.toHaveBeenCalled();
    up = true;
    if (how === "online") window.dispatchEvent(new Event("online")); else page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    expect(covered).toEqual(who ? [true, false] : [true]); expect(reload).toHaveBeenCalledTimes(who ? 0 : 1);
  });
it("doesn't ask without pause when a sign-in that is ending goes offline before its warning (roll-80 Q07 J01-5)", async () => {
  phone.onLine = false;
  allowed.mockResolvedValue({ ...answer(), backup: "", expires: Date.now() + 5 * HOUR });
  const check = vi.fn(offline);
  const ending = vi.fn();
  // The clock jumps past the warning and the end, as in a sleep.
  stop = watchSession({ owner: "a", backup: "key", expires: Date.now() + HOUR, ends: true }, check, reload as () => void, { cover: (hidden) => covered.push(hidden), ending });
  vi.setSystemTime(Date.now() + 5 * HOUR - ENDING_MS + 1000 - RENEW_MS);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  const asked = check.mock.calls.length;
  await vi.advanceTimersByTimeAsync(RENEW_MS);
  expect(check.mock.calls.length - asked).toBeLessThanOrEqual(1);
});

it("covers the page while its tab is out of sight, and until the server has answered on return (roll-106 Q05 J01-1)", async () => {
  let done: ((now: ReturnType<typeof answer> | null) => void) | undefined;
  const check = vi.fn(() => new Promise<ReturnType<typeof answer> | null>((resolve) => { done = resolve; }));
  watch(check, "key", HOUR);
  const turn = (state: string) => { page.visibilityState = state; page.dispatchEvent(new Event("visibilitychange")); };
  turn("hidden");
  expect(covered).toEqual([true]);
  // A renewal answered while nobody is looking doesn't uncover it.
  await vi.advanceTimersByTimeAsync(HOUR - RENEW_MS); done!(answer()); await settle();
  expect(covered).toEqual([true]);
  turn("visible"); await settle();
  expect(covered).toEqual([true]);
  done!(answer()); await settle();
  expect(covered).toEqual([true, false]); expect(reload).not.toHaveBeenCalled();
  // Someone else has signed in meanwhile, and this tab never heard.
  turn("hidden"); turn("visible"); await settle(); done!(answer("b")); await settle();
  expect(covered).toEqual([true, false, true]); expect(reload).toHaveBeenCalledTimes(1);
});

it("closes on waking after its time ran out, when timers stood still", async () => {
  const hour = answer();
  const check = vi.fn(async () => hour); // Not renewed: no "Keep me signed in".
  watch(check, "key", HOUR);
  vi.setSystemTime(Date.now() + 2 * DAY); // Moves the clock without firing timers.
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  expect(reload).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  page.dispatchEvent(new Event("visibilitychange"));
  expect(covered).toEqual([true]); // Nothing shows while the server is asked.
  await settle();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(covered).toEqual([true]);
});

it("carries on without a reload while a kept sign-in renews, hour after hour", async () => {
  const check = vi.fn(async () => answer());
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(3 * HOUR);
  expect(reload).not.toHaveBeenCalled();
  expect(check).toHaveBeenCalledTimes(3);
  expect(extend).toHaveBeenCalledTimes(3);
  expect(covered).toEqual([]);
});

it("carries on after a sleep past the end when the kept sign-in renews", async () => {
  watch(async () => answer(), "key", HOUR);
  vi.setSystemTime(Date.now() + 8 * HOUR);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(covered).toEqual([true, false]);
  expect(reload).not.toHaveBeenCalled();
});

it.each([
  ["another adult, or access that changed", async () => answer()],
  ["the end confirmed", async () => null],
])("closes at the end, not before, on %s", async (what, reply) => {
  extend.mockReturnValue(false);
  const end = Date.now() + HOUR;
  const check = async () => what === "the end confirmed" && Date.now() < end ? offline() : reply();
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR - 1);
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  await settle();
  expect(reload).toHaveBeenCalledTimes(1);
});

it.each([
  ["signed out elsewhere", async () => null],
  ["another adult", async () => answer("b")],
])("closes at once when the server says %s, near the end or when the page is looked at again (A06 J01-6)", async (_, check) => {
  extend.mockReturnValue(false);
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR - RENEW_MS);
  expect(covered).toEqual([true]);
  expect(reload).toHaveBeenCalledTimes(1);
  stop?.(); reload.mockClear(); covered = [];
  watch(check, "key", HOUR);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(covered).toEqual([true]);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("keeps the page when it is looked at again and the answer is the same", async () => {
  watch(async () => answer(), "key", HOUR);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(covered).toEqual([]);
  expect(reload).not.toHaveBeenCalled();
});

it("never asks in a loop when the last questions fail (A06 J01-10)", async () => {
  const check = vi.fn(offline);
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR);
  expect(check).toHaveBeenCalledTimes(4); // 45, 30 and 15 seconds before, and at the end.
  await vi.advanceTimersByTimeAsync(HOUR);
  expect(check).toHaveBeenCalledTimes(7); // Three more, then only when asked.
  expect(reload).not.toHaveBeenCalled();
});

it("asks a last time at the end, because a clock running fast asks before the server will renew", async () => {
  let asked = 0;
  const hour = answer();
  watch(async () => ++asked === 1 ? hour : answer(), "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR + 1000);
  expect(asked).toBe(2);
  expect(covered).toEqual([true, false]);
  expect(reload).not.toHaveBeenCalled();
});

it("hides at the end while an answer is still on its way, asks once however often it is woken, and never leaves the next page hidden", async () => {
  const check = vi.fn(() => new Promise<null>(() => {}));
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR - 1);
  expect(covered).toEqual([]);
  for (let i = 0; i < 5; i++) { page.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("online")); }
  expect(vi.getTimerCount()).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(covered).toEqual([true]);
  expect(check).toHaveBeenCalledTimes(1);
  stop?.(); // The adult moved to another page in the site.
  expect(covered).toEqual([true, false]);
});

it("asks again before the end when the first question got no answer", async () => {
  let up = false;
  const check = vi.fn(async () => { if (!up) { up = true; throw new TypeError("Load failed"); } return answer(); });
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR + 1000);
  expect(check).toHaveBeenCalledTimes(2);
  expect(reload).not.toHaveBeenCalled();
});

it("says once that a sign-in is about to stop, and only when the server says it will", async () => {
  const hour = answer();
  for (const ends of [true, false]) {
    const ending = vi.fn();
    stop?.();
    stop = watchSession({ owner: "a", backup: "key", expires: hour.expires, ends }, async () => hour, reload as () => void, { ending });
    await vi.advanceTimersByTimeAsync(hour.expires - ENDING_MS - 1 - Date.now());
    expect(ending).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(ENDING_MS - 1);
    expect(ending.mock.calls).toEqual(ends ? [[true]] : []);
    vi.setSystemTime(hour.expires - HOUR);
  }
});

it("does nothing after the page has gone", async () => {
  watch(async () => null);
  stop!();
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(8 * DAY);
  expect(reload).not.toHaveBeenCalled();
});

it("asks on every return, however soon (R73 J01-4)", async () => {
  let session: ReturnType<typeof answer> | null = answer();
  const check = vi.fn(async () => session);
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(10_000);
  session = null; // Signed out on another device.
  await vi.advanceTimersByTimeAsync(10_000);
  page.dispatchEvent(new Event("visibilitychange"));
  expect(covered).toEqual([]); // Agreed: it stays on show while the answer is awaited.
  await settle();
  expect(covered).toEqual([true]);
  expect(reload).toHaveBeenCalledTimes(1);
});
it.each([["on return (R73 J01-4)", 90_000], ["at the end (R73 J01-8)", HOUR]])("hides the page when a check fails %s, retries a few times, and gives the same page back", async (_, at) => {
  let up = false;
  const check = vi.fn(async () => { if (!up) throw new TypeError("Load failed"); return answer(); });
  let again: (() => void) | null = null;
  stop = watchSession({ owner: "a", backup: "key", expires: Date.now() + HOUR }, check, reload as () => void,
    { cover: (hidden) => covered.push(hidden), offer: (retry) => { again = retry; } });
  await vi.advanceTimersByTimeAsync(at);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(covered).toEqual([true]); expect(again).toBeTypeOf("function");
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  const asked = check.mock.calls.length;
  await vi.advanceTimersByTimeAsync(10 * 60_000);
  expect(check).toHaveBeenCalledTimes(asked); // Bounded.
  expect(reload).not.toHaveBeenCalled();
  up = true;
  again!();
  await settle();
  expect(covered).toEqual([true, false]); expect(again).toBeNull();
  expect(reload).not.toHaveBeenCalled();
});
it("closes a hidden page once the retry finds another adult or nobody (R73 J01-8)", async () => {
  for (const found of [null, answer("b")]) {
    let up = false; reload.mockClear(); stop?.(); covered = [];
    watch(async () => { if (!up) throw new TypeError("Load failed"); return found; }, "key", HOUR);
    page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    up = true;
    await vi.advanceTimersByTimeAsync(3_000);
    expect(covered).toEqual([true]); expect(reload).toHaveBeenCalledTimes(1);
  }
});

const back = () => page.dispatchEvent(new Event("visibilitychange"));
it("asks on return in the last minute too, and hides the page when that gets no answer (Q12 J01-4)", async () => {
  const same = answer();
  let up = true;
  const check = vi.fn(async () => { if (!up) throw new Error("no answer"); return same; });
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR - 40_000);
  const before = check.mock.calls.length;
  back(); await settle();
  expect(check).toHaveBeenCalledTimes(before + 1); expect(covered).toEqual([]);
  up = false;
  back(); await settle();
  expect(covered).toEqual([true]); expect(reload).not.toHaveBeenCalled();
});
it("asks afresh when a question was already on its way as they came back, and believes only the new answer (Q12 J01-4)", async () => {
  const answers: ((now: ReturnType<typeof answer> | null) => void)[] = [];
  const check = vi.fn(() => new Promise<ReturnType<typeof answer> | null>((resolve) => answers.push(resolve)));
  watch(check, "key", HOUR);
  back(); await settle();
  back(); back(); await settle();
  expect(check).toHaveBeenCalledTimes(1);
  answers[0](answer()); await settle();
  expect(check).toHaveBeenCalledTimes(2); expect(reload).not.toHaveBeenCalled();
  answers[1](answer("b")); await settle();
  expect(reload).toHaveBeenCalledTimes(1); expect(check).toHaveBeenCalledTimes(2);
});
it("keeps the app's page, and what is typed in it, at the end of the hour once the device lock is passed (Q12 J01-8)", async () => {
  const until = Date.now() + 5 * HOUR;
  allowed.mockResolvedValue({ ...answer(), backup: "", expires: until });
  watch(vi.fn(offline), "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR + 1000);
  expect(reload).not.toHaveBeenCalled(); expect(covered.at(-1)).toBe(false);
  // That leave has its own end too. Then the page is hidden, and still kept (roll-80 Q07 J01-4).
  allowed.mockResolvedValue(null);
  await vi.advanceTimersByTimeAsync(5 * HOUR);
  expect(covered.at(-1)).toBe(true); expect(reload).not.toHaveBeenCalled();
});
it("offers a way on, and keeps the page hidden, when the browser stops reading what is saved (Q12 J01-9)", async () => {
  extend.mockImplementation(() => { throw new Error("SecurityError"); });
  const offer = vi.fn();
  const later = answer(); later.expires += HOUR;
  stop = watchSession({ owner: "a", backup: "key", expires: Date.now() + HOUR }, async () => later, reload as () => void, { cover: (hidden) => covered.push(hidden), offer });
  await vi.advanceTimersByTimeAsync(HOUR);
  expect(covered.at(-1)).toBe(true); expect(offer).toHaveBeenLastCalledWith(reload, false);
});

it("never lets the answer from before they came back uncover the page while the newer question waits (roll-44 Q03 J01-4)", async () => {
  const answers: ((now: ReturnType<typeof answer> | null) => void)[] = [];
  watch(vi.fn(() => new Promise<ReturnType<typeof answer> | null>((resolve) => answers.push(resolve))), "key", HOUR);
  back(); await settle();
  // Asked before a long sleep, answered after it.
  vi.setSystemTime(Date.now() + HOUR + 1000);
  back(); await settle();
  expect(covered).toEqual([true]);
  answers[0](answer()); await settle();
  expect(answers).toHaveLength(2); expect(covered).toEqual([true]);
  answers[1](answer()); await settle();
  expect(covered).toEqual([true, false]); expect(reload).not.toHaveBeenCalled();
});
it("hides a plan opened offline at its end while the reconnected question hangs (roll-44 Q03 J01-8)", async () => {
  watch(vi.fn(() => new Promise<null>(() => undefined)), "", 60_000);
  window.dispatchEvent(new Event("online"));
  await vi.advanceTimersByTimeAsync(59_999);
  expect(covered).toEqual([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(covered).toEqual([true]);
});
it("waits between questions when the app may stay open without an answer (roll-44 Q03 J01-10, Q06 J01-8)", async () => {
  allowed.mockResolvedValue({ ...answer(), backup: "", expires: Date.now() + 5 * HOUR });
  const check = vi.fn(offline);
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR - 1);
  // From 45 seconds before the end, no sooner than every 15.
  expect(check.mock.calls.length).toBeGreaterThan(0); expect(check.mock.calls.length).toBeLessThanOrEqual(3);
  expect(covered).toEqual([]);
});
it("says it is the same adult only when the server does, never on the app's leave to stay open offline (roll-44 Q03 J01-5)", async () => {
  allowed.mockResolvedValue({ ...answer(), backup: "", expires: Date.now() + 5 * HOUR });
  let up = false;
  let ask!: () => Promise<boolean>;
  const confirmed = vi.fn();
  stop = watchSession({ owner: "a", backup: "key", expires: Date.now() + HOUR }, async () => { if (!up) throw new TypeError("Load failed"); return answer(); }, reload as () => void,
    { cover: (hidden) => covered.push(hidden), ask: (now) => { ask = now; }, confirmed });
  expect(await ask()).toBe(false); expect(confirmed).not.toHaveBeenCalled(); expect(covered).toEqual([]);
  up = true;
  expect(await ask()).toBe(true); expect(confirmed).toHaveBeenCalledTimes(1);
});
