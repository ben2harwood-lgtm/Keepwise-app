import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/access", () => ({ hasLibraryAccess: () => true }));
vi.mock("../lib/sync/leave", () => ({ leaveAllHouseholds: vi.fn(async () => 1), householdBrowsers: vi.fn(async () => 1) }));
vi.mock("../lib/sync/server", async (original) => ({
  ...await original<typeof import("../lib/sync/server")>(), handleSync: vi.fn(async () => ({ status: 200, body: { ok: true } })),
}));
// These routes are checked with sharing held, whatever the build holds, so they are checked the same way before and after
// it opens. tests/sync-held.test.ts checks the real hold against its launch line and what the API serves once it is off.
vi.mock("../lib/sync/held", async (original) => ({ ...await original<typeof import("../lib/sync/held")>(), sharingHeld: () => true }));
import { getAdultSession } from "../lib/auth/session";
import { leaveAllHouseholds } from "../lib/sync/leave";
import { handleSync } from "../lib/sync/server";
import { POST as sync } from "../app/api/sync/route";
import { adultTag } from "../lib/household/adult-tag";
import { POST as leave } from "../app/api/account/household/route";
import { pendingOpen } from "./helpers/switch-state";

const ORIGIN = "http://localhost:3000";
const authenticated = { status: "authenticated", user: { id: "adult", email: "adult@example.test" } } as Awaited<ReturnType<typeof getAdultSession>>;
const device = "6f1c2f4e-3b1a-4c5d-8e9f-0a1b2c3d4e5f";
const syncCall = (body: unknown) => sync(new Request(`${ORIGIN}/api/sync`, {
  method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body),
}));
const leaveCall = (body = `action=leave&owner=${adultTag("adult")}`, origin = ORIGIN) => leave(new Request(`${ORIGIN}/api/account/household`, {
  method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body,
}));
afterEach(() => { vi.clearAllMocks(); vi.unstubAllEnvs(); });

it("sync is off (404) on the free site, the preview site and by default, even with LAUNCH_ALL", async () => {
  vi.stubEnv("APP_URL", ORIGIN); vi.mocked(getAdultSession).mockResolvedValue(authenticated);
  for (const env of [{}, { LAUNCH_ALL: "1", KEEPWISE_PREVIEW: "1" }, { LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r0" },
    { SYNC_PAUSED: "1", KEEPWISE_PREVIEW: "1" }] as Array<Record<string, string>>) {
    vi.unstubAllEnvs(); vi.stubEnv("APP_URL", ORIGIN);
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    expect((await syncCall({ action: "recovery" })).status, JSON.stringify(env)).toBe(404);
    expect((await leaveCall()).status, JSON.stringify(env)).toBe(404);
  }
  expect(handleSync).not.toHaveBeenCalled(); expect(leaveAllHouseholds).not.toHaveBeenCalled();
});

it("while paused, sync accepts only leaving", async () => {
  vi.stubEnv("APP_URL", ORIGIN); vi.stubEnv("SYNC_PAUSED", "1"); vi.mocked(getAdultSession).mockResolvedValue(authenticated);
  const refused = await syncCall({ action: "recovery" });
  expect(refused.status).toBe(403); expect(await refused.json()).toEqual({ error: "sync_paused" });
  expect(handleSync).not.toHaveBeenCalled();
  expect((await syncCall({ action: "leave", device, everywhere: true })).status).toBe(200);
  expect(handleSync).toHaveBeenCalledTimes(1);
});

it("the account page can leave every household, live or paused, same origin and signed in only", async () => {
  vi.stubEnv("APP_URL", ORIGIN); vi.stubEnv("SYNC_PAUSED", "1");
  expect((await leaveCall(undefined, "https://other.test")).status).toBe(403);
  for (const body of ["action=stay", "action=leave", "action=leave&user=other", ""]) expect((await leaveCall(body)).status).toBe(400);
  vi.mocked(getAdultSession).mockResolvedValue({ status: "absent", user: null });
  expect((await leaveCall()).headers.get("location")).toBe("/sign-in?next=%2Faccount");
  expect(leaveAllHouseholds).not.toHaveBeenCalled();
  vi.mocked(getAdultSession).mockResolvedValue(authenticated);
  // A page the last adult left open never takes this one out of their household (Astra roll-96 Q01 J01-1).
  expect((await leaveCall(`action=leave&owner=${adultTag("another")}`)).headers.get("location")).toBe("/account?result=held");
  expect(leaveAllHouseholds).not.toHaveBeenCalled();
  const done = await leaveCall();
  expect(done.status).toBe(303); expect(done.headers.get("location")).toBe("/account?result=left");
  expect(leaveAllHouseholds).toHaveBeenLastCalledWith({}, "adult");
  // A page made for another adult, who has since signed out here: this adult's households stay as they are (Astra roll-93 Q03 J01-6).
  vi.mocked(leaveAllHouseholds).mockClear();
  const stale = await leaveCall(`action=leave&owner=${encodeURIComponent(adultTag("someone-else"))}`);
  expect(stale.headers.get("location")).toBe("/account?result=held");
  expect(leaveAllHouseholds).not.toHaveBeenCalled();
  vi.mocked(leaveAllHouseholds).mockRejectedValueOnce(new Error("sync_unavailable"));
  expect((await leaveCall()).headers.get("location")).toBe("/account?result=held");
  // Sharing is held off in this build (lib/sync/held.ts), so LAUNCH_ALL alone no longer opens it.
  vi.unstubAllEnvs(); vi.stubEnv("APP_URL", ORIGIN); vi.stubEnv("LAUNCH_ALL", "1");
  expect((await leaveCall()).status).toBe(404);
});

it("household library access is looked up only while sharing is live (same switch as the API and legal pages)", () => {
  const session = readFileSync("lib/auth/session.ts", "utf8");
  expect(session).toContain('import { syncLive } from "../sync/switch";');
  expect(session).toMatch(/syncLive\(\) \? db\.rpc\("kws_household_window"/);
});

it("middleware lets /api/sync through while paused (leave only), and not when off, on the preview site or R0", async () => {
  const { NextRequest } = await import("next/server");
  const { serve: middleware } = await import("../middleware");
  const status = (env: Record<string, string>) => {
    vi.unstubAllEnvs(); for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    const response = middleware(new NextRequest(`${ORIGIN}/api/sync`, { method: "POST" }));
    return response.status === 404 ? 404 : response.headers.get("x-middleware-next") === "1" ? "next" : response.status;
  };
  // Once /api/sync is on the launch list (LAUNCH_PENDING), the middleware passes it on and the route's own hold decides
  // (the 404s in the first test above); until then the middleware refuses it.
  expect(status({})).toBe(pendingOpen("/api/sync") ? "next" : 404);
  expect(status({ SYNC_PAUSED: "1" })).toBe("next");
  expect(status({ SYNC_PAUSED: "1", KEEPWISE_RELEASE: "r0" })).toBe(404);
  expect(status({ LAUNCH_ALL: "1" })).toBe("next");
});
