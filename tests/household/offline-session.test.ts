// A4: the server's answer that decides offline opening: library access, and the window measured on its own clock.
import { afterEach, expect, it, vi } from "vitest";
import { browserSession } from "../../lib/household/browser-session";
import { OFFLINE_WINDOW_MS } from "../../lib/household/offline-window";

const session = vi.hoisted(() => vi.fn());
vi.mock("../../lib/auth/session", () => ({ getAdultSession: session }));
vi.mock("next/headers", () => ({ cookies: async () => ({ has: () => true, get: () => undefined }) }));
afterEach(() => vi.restoreAllMocks());

const user = (paid: boolean) => ({ id: "adult-a", email: "a@example.test", hasPaidPurchase: paid, isCurrent: paid, isAdmin: false });

it.each([[true, true], [false, false]])("reports library access (%s) without the id or email", async (paid, member) => {
  const now = Date.now();
  session.mockResolvedValue({ status: "authenticated", user: user(paid), expiresAt: (now + 30 * 60_000) / 1000 });
  const answer = await browserSession();
  expect(answer?.member).toBe(member);
  expect(JSON.stringify(answer)).not.toMatch(/adult-a|example\.test/);
});

it("measures the offline window from the server's own time, never longer than the one window", async () => {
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
