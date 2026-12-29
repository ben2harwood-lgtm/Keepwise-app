import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => { vi.resetModules(); vi.useFakeTimers({ toFake: ["Date", "performance"] }); vi.setSystemTime(at("2028-02-11")); });
afterEach(() => vi.useRealTimers());
const load = () => import("../../lib/household/server-day");
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);
const HOUR = 3_600_000;

it("goes by the server's date, however this device's clock is set", async () => {
  const { serverDay, shownDay, trustServerTime } = await load();
  expect([serverDay(), shownDay()]).toEqual([null, "2028-02-11"]);
  trustServerTime(at("2027-01-11"), performance.now(), Date.now());
  expect([serverDay(), shownDay()]).toEqual(["2027-01-11", "2027-01-11"]);
  vi.advanceTimersByTime(24 * HOUR);
  expect(serverDay()).toBe("2027-01-12");
});

it("stops saying what day it is once the clock is moved or the phone has slept (roll-31 Q03 J01-8)", async () => {
  const { serverDay, trustServerTime } = await load();
  trustServerTime(at("2027-01-11"), performance.now(), Date.now());
  // Only the clock moves. The page's own timer doesn't.
  vi.setSystemTime(Date.now() + 40 * 24 * HOUR);
  expect(serverDay()).toBeNull();
  // It stays unknown when the clock is put back, until the server is asked again.
  vi.setSystemTime(Date.now() - 40 * 24 * HOUR);
  expect(serverDay()).toBeNull();
  trustServerTime(at("2027-01-11"), performance.now(), Date.now());
  expect(serverDay()).toBe("2027-01-11");
});

it("forgets the day after a signed-out or failed answer, and learns nothing from a slow one", async () => {
  const { serverDay, trustServerTime } = await load();
  trustServerTime(at("2027-01-11"), performance.now(), Date.now());
  trustServerTime(undefined, performance.now(), Date.now());
  expect(serverDay()).toBeNull();
  trustServerTime(at("2027-01-01"), performance.now() - 60_000, Date.now() - 60_000);
  expect(serverDay()).toBeNull();
});

it("learns nothing from an answer that a phone slept through (roll-61 Q01 J01-3)", async () => {
  const { serverDay, trustServerTime } = await load();
  const asked = performance.now(), clock = Date.now();
  // The answer comes at once, then the phone sleeps for five days before the page reads it. Its timer stands still.
  vi.setSystemTime(clock + 5 * 24 * HOUR);
  trustServerTime(at("2027-01-11"), asked, clock);
  expect(serverDay()).toBeNull();
  trustServerTime(at("2027-01-16"), performance.now(), Date.now());
  expect(serverDay()).toBe("2027-01-16");
});
