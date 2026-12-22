/**
 * Sharing is held off in this build (lib/sync/held.ts, read first by lib/sync/switch.ts): the member tools add child details to the
 * household map, and the hold that keeps them back until an adult agrees is not in this build. Whatever the
 * switches say, sharing is never live: the API, the screens, the session and the legal pages all read syncLive().
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } })) }));
vi.mock("../lib/access", () => ({ hasLibraryAccess: () => true }));
vi.mock("../lib/db", () => ({ getDb: () => ({}) }));
vi.mock("../lib/sync/server", async (original) => ({
  ...await original<typeof import("../lib/sync/server")>(), handleSync: vi.fn(async () => ({ status: 200, body: { ok: true } })),
}));
import { handleSync } from "../lib/sync/server";
import { sharingHeld } from "../lib/sync/held";
import { syncDisclosed, syncLive, syncPaused } from "../lib/sync/switch";
import { POST as sync } from "../app/api/sync/route";

const ORIGIN = "http://localhost:3000";
const device = "6f1c2f4e-3b1a-4c5d-8e9f-0a1b2c3d4e5f";
const call = (action: string) => sync(new Request(`${ORIGIN}/api/sync`, {
  method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify({ action, device, everywhere: true }),
}));
// Every switch that could open sharing, alone and together.
const OPENING: Array<Record<string, string>> = [
  {}, { LAUNCH_ALL: "1" }, { KEEPWISE_RELEASE: "r1" }, { LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r1" },
  { LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r1", KEEPWISE_DASHBOARD_COPY: "notice,sharing-details,w3-birthday,w3-school,w3-homes,w3-learn" },
  { LAUNCH_ALL: "1", KEEPWISE_STUDY: "1" }, { LAUNCH_ALL: "1", KEEPWISE_PREVIEW: "1" },
];
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
const set = (env: Record<string, string>) => { vi.unstubAllEnvs(); vi.stubEnv("APP_URL", ORIGIN); for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v); };

describe("sharing is held off in this build", () => {
  it("the hold is on", () => expect(sharingHeld()).toBe(true));

  it.each(OPENING)("never live, and the API serves nothing (%o)", async (env) => {
    set(env);
    expect(syncLive()).toBe(false);
    expect(syncLive("1", "r1", undefined)).toBe(false);
    expect(syncPaused()).toBe(false);
    expect(syncDisclosed()).toBe(false);
    for (const action of ["state", "put", "rotate", "start", "join", "approve", "recovery", "leave"]) expect((await call(action)).status, action).toBe(404);
    expect(handleSync).not.toHaveBeenCalled();
  });

  it("paused (SYNC_PAUSED=1, even with LAUNCH_ALL) still lets an adult leave, and nothing else", async () => {
    for (const env of [{ SYNC_PAUSED: "1" }, { SYNC_PAUSED: "1", LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r1" }] as Array<Record<string, string>>) {
      set(env);
      expect(syncLive()).toBe(false);
      expect(syncPaused()).toBe(true);
      // Refused before the sync handler runs (403 sync_paused, or 400 for a request without a device).
      for (const action of ["state", "put", "rotate", "start", "join", "approve", "recovery"]) expect([400, 403], action).toContain((await call(action)).status);
      expect(handleSync).not.toHaveBeenCalled();
      expect((await call("leave")).status).toBe(200);
      expect(handleSync).toHaveBeenCalledTimes(1);
      vi.clearAllMocks();
    }
  });

  it("the Sharing page shows the switched-off screen, never the one that starts or joins sharing", async () => {
    set({ LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r1", KEEPWISE_DASHBOARD_COPY: "notice,sharing-details" });
    const { default: SharingPage } = await import("../app/library/household/sharing/page");
    const html = renderToStaticMarkup(await SharingPage());
    expect(html).toContain("Sharing the plan between adults is being tested and isn’t switched on yet.");
    expect(html).not.toMatch(/Start sharing|Ask to join/);
  });

});
