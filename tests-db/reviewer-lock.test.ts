/**
 * Store-review sign-in lockout (`npm run test:db`): kws_reviewer_lock.sql. Five wrong codes in a row lock the
 * review sign-in for six hours; a good code clears the count; only the service role can call the functions.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
const locked = async () => (await rows<{ kws_reviewer_locked: boolean }>("select kws_reviewer_locked()"))[0].kws_reviewer_locked;

describe("review sign-in lockout", () => {
  it("starts unlocked, counts failures and locks on the fifth", async () => {
    await rows("delete from kws_reviewer_lock"); // a reused local database starts clean
    expect(await locked()).toBe(false);
    for (let i = 0; i < 4; i++) await rows("select kws_reviewer_failed()");
    expect(await locked()).toBe(false);
    await rows("select kws_reviewer_failed()");
    expect(await locked()).toBe(true);
    const [row] = await rows<{ failures: number; hours: number }>(
      "select failures, extract(epoch from (locked_until - now())) / 3600 as hours from kws_reviewer_lock");
    expect(row.failures).toBe(0);
    expect(Number(row.hours)).toBeGreaterThan(5.9);
    expect(Number(row.hours)).toBeLessThanOrEqual(6);
  });
  it("opens again when the lock time has passed, and a good code clears a partial count", async () => {
    await rows("update kws_reviewer_lock set locked_until = now() - interval '1 minute'");
    expect(await locked()).toBe(false);
    await rows("select kws_reviewer_failed()");
    await rows("select kws_reviewer_failed()");
    await rows("select kws_reviewer_reset()");
    for (let i = 0; i < 4; i++) await rows("select kws_reviewer_failed()");
    expect(await locked()).toBe(false);
  });
  it("is closed to the public and sign-in roles", async () => {
    const [row] = await rows<{ anon: boolean; authed: boolean; service: boolean }>(
      `select has_function_privilege('anon', 'kws_reviewer_locked()', 'execute') as anon,
              has_function_privilege('authenticated', 'kws_reviewer_failed()', 'execute') as authed,
              has_function_privilege('service_role', 'kws_reviewer_failed()', 'execute') as service`);
    expect(row.anon).toBe(false); expect(row.authed).toBe(false); expect(row.service).toBe(true);
  });
});
