/**
 * G3-SYNC database tests (`npm run test:db`): supabase/migrations/kwsync_household.sql on real PostgreSQL.
 * Values are random bytes of the right shape; the database never sees a key it could use.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { startStack } from "../scripts/local-stack/stack.mjs";

let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "sync"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3997", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
async function call<T = Record<string, unknown>>(fn: string, args: unknown[]): Promise<T> {
  const list = args.map((_, i) => "$" + (i + 1)).join(", ");
  const [row] = await rows<{ r: T }>(`select ${fn}(${list}) as r`, args);
  return row.r;
}
const b64 = (n: number) => randomBytes(n).toString("base64");
const wrapValue = () => ({ v: 1, epk: b64(91), salt: b64(32), iv: b64(12), ct: b64(48) });
const wrap = () => JSON.stringify(wrapValue());
const record = () => [b64(12), b64(24 * 1024 + 16)] as const;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const sha = (proof: string) => createHash("sha256").update(Buffer.from(proof, "base64")).digest("hex");

async function adult() {
  const subject = randomUUID();
  const [user] = await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`sync-${subject}@example.test`, subject]);
  return user.id;
}
async function household() {
  const owner = await adult(); const [iv, ct] = record();
  const made = await call<{ household: string; device: string }>("kwsync_create", [owner, randomUUID(), randomUUID(), b64(91), wrap(), iv, ct, null, null]);
  return { owner, ...made };
}
async function version(h: { owner: string; device: string }) {
  return [(await call<{ version: number }>("kwsync_state", [h.owner, h.device])).version] as const;
}
async function joined(h: { owner: string; device: string }, user?: string) {
  const token = randomUUID();
  await call("kwsync_invite", [h.owner, h.device, hash(token)]);
  const who = user ?? await adult();
  const j = await call<{ device: string }>("kwsync_join", [who, hash(token), b64(91)]);
  return { user: who, device: j.device, token };
}
const one = (device: string) => JSON.stringify({ [device]: wrapValue() });
const link = () => JSON.stringify({ v: 1, iv: b64(12), ct: b64(48) });

describe("kwsync", () => {
  it("creates a household and shows the member only their own record and masked emails", async () => {
    const h = await household();
    const state = await call<Record<string, unknown>>("kwsync_state", [h.owner, h.device]);
    expect(state).toMatchObject({ status: "active", epoch: 1, version: 1, rotate: false, hasRecovery: false });
    expect(JSON.stringify(state)).toMatch(/s•••@example\.test/);
    expect(JSON.stringify(state)).not.toContain("sync-");
    expect(await call("kwsync_state", [await adult(), h.device])).toEqual({ status: "none" });
    await expect(call("kwsync_create", [h.owner, randomUUID(), randomUUID(), b64(91), wrap(), ...record(), null, null])).rejects.toThrow(/sync_already_member/);
  });

  it("makes a new recovery code for the current key only, refused until the key has changed after someone left", async () => {
    const h = await household();
    const recovery = () => JSON.stringify({ v: 1, salt: b64(32), iv: b64(12), ct: b64(48) });
    const check = sha(b64(32));
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ hasRecovery: false, version: 1 });
    expect(await call("kwsync_set_recovery", [h.owner, h.device, 1, 0, recovery(), check])).toEqual({ ok: true, recoveryRev: 1 });
    // The plan didn't change: same version. Every approved adult sees that a code exists.
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ hasRecovery: true, version: 1, recoveryMine: true });
    expect((await call<{ recoveryMadeOn: string }>("kwsync_state", [h.owner, h.device])).recoveryMadeOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await expect(call("kwsync_set_recovery", [h.owner, h.device, 2, 1, recovery(), check])).rejects.toThrow(/sync_stale_epoch/);
    await expect(call("kwsync_set_recovery", [h.owner, h.device, 1, 1, null, check])).rejects.toThrow(/sync_invalid/);
    await expect(call("kwsync_set_recovery", [h.owner, h.device, 1, 1, recovery(), "x"])).rejects.toThrow(/sync_invalid/);
    await expect(call("kwsync_set_recovery", [await adult(), h.device, 1, 1, recovery(), check])).rejects.toThrow(/sync_not_member/);
    // Another adult replaces it: everyone sees who made the current one, so a printed code is never replaced unseen.
    const j = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    // Made over a revision that is no longer current: refused, and the code made since keeps working (Astra roll-93 Q01 J01-2).
    expect(await call("kwsync_set_recovery", [j.user, j.device, 1, 0, recovery(), check])).toEqual({ ok: false, reason: "recovery_changed", recoveryRev: 1 });
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ recoveryMine: true, recoveryRev: 1 });
    expect(await call("kwsync_set_recovery", [j.user, j.device, 1, 1, recovery(), check])).toEqual({ ok: true, recoveryRev: 2 });
    // The first adult's request, made from the screen before that change, is refused too.
    expect(await call("kwsync_set_recovery", [h.owner, h.device, 1, 1, recovery(), check])).toEqual({ ok: false, reason: "recovery_changed", recoveryRev: 2 });
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ hasRecovery: true, recoveryMine: false });
    expect(await call("kwsync_state", [j.user, j.device])).toMatchObject({ hasRecovery: true, recoveryMine: true });
    const [made] = await rows<{ by: string }>("select recovery_made_by as by from sync_households where id = $1", [h.household]);
    expect(made.by).toBe(j.user);
    // Someone left: no new code until the key has changed.
    await call("kwsync_leave", [j.user, j.device, false]);
    expect(await call("kwsync_set_recovery", [h.owner, h.device, 1, 2, recovery(), check])).toEqual({ ok: false, reason: "rotate" });
    // A key change deletes the code.
    expect(await call("kwsync_rotate", [h.owner, h.device, [], 2, ...await version(h), ...record(), one(h.device), null, link(), []])).toMatchObject({ ok: true });
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ hasRecovery: false, epoch: 2, recoveryMadeOn: null, recoveryMine: false });
    const [gone] = await rows<{ at: string | null; by: string | null }>("select recovery_made_at as at, recovery_made_by as by from sync_households where id = $1", [h.household]);
    expect(gone).toEqual({ at: null, by: null });
    // The key change that ended the code raised the revision.
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ recoveryRev: 3 });
    expect(await call("kwsync_set_recovery", [h.owner, h.device, 2, 3, recovery(), check])).toEqual({ ok: true, recoveryRev: 4 });
  });

  it("notes who made the first recovery code at the start", async () => {
    const owner = await adult(); const [iv, ct] = record();
    const recovery = JSON.stringify({ v: 1, salt: b64(32), iv: b64(12), ct: b64(48) });
    const made = await call<{ household: string; device: string }>("kwsync_create", [owner, randomUUID(), randomUUID(), b64(91), wrap(), iv, ct, recovery, sha(b64(32))]);
    expect(await call("kwsync_state", [owner, made.device])).toMatchObject({ hasRecovery: true, recoveryMine: true });
  });

  it("writes by compare-and-swap only", async () => {
    const h = await household();
    expect(await call("kwsync_put", [h.owner, h.device, 1, 1, ...record()])).toEqual({ ok: true, version: 2 });
    expect(await call("kwsync_put", [h.owner, h.device, 1, 1, ...record()])).toMatchObject({ ok: false, reason: "clash", version: 2 });
    await expect(call("kwsync_put", [await adult(), h.device, 1, 2, ...record()])).rejects.toThrow(/sync_not_member/);
  });

  it("uses an invite once, keeps the joiner pending with no record until approved", async () => {
    const h = await household(); const j = await joined(h);
    expect(await call("kwsync_state", [j.user, j.device])).toEqual({ status: "pending", household: h.household });
    await expect(call("kwsync_put", [j.user, j.device, 1, 1, ...record()])).rejects.toThrow(/sync_not_member/);
    await expect(call("kwsync_join", [await adult(), hash(j.token), b64(91)])).rejects.toThrow(/sync_invite_invalid/);
    await expect(call("kwsync_approve", [h.owner, h.device, j.device, 2, wrap(), ...await version(h), ...record()])).rejects.toThrow(/sync_stale_epoch/);
    expect(await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), 0, ...record()])).toMatchObject({ ok: false, reason: "clash" });
    expect(await call("kwsync_state", [j.user, j.device])).toMatchObject({ status: "pending" });
    expect(await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()])).toEqual({ ok: true, version: 2 });
    expect(await call("kwsync_state", [j.user, j.device])).toMatchObject({ status: "active", epoch: 1, version: 2 });
  });

  it("refuses expired invites and declines requests", async () => {
    const h = await household(); const token = randomUUID();
    await call("kwsync_invite", [h.owner, h.device, hash(token)]);
    await rows("update sync_invites set expires_at = now() - interval '1 second' where token_hash = $1", [hash(token)]);
    await expect(call("kwsync_join", [await adult(), hash(token), b64(91)])).rejects.toThrow(/sync_invite_invalid/);
    const j = await joined(h);
    await call("kwsync_decline", [h.owner, h.device, j.device]);
    expect(await call("kwsync_state", [j.user, j.device])).toEqual({ status: "none" });
  });

  it("rotates on removal: the removed device loses access, every remaining device gets the new key", async () => {
    const h = await household(); const j = await joined(h); const k = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    await call("kwsync_approve", [h.owner, h.device, k.device, 1, wrap(), ...await version(h), ...record()]);
    expect(await call("kwsync_rotate", [h.owner, h.device, [k.device], 2, 3, ...record(), one(h.device), null, link(), []]))
      .toEqual({ ok: false, reason: "devices_changed" });
    const wraps = JSON.stringify({ [h.device]: wrapValue(), [j.device]: wrapValue() });
    expect(await call("kwsync_rotate", [h.owner, h.device, [k.device], 2, 3, ...record(), wraps, null, link(), []]))
      .toEqual({ ok: true, epoch: 2, version: 4 });
    expect(await call("kwsync_state", [k.user, k.device])).toEqual({ status: "none" });
    expect(await call("kwsync_state", [j.user, j.device])).toMatchObject({ epoch: 2, keyEpoch: 2, rotate: false, links: { 2: expect.anything() } });
    await expect(call("kwsync_rotate", [h.owner, h.device, [], 3, 4, ...record(), one(h.device), null, JSON.stringify({ v: 1 }), []]))
      .rejects.toThrow(/sync_invalid/);
  });

  it("asks the others to rotate after someone leaves, and refuses writes until they do", async () => {
    const h = await household(); const j = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    await call("kwsync_leave", [j.user, j.device, true]);
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ rotate: true });
    expect(await call("kwsync_put", [h.owner, h.device, 1, 2, ...record()])).toEqual({ ok: false, reason: "rotate" });
    await call("kwsync_rotate", [h.owner, h.device, [], 2, 2, ...record(), one(h.device), null, link(), []]);
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ rotate: false, epoch: 2 });
  });

  it("refuses to approve anyone until the key has changed after someone left (Neon blocker 2)", async () => {
    const h = await household(); const j = await joined(h); const k = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    await call("kwsync_leave", [j.user, j.device, true]);
    expect(await call("kwsync_approve", [h.owner, h.device, k.device, 1, wrap(), ...await version(h), ...record()])).toEqual({ ok: false, reason: "rotate" });
    expect(await call("kwsync_state", [k.user, k.device])).toMatchObject({ status: "pending" });
    await call("kwsync_rotate", [h.owner, h.device, [], 2, (await version(h))[0], ...record(), one(h.device), null, link(), []]);
    expect(await call("kwsync_approve", [h.owner, h.device, k.device, 2, wrap(), ...await version(h), ...record()])).toMatchObject({ ok: true });
  });

  it("keeps only the latest key link, ends the recovery code on a key change, and refuses empty links", async () => {
    const owner = await adult(); const hid = randomUUID(); const dev = randomUUID(); const proof = b64(32);
    await call("kwsync_create", [owner, hid, dev, b64(91), wrap(), ...record(), JSON.stringify({ v: 1, salt: b64(32), iv: b64(12), ct: b64(48) }), sha(proof)]);
    const h = { owner, device: dev };
    await expect(call("kwsync_rotate", [owner, dev, [], 2, 1, ...record(), one(dev), null, null, []])).rejects.toThrow(/sync_invalid/);
    await expect(call("kwsync_rotate", [owner, dev, [], 2, 1, ...record(), one(dev), JSON.stringify({ v: 1, salt: b64(32), iv: b64(12), ct: b64(48) }), link(), []]))
      .rejects.toThrow(/sync_invalid/);
    await call("kwsync_rotate", [owner, dev, [], 2, 1, ...record(), one(dev), null, link(), []]);
    await call("kwsync_rotate", [owner, dev, [], 3, (await version(h))[0], ...record(), one(dev), null, link(), []]);
    const state = await call<{ links: Record<string, unknown>; hasRecovery: boolean }>("kwsync_state", [owner, dev]);
    expect(Object.keys(state.links)).toEqual(["3"]);
    expect(state.hasRecovery).toBe(false);
  });

  it("Leave on all my browsers removes the adult's other browsers even when this one was already removed", async () => {
    const h = await household(); const j = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    const second = await joined(h, j.user);
    await call("kwsync_leave", [j.user, j.device, false]);
    expect(await rows("select 1 from sync_devices where id = $1", [second.device])).toHaveLength(1);
    await call("kwsync_leave", [j.user, j.device, true]);
    expect(await rows("select 1 from sync_devices where user_id = $1", [j.user])).toHaveLength(0);
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ status: "active" });
  });

  it("deletes a household whose last approved browser left, with any browser still asking to join", async () => {
    const h = await household(); const j = await joined(h);
    await call("kwsync_leave", [h.owner, h.device, true]);
    expect(await rows("select 1 from sync_households where id = $1", [h.household])).toHaveLength(0);
    expect(await call("kwsync_state", [j.user, j.device])).toEqual({ status: "none" });
  });

  it("slows down an adult who makes too many changes, but always lets them leave", async () => {
    const h = await household();
    await rows("update sync_user_calls set calls = 200 where user_id = $1", [h.owner]);
    await expect(call("kwsync_put", [h.owner, h.device, 1, 1, ...record()])).rejects.toThrow(/sync_slow_down/);
    await rows("update sync_user_calls set window_start = now() - interval '11 minutes' where user_id = $1", [h.owner]);
    expect(await call("kwsync_put", [h.owner, h.device, 1, 1, ...record()])).toEqual({ ok: true, version: 2 });
    await rows("update sync_user_calls set calls = 500 where user_id = $1", [h.owner]);
    await call("kwsync_leave", [h.owner, h.device, false]);
    expect(await call("kwsync_state", [h.owner, h.device])).toEqual({ status: "none" });
  });

  it("deletes a member's sync rows with their account, and an empty household with its last member", async () => {
    const h = await household(); const j = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    await rows("delete from users where id = $1", [j.user]);
    expect(await rows("select 1 from sync_devices where user_id = $1", [j.user])).toHaveLength(0);
    expect(await call("kwsync_state", [h.owner, h.device])).toMatchObject({ rotate: true });
    await rows("delete from users where id = $1", [h.owner]);
    expect(await rows("select 1 from sync_households where id = $1", [h.household])).toHaveLength(0);
  });

  it("is closed to the browser roles and locks users before households", async () => {
    const grants = await rows<{ grantee: string }>(`select grantee from information_schema.role_table_grants
      where table_name in ('sync_households','sync_devices','sync_invites')`);
    expect(grants.map((g) => g.grantee).filter((g) => ["anon", "authenticated", "service_role"].includes(g))).toEqual([]);
    for (const fn of ["kwsync_active(uuid,uuid)", "kwsync_join(uuid,text,text)", "kwsync_leave(uuid,uuid,boolean)"]) {
      const [def] = await rows<{ d: string }>("select pg_get_functiondef($1::regprocedure) as d", [fn]);
      expect(def.d.indexOf("kwsync_lock_user")).toBeGreaterThan(-1);
      expect(def.d.indexOf("kwsync_lock_user")).toBeLessThan(def.d.indexOf("from sync_households"));
    }
  });
});

describe("kwsync removing an adult", () => {
  it("takes every browser of theirs, including one that asked to join while the remover decided", async () => {
    const h = await household(); const j = await joined(h);
    await call("kwsync_approve", [h.owner, h.device, j.device, 1, wrap(), ...await version(h), ...record()]);
    // The same adult asks to join from a second browser after the remover loaded the list.
    const second = await joined(h, j.user);
    const [{ id: adultId }] = await rows<{ id: string }>("select md5($1::text || $2::text) as id", [h.household, j.user]);
    const v = (await version(h))[0];
    expect(await call("kwsync_rotate", [h.owner, h.device, [], 2, v, ...record(), one(h.device), null, link(), [adultId]]))
      .toMatchObject({ ok: true, epoch: 2 });
    expect(await call("kwsync_state", [j.user, j.device])).toEqual({ status: "none" });
    expect(await call("kwsync_state", [j.user, second.device])).toEqual({ status: "none" });
    expect(await rows("select 1 from sync_devices where user_id = $1", [j.user])).toHaveLength(0);
  });

  it("refuses to remove the remover's own browser that way", async () => {
    const h = await household();
    const [{ id: self }] = await rows<{ id: string }>("select md5($1::text || $2::text) as id", [h.household, h.owner]);
    await expect(call("kwsync_rotate", [h.owner, h.device, [], 2, 1, ...record(), one(h.device), null, link(), [self]])).rejects.toThrow(/sync_invalid/);
  });
});

describe("kwsync recovery", () => {
  it("lets a signed-in member with the printed code add a new device, and no one else", async () => {
    const owner = await adult(); const hid = randomUUID(); const dev = randomUUID(); const recovery = JSON.stringify({ v: 1, salt: b64(32), iv: b64(12), ct: b64(48) });
    const proof = b64(32);
    await expect(call("kwsync_create", [owner, hid, dev, b64(91), wrap(), ...record(), recovery, null])).rejects.toThrow(/sync_invalid/);
    await call("kwsync_create", [owner, hid, dev, b64(91), wrap(), ...record(), recovery, sha(proof)]);
    expect(await call("kwsync_recovery", [owner])).toMatchObject({ household: hid, epoch: 1, version: 1, recovery: JSON.parse(recovery) });
    await expect(call("kwsync_recovery", [await adult()])).rejects.toThrow(/sync_no_recovery/);
    await expect(call("kwsync_recover", [await adult(), hid, randomUUID(), b64(91), 1, wrap(), 1, ...record(), proof])).rejects.toThrow(/sync_no_recovery/);
    // A signed-in session without the printed code changes nothing (Neon blocker 1).
    const [before] = await rows<{ ciphertext: string }>("select ciphertext from sync_households where id = $1", [hid]);
    await expect(call("kwsync_recover", [owner, hid, randomUUID(), b64(91), 1, wrap(), 1, ...record(), b64(32)])).rejects.toThrow(/sync_wrong_code/);
    await expect(call("kwsync_recover", [owner, hid, randomUUID(), b64(91), 1, wrap(), 1, ...record(), null])).rejects.toThrow(/sync_wrong_code/);
    const [after] = await rows<{ ciphertext: string }>("select ciphertext from sync_households where id = $1", [hid]);
    expect(after.ciphertext).toBe(before.ciphertext);
    expect(await rows("select 1 from sync_devices where household_id = $1", [hid])).toHaveLength(1);
    const fresh = randomUUID();
    expect(await call("kwsync_recover", [owner, hid, fresh, b64(91), 1, wrap(), 1, ...record(), proof])).toMatchObject({ ok: true, version: 2 });
    expect(await call("kwsync_state", [owner, fresh])).toMatchObject({ status: "active", rotate: false });
  });
});
