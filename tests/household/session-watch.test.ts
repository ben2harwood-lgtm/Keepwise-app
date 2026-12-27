// An open page closes when its check runs out, and a plan opened offline is checked once the phone reconnects.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OFFLINE_KEY } from "../../lib/household/browser-privacy";
import { ENDING_MS, RECHECK_MS, RENEW_MS, SEEN_MS, watchSession } from "../../lib/household/session-watch";

// The bound account is covered with the real functions in offline-reconnect.test.ts.
const [confirm, extend] = vi.hoisted(() => [vi.fn(), vi.fn()]);
vi.mock("../../lib/household/browser-privacy", async original => ({
  ...await original<typeof import("../../lib/household/browser-privacy")>(), confirmOpened: confirm, extendOpened: extend,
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

it("asks for a fresh page when the server refuses the check, such as after a new release", async () => {
  watch(async () => { throw new Error("Server Action was not found on the server"); });
  window.dispatchEvent(new Event("online"));
  await settle();
  expect(reload).toHaveBeenCalledTimes(1);
  expect(removed).not.toHaveBeenCalled();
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
  await vi.advanceTimersByTimeAsync(7 * DAY);
  expect(reload).toHaveBeenCalled(); // Never past the window.
});

it("closes on waking after its time ran out, when timers stood still", async () => {
  const hour = answer();
  const check = vi.fn(async () => hour); // Not renewed: no "Keep me signed in".
  watch(check, "key", HOUR);
  page.dispatchEvent(new Event("visibilitychange"));
  expect(reload).not.toHaveBeenCalled();
  vi.setSystemTime(Date.now() + 2 * DAY); // Moves the clock without firing timers.
  page.visibilityState = "hidden";
  page.dispatchEvent(new Event("visibilitychange"));
  expect(reload).not.toHaveBeenCalled();
  page.visibilityState = "visible";
  expect(check).not.toHaveBeenCalled(); // An online page isn't asked about early.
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
  ["another adult, or access that changed", async () => answer(), false],
  ["no answer", offline, true],
])("closes at the end, not before, on %s", async (_, check, same) => {
  extend.mockReturnValue(same);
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
  expect(reload).not.toHaveBeenCalled(); // Only just asked.
  await vi.advanceTimersByTimeAsync(SEEN_MS);
  page.dispatchEvent(new Event("visibilitychange"));
  await settle();
  expect(covered).toEqual([true]);
  expect(reload).toHaveBeenCalledTimes(1);
});

it("keeps the page when it is looked at again and there is no answer, or the same one", async () => {
  for (const check of [offline, async () => answer()]) {
    watch(check, "key", HOUR);
    await vi.advanceTimersByTimeAsync(SEEN_MS);
    page.dispatchEvent(new Event("visibilitychange"));
    await settle();
    stop?.();
  }
  expect(covered).toEqual([]);
  expect(reload).not.toHaveBeenCalled();
});

it("never asks in a loop when the last questions fail (A06 J01-10)", async () => {
  const check = vi.fn(offline);
  watch(check, "key", HOUR);
  await vi.advanceTimersByTimeAsync(HOUR);
  expect(check).toHaveBeenCalledTimes(4); // 45, 30 and 15 seconds before, and at the end.
  expect(reload).toHaveBeenCalledTimes(1);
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
