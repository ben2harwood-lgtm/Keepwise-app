// A4: the server's answer that decides offline opening: library access, and the window measured on its own clock.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { browserSession } from "../../lib/household/browser-session";
import { KEEP_SECONDS } from "../../lib/auth/renewal";
import { OFFLINE_KEPT_WINDOW_MS, OFFLINE_WINDOW_MS } from "../../lib/household/offline-window";
import { cookiesOf } from "../helpers/sign-in-cookies";
const HERE = cookiesOf("adult-a");

const session = vi.hoisted(() => vi.fn());
const enabled = vi.hoisted(() => vi.fn(() => true));
vi.mock("../../lib/pwa/app-offline", () => ({ appOfflineEnabled: enabled }));
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [...jar].map(([name, value]) => ({ name, value })), has: (name: string) => jar.has(name), get: (name: string) => jar.has(name) ? { value: jar.get(name)! } : undefined }) }));
afterEach(() => vi.restoreAllMocks());

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const token = (proved?: number) => ["h", Buffer.from(JSON.stringify({
  ...(proved ? { amr: [{ method: "otp", timestamp: Math.floor(proved / 1000) }] } : {}),
})).toString("base64url"), "s"].join(".");
/** What the browser holds: a sign-in without the tick, or one with it (both cookies carry the same mark). */
function signIn(proved?: number, mark?: string, keptMark = mark) {
  jar.clear();
  jar.set("kw_adult_current", HERE.mark); jar.set(HERE.session, token(proved));
  if (mark) jar.set(HERE.renew, `${mark}.provider-token`);
  if (keptMark) jar.set(HERE.kept, keptMark);
}
const MARK = "a".repeat(32);
beforeEach(() => signIn());

const user = (paid: boolean) => ({ id: "adult-a", email: "a@example.test", hasPaidPurchase: paid, isCurrent: paid, isAdmin: false });

it.each([[true, true], [false, false]])("reports library access (%s) without the id or email", async (paid, member) => {
  const now = Date.now();
  session.mockResolvedValue({ status: "authenticated", user: user(paid), expiresAt: (now + 30 * 60_000) / 1000 });
  const answer = await browserSession();
  expect(answer?.member).toBe(member);
  expect(JSON.stringify(answer)).not.toMatch(/adult-a|example\.test/);
});

it("measures the offline window from the server's own time, never longer than an hour without the tick", async () => {
  const now = Date.UTC(2026, 11, 21, 12);
  vi.spyOn(Date, "now").mockReturnValue(now);
  for (const [left, offline] of [[20 * 60_000, 20 * 60_000], [7 * 86_400_000, OFFLINE_WINDOW_MS], [-5_000, 0]]) {
    session.mockResolvedValue({ status: "authenticated", user: user(true), expiresAt: (now + left) / 1000 });
    expect((await browserSession())?.offline).toBe(offline);
  }
});

it("gives no offline window without library access, and never past the access end the server knows", async () => {
  const now = Date.UTC(2026, 11, 21, 12);
  vi.spyOn(Date, "now").mockReturnValue(now);
  const expiresAt = (now + 30 * 60_000) / 1000;
  session.mockResolvedValue({ status: "authenticated", user: user(false), expiresAt });
  expect((await browserSession())?.offline).toBe(0);
  const ending = { ...user(true), accessEndsAt: new Date(now + 5 * 60_000).toISOString() };
  session.mockResolvedValue({ status: "authenticated", user: ending, expiresAt });
  expect(await browserSession()).toMatchObject({ member: true, offline: 5 * 60_000 });
});

it("gives 7 days with the tick, never past 30 days from the last emailed code or the end of access", async () => {
  const now = Date.UTC(2026, 11, 21, 12);
  vi.spyOn(Date, "now").mockReturnValue(now);
  const expiresAt = (now + 30 * 60_000) / 1000;
  const paid = { status: "authenticated", user: user(true), expiresAt };
  for (const [age, offline] of [
    [0, OFFLINE_KEPT_WINDOW_MS], [23 * DAY, 7 * DAY], [27 * DAY, 3 * DAY], [KEEP_SECONDS * 1000 - 10 * 60_000, 10 * 60_000],
  ]) {
    signIn(now - age, MARK);
    session.mockResolvedValue(paid);
    expect((await browserSession())?.offline).toBe(offline);
  }
  signIn(now, MARK);
  session.mockResolvedValue({ ...paid, user: { ...user(true), accessEndsAt: new Date(now + 2 * DAY).toISOString() } });
  expect((await browserSession())?.offline).toBe(2 * DAY);
  session.mockResolvedValue({ ...paid, user: { ...user(true), accessEndsAt: "not a date" } });
  expect((await browserSession())?.offline).toBe(0);
  session.mockResolvedValue({ ...paid, user: user(false) });
  expect((await browserSession())?.offline).toBe(0);
});

it("keeps to the sign-in's hour without the tick, or when the emailed code's time is missing or in the future", async () => {
  const now = Date.UTC(2026, 11, 21, 12);
  vi.spyOn(Date, "now").mockReturnValue(now);
  session.mockResolvedValue({ status: "authenticated", user: user(true), expiresAt: (now + 30 * 60_000) / 1000 });
  for (const visit of [() => signIn(now), () => signIn(now, undefined, MARK), () => signIn(undefined, MARK), () => signIn(now + DAY, MARK)]) {
    visit();
    expect((await browserSession())?.offline).toBe(30 * 60_000);
  }
});

it("answers signed out when a late renewal put the cookies back after a sign-out", async () => {
  session.mockResolvedValue({ status: "authenticated", user: user(true), expiresAt: Date.now() / 1000 + 1800 });
  signIn(Date.now(), MARK, "b".repeat(32));
  expect(await browserSession()).toBeNull();
  jar.delete(HERE.kept);
  expect(await browserSession()).toBeNull();
});

it("gives no offline window while the app's offline switch is off", async () => {
  session.mockResolvedValue({ status: "authenticated", user: user(true), expiresAt: Date.now() / 1000 + 1800 });
  signIn(Date.now(), MARK);
  enabled.mockReturnValueOnce(false);
  expect(await browserSession()).toMatchObject({ member: true, offline: 0 });
  expect((await browserSession())?.offline).toBe(OFFLINE_KEPT_WINDOW_MS);
});
