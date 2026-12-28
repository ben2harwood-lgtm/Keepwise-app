import { describe, expect, it, vi } from "vitest";
import { importHouseholdKey, makeDeviceKeys, makeHouseholdKey, sealKeyLink, sealRecord, wrapForDevice } from "../../lib/sync/crypto";
import { SyncError, handleSync, readSyncRequest, tokenHash } from "../../lib/sync/server";

const U = "6f1c3c9e-4d0b-4b8a-9d6e-2a7f1c0e5b11";
const D = "0b5e7d2c-1a3f-4c6e-8b9d-7e2f4a6c8d10";
const toB64 = (n: number) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255)).toString("base64");

async function shapes() {
  const keys = await makeDeviceKeys(); const raw = makeHouseholdKey();
  const wrapped = await wrapForDevice(raw, keys.publicKey, { household: U, device: D, epoch: 1 });
  const sealed = await sealRecord(await importHouseholdKey(raw), { v: 1 }, { household: U, epoch: 1, version: 1 });
  const link = await sealKeyLink(await importHouseholdKey(makeHouseholdKey()), raw, U, 2);
  return { publicKey: keys.publicKey, wrapped, sealed, link };
}
const fakeDb = (data: unknown, error: { message: string } | null = null) => {
  const rpc = vi.fn(async () => ({ data, error }));
  return { db: { rpc } as never, rpc };
};

describe("sync request reader", () => {
  it("accepts exact shapes only", async () => {
    const { publicKey, wrapped, sealed, link } = await shapes();
    expect(readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null })).not.toBeNull();
    expect(readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null, extra: 1 })).toBeNull();
    expect(readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: "a".repeat(64) })).toBeNull();
    const recoveryWrap = { v: 1, salt: toB64(32), iv: toB64(12), ct: toB64(48) };
    expect(readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: recoveryWrap, recoveryCheck: null })).toBeNull();
    expect(readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: recoveryWrap, recoveryCheck: "a".repeat(64) })).not.toBeNull();
    const recover = { action: "recover", household: U, device: D, publicKey, epoch: 1, wrapped, base: 1, ...sealed };
    expect(readSyncRequest(recover)).toBeNull();
    expect(readSyncRequest({ ...recover, proof: toB64(32) })).not.toBeNull();
    expect(readSyncRequest({ ...recover, proof: toB64(32), epoch: 2 ** 31 })).toBeNull();
    expect(readSyncRequest({ action: "rotate", device: D, remove: [], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: recoveryWrap, link, removeAdults: [] })).toBeNull();
    expect(readSyncRequest({ action: "put", device: D, epoch: 1, base: 1, ...sealed })).not.toBeNull();
    expect(readSyncRequest({ action: "put", device: D, epoch: 0, base: 1, ...sealed })).toBeNull();
    expect(readSyncRequest({ action: "put", device: D, epoch: 1, base: 1, iv: sealed.iv, ct: sealed.ct.slice(4) })).toBeNull();
    expect(readSyncRequest({ action: "state", device: "not-a-uuid" })).toBeNull();
    expect(readSyncRequest({ action: "join", token: "short", publicKey })).toBeNull();
    expect(readSyncRequest({ action: "rotate", device: D, remove: [D, D], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: null, link, removeAdults: [] })).toBeNull();
    expect(readSyncRequest({ action: "rotate", device: D, remove: [], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: null, link, removeAdults: ["0123456789abcdef0123456789abcdef"] })).not.toBeNull();
    expect(readSyncRequest({ action: "rotate", device: D, remove: [], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: null, link, removeAdults: ["x"] })).toBeNull();
    expect(readSyncRequest({ action: "rotate", device: D, remove: [], epoch: 2, base: 1, ...sealed, wraps: { [U]: wrapped }, recovery: null })).toBeNull();
    expect(readSyncRequest({ action: "approve", device: D, target: U, epoch: 1, wrapped })).toBeNull();
    expect(readSyncRequest({ action: "approve", device: D, target: U, epoch: 1, wrapped, base: 1, ...sealed })).not.toBeNull();
    expect(readSyncRequest({ action: "drop-tables" })).toBeNull();
    expect(readSyncRequest([])).toBeNull();
  });
});

describe("sync handler", () => {
  it("refuses to start a household without a membership, before touching the database", async () => {
    const { publicKey, wrapped, sealed } = await shapes(); const { db, rpc } = fakeDb({});
    const request = readSyncRequest({ action: "create", household: U, device: D, publicKey, wrapped, ...sealed, recovery: null, recoveryCheck: null })!;
    expect(await handleSync(db, U, request, false)).toEqual({ status: 402, body: { error: "membership_required" } });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("is sent only a hash of the invite token (the browser makes the token) and stores that", async () => {
    const { db, rpc } = fakeDb({ expires: "2026-12-08T21:00:00Z" });
    const token = "t".repeat(43);
    const result = await handleSync(db, U, { action: "invite", device: D, tokenHash: tokenHash(token) }, false);
    expect(result.body).toEqual({ expires: "2026-12-08T21:00:00Z" });
    expect(rpc).toHaveBeenCalledWith("kwsync_invite", { p_user: U, p_device: D, p_token_hash: tokenHash(token) });
    expect(readSyncRequest({ action: "invite", device: D })).toBeNull();
    expect(readSyncRequest({ action: "invite", device: D, tokenHash: token })).toBeNull();
  });

  it("passes the server's user id, never one from the body", async () => {
    const { db, rpc } = fakeDb({ status: "none" });
    await handleSync(db, U, { action: "state", device: D }, true);
    expect(rpc).toHaveBeenCalledWith("kwsync_state", { p_user: U, p_device: D });
  });

  it("maps known database refusals and hides the rest", async () => {
    await expect(handleSync(fakeDb(null, { message: "sync_not_member" }).db, U, { action: "state", device: D }, true))
      .rejects.toEqual(new SyncError("sync_not_member", 403));
    await expect(handleSync(fakeDb(null, { message: "relation does not exist" }).db, U, { action: "state", device: D }, true))
      .rejects.toEqual(new SyncError("sync_unavailable", 503));
  });
});

describe("leaving", () => {
  it("everywhere uses the account-wide leave (never this browser's possibly stale id) and fails unless none remain", async () => {
    const all = fakeDb(2);
    expect(await handleSync(all.db, U, { action: "leave", device: D, everywhere: true }, false)).toEqual({ status: 200, body: {} });
    expect(all.rpc).toHaveBeenCalledWith("kws_leave_households", { adult: U });
    const stuck = fakeDb(null, { message: "leave_incomplete" });
    await expect(handleSync(stuck.db, U, { action: "leave", device: D, everywhere: true }, false)).rejects.toBeInstanceOf(SyncError);
    const one = fakeDb(null);
    await handleSync(one.db, U, { action: "leave", device: D, everywhere: false }, false);
    expect(one.rpc).toHaveBeenCalledWith("kwsync_leave", { p_user: U, p_device: D, p_everywhere: false });
  });
});
