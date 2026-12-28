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
import { handleSync, newInviteToken, readSyncRequest } from "../lib/sync/server";
import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, sealKeyLink, sealRecord, wrapForDevice } from "../lib/sync/crypto";
import { sharingHeld } from "../lib/sync/held";
import { syncDisclosed, syncLive, syncPaused } from "../lib/sync/switch";
import { POST as sync } from "../app/api/sync/route";

const ORIGIN = "http://localhost:3000";
const D = "6f1c2f4e-3b1a-4c5d-8e9f-0a1b2c3d4e5f";
const U = "0b5e7d2c-1a3f-4c6e-8b9d-7e2f4a6c8d10";
const b64 = (n: number) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255)).toString("base64");
/** A well-formed request for every action the sync route knows (lib/sync/server.ts readSyncRequest), so each reaches the switch. */
async function everyAction(): Promise<Array<Record<string, unknown>>> {
  const keys = await makeDeviceKeys(); const raw = makeHouseholdKey();
  const wrapped = await wrapForDevice(raw, keys.publicKey, { household: U, device: D, epoch: 1 });
  const sealed = await sealRecord(await importHouseholdKey(raw), { v: 1 }, { household: U, epoch: 1, version: 1 });
  const link = await sealKeyLink(await importHouseholdKey(makeHouseholdKey()), raw, U, 2);
  const publicKey = keys.publicKey;
  return [
    { action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null },
    { action: "state", device: D }, { action: "invite", device: D, tokenHash: "a".repeat(64) }, { action: "cancel-invites", device: D },
    { action: "recovery" },
    { action: "recover", household: U, device: D, publicKey, epoch: 1, wrapped, base: 1, ...sealed, proof: b64(32) },
    { action: "put", device: D, epoch: 1, base: 1, ...sealed },
    { action: "join", token: newInviteToken(), publicKey },
    { action: "approve", device: D, target: U, epoch: 1, wrapped, base: 1, ...sealed },
    { action: "decline", device: D, target: U },
    { action: "rotate", device: D, remove: [], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: null, link, removeAdults: [] },
    { action: "leave", device: D, everywhere: true },
  ];
}
const call = (body: Record<string, unknown>) => sync(new Request(`${ORIGIN}/api/sync`, {
  method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: JSON.stringify(body),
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
    for (const body of await everyAction()) expect((await call(body)).status, String(body.action)).toBe(404);
    expect(handleSync).not.toHaveBeenCalled();
  });

  it("paused (SYNC_PAUSED=1, even with LAUNCH_ALL) still lets an adult leave, and nothing else", async () => {
    for (const env of [{ SYNC_PAUSED: "1" }, { SYNC_PAUSED: "1", LAUNCH_ALL: "1", KEEPWISE_RELEASE: "r1" }] as Array<Record<string, string>>) {
      set(env);
      expect(syncLive()).toBe(false);
      expect(syncPaused()).toBe(true);
      const bodies = await everyAction();
      // Every request is well formed, so each reaches the paused branch itself, not the shape check (400).
      for (const body of bodies) expect(readSyncRequest(body), String(body.action)).not.toBeNull();
      for (const body of bodies.filter((b) => b.action !== "leave")) {
        const refused = await call(body);
        expect(refused.status, String(body.action)).toBe(403);
        expect(await refused.json()).toEqual({ error: "sync_paused" });
      }
      expect(handleSync).not.toHaveBeenCalled();
      expect((await call(bodies.find((b) => b.action === "leave")!)).status).toBe(200);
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
