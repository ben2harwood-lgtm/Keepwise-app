import { afterEach, beforeEach, expect, it, vi } from "vitest";

beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
afterEach(() => vi.useRealTimers());
const load = () => import("../../lib/household/server-day");
const at = (day: string) => Date.parse(`${day}T12:00:00Z`);

it("goes by the server's date when this device's clock is wrong", async () => {
  vi.setSystemTime(at("2028-02-11"));
  const { serverTimeKnown, trustedToday, trustServerTime } = await load();
  expect(serverTimeKnown()).toBe(false);
  trustServerTime(at("2027-01-11"), Date.now());
  expect(serverTimeKnown()).toBe(true);
  expect(trustedToday()).toBe("2027-01-11");
});

it("learns nothing from a signed-out answer, or one that arrives after the phone slept", async () => {
  vi.setSystemTime(at("2027-01-11"));
  const { serverTimeKnown, trustedToday, trustServerTime } = await load();
  trustServerTime(undefined, Date.now());
  trustServerTime(at("2027-01-01"), Date.now() - 60_000);
  expect(serverTimeKnown()).toBe(false);
  expect(trustedToday()).toBe("2027-01-11");
});
