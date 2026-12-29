/**
 * Store-review sign-in lockout (`npm run test:db`): kws_reviewer_lock_per_account.sql. Five wrong codes in a row lock that
 * reviewer account for six hours; a good code clears the count; other accounts are not affected; only the service role
 * can call the functions.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "reviewer-lock"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3994", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const locked = async (slot = "none") => (await rows<{ locked: boolean }>(
  "select exists(select from kws_reviewer_locks where slot = $1 and locked_until > now()) as locked", [slot]))[0].locked;
const reserveSql = "select kws_reviewer_reserve('none') as attempt";
const reserve = async (slot = "none") => (await rows<{ attempt: string | null }>("select kws_reviewer_reserve($1) as attempt", [slot]))[0].attempt;
const reset = (attempt: string | null, slot = "none") => rows("select kws_reviewer_reset($1, $2)", [slot, attempt]);

describe("review sign-in lockout", () => {
  beforeEach(async () => { await rows("delete from kws_reviewer_locks"); });

  it("starts unlocked, counts failures and locks on the fifth", async () => {
    expect(await locked()).toBe(false);
    for (let i = 0; i < 4; i++) expect(await reserve()).not.toBeNull();
    expect(await locked()).toBe(false);
    expect(await reserve()).not.toBeNull();
    expect(await locked()).toBe(true);
    expect(await reserve()).toBeNull();
    const [row] = await rows<{ failures: number; hours: number }>(
      "select failures, extract(epoch from (locked_until - now())) / 3600 as hours from kws_reviewer_locks where slot = 'none'");
    expect(row.failures).toBe(0);
    expect(Number(row.hours)).toBeGreaterThan(5.9);
    expect(Number(row.hours)).toBeLessThanOrEqual(6);
  });

  it("admits only one of two sessions racing for the fifth attempt, which can still succeed", async () => {
    for (let i = 0; i < 4; i++) await reserve();
    const other = await stack.connect();
    try {
      await other.query("set role service_role");
      const [first, second] = await Promise.all([reserve(), other.query(reserveSql)]);
      const attempts = [first, second.rows[0].attempt];
      expect(attempts.filter(attempt => attempt !== null)).toHaveLength(1);
      expect(await locked()).toBe(true);
      await reset(first ?? second.rows[0].attempt);
      expect(await locked()).toBe(false);
      expect(await reserve()).not.toBeNull();
    } finally { await other.end(); }
  });

  it("opens again when the lock time has passed, and a good code clears a partial count", async () => {
    for (let i = 0; i < 5; i++) await reserve();
    await rows("update kws_reviewer_locks set locked_until = now() - interval '1 minute'");
    expect(await locked()).toBe(false);
    expect(await reserve()).not.toBeNull();
    await reset(await reserve());
    for (let i = 0; i < 4; i++) expect(await reserve()).not.toBeNull();
    expect(await locked()).toBe(false);
  });

  it("keeps guesses made after a delayed success and ignores an older success", async () => {
    const older = await reserve();
    const good = await reserve();
    for (let i = 0; i < 3; i++) await reserve();
    expect(await locked()).toBe(true);
    await reset(good);
    await reset(older);
    expect(await reserve()).not.toBeNull();
    expect(await locked()).toBe(false);
    expect(await reserve()).not.toBeNull();
    expect(await locked()).toBe(true);
    await reset(good);
    expect(await reserve()).toBeNull();
  });

  it("counts each reviewer account on its own, and refuses an unknown one", async () => {
    for (let i = 0; i < 5; i++) await reserve("none");
    expect(await locked("none")).toBe(true);
    expect(await locked("expired")).toBe(false);
    expect(await reserve("expired")).not.toBeNull();
    expect(await reserve("active")).not.toBeNull();
    // Roll-92 Q03 J01-2: the deletion account has its own guesses too (kws_reviewer_lock_deletion.sql).
    expect(await reserve("deletion")).not.toBeNull();
    expect(await locked("deletion")).toBe(false);
    await expect(reserve("someone")).rejects.toThrow();
    await reset(await reserve("expired"), "expired");
    expect(await reserve("none")).toBeNull();
  });

  it("the single counter is gone", async () => {
    const [row] = await rows<{ table: string | null; fn: boolean }>(
      "select to_regclass('kws_reviewer_lock')::text as table, exists(select from pg_proc where proname = 'kws_reviewer_reserve' and pronargs = 0) as fn");
    expect(row.table).toBeNull(); expect(row.fn).toBe(false);
  });

  it.each(["kws_reviewer_reserve(text)", "kws_reviewer_reset(text,bigint)"])("restricts %s to the service role", async fn => {
    const [row] = await rows<{ anon: boolean; authed: boolean; service: boolean }>(
      `select has_function_privilege('anon', $1::text, 'execute') as anon,
              has_function_privilege('authenticated', $1::text, 'execute') as authed,
              has_function_privilege('service_role', $1::text, 'execute') as service`, [fn]);
    expect(row.anon).toBe(false); expect(row.authed).toBe(false); expect(row.service).toBe(true);
  });
});
