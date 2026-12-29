/** Roll-113: the one count of sign-in codes and emails (`npm run test:db`): kwl_r113_signin.sql. */
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "signin-counts"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3993", reset: false });
});
afterAll(async () => { await stack?.stop(); });
beforeEach(async () => { await rows("delete from kwl_signin_counts"); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const id = (n: number) => n.toString(16).padStart(64, "0");
const SQL = "select kwl_signin_reserve($1, $2, $3, $4) as answer";
const reserve = async (kind: string, address: number, visitor: number | null, total: number | null = 1000) =>
  (await rows<{ answer: string }>(SQL, [kind, id(address), visitor === null ? null : id(visitor), total]))[0].answer;
const giveBack = (kind: string, address: number, visitor: number) => rows("select kwl_signin_give_back($1, $2, $3)", [kind, id(address), id(visitor)]);
const later = (span: string, key = "%") => rows("update kwl_signin_counts set ends_at = ends_at - $1::interval where key like $2", [span, key]);

it("stops an address after ten codes, whoever types them, and starts again after an hour", async () => {
  for (let i = 0; i < 10; i++) expect(await reserve("code", 1, 100 + i, null)).toBe("go");
  expect(await reserve("code", 1, 200, null)).toBe("stop");
  expect(await reserve("code", 2, 200, null)).toBe("go");
  await later("59 minutes"); expect(await reserve("code", 1, 201, null)).toBe("stop");
  await later("1 minute"); expect(await reserve("code", 1, 201, null)).toBe("go");
});
it("stops a visitor after thirty codes, and then they use up nobody else's", async () => {
  for (let i = 0; i < 30; i++) expect(await reserve("code", i, 1, null)).toBe("go");
  for (let i = 0; i < 12; i++) expect(await reserve("code", 500, 1, null)).toBe("stop");
  expect(await reserve("code", 500, 2, null)).toBe("go");
  expect((await rows("select uses from kwl_signin_counts where key = $1", [`code-address:${id(500)}`]))[0]).toEqual({ uses: 1 });
});
it("gives a right code back, to the address in full and to the visitor once", async () => {
  for (let i = 0; i < 9; i++) await reserve("code", 1, 1, null);
  await giveBack("code", 1, 1);
  expect(await rows("select key, uses from kwl_signin_counts")).toEqual([{ key: `code-visitor:${id(1)}`, uses: 8 }]);
});
it("lets only one of many at once have the last try", async () => {
  for (let i = 0; i < 9; i++) await reserve("code", 1, null, null);
  const others = await Promise.all(Array.from({ length: 6 }, () => stack.connect()));
  const got = await Promise.all(others.map(async (one: { query: (sql: string, args: unknown[]) => Promise<{ rows: { answer: string }[] }> }) =>
    (await one.query(SQL, ["code", id(1), null, null])).rows[0].answer));
  await Promise.all(others.map((one: { end: () => Promise<void> }) => one.end()));
  expect(got.filter((answer: string) => answer === "go")).toHaveLength(1);
});
it("waits 70 seconds between emails to an address and stops a visitor at five an hour for it, without saying that one has gone", async () => {
  expect(await reserve("email", 1, 1)).toBe("go"); expect(await reserve("email", 1, 2)).toBe("wait");
  for (let i = 0; i < 5; i++) { await later("70 seconds", "email-wait:%"); expect(await reserve("email", 1, 3)).toBe("go"); }
  await later("70 seconds", "email-wait:%");
  expect(await reserve("email", 1, 3)).toBe("stop"); expect(await reserve("email", 1, 3)).toBe("stop");
});
it("never lets one visitor use up another adult's emails, so the link still reaches them", async () => {
  for (let i = 0; i < 5; i++) { expect(await reserve("email", 1, 1)).toBe("go"); await later("70 seconds", "email-wait:%"); }
  for (let i = 0; i < 10; i++) await reserve("code", 1, 1, null);
  expect(await reserve("email", 1, 1)).toBe("stop"); expect(await reserve("code", 1, 2, null)).toBe("stop");
  expect(await reserve("email", 1, 2)).toBe("go");
});
it("ends the wait when the sender refused, and gives the place back", async () => {
  for (let i = 0; i < 7; i++) { expect(await reserve("email", 1, 1)).toBe("go"); await giveBack("email", 1, 1); }
});
it("stops a visitor after twenty emails, and everybody at the day's total", async () => {
  for (let i = 0; i < 20; i++) expect(await reserve("email", i, 1)).toBe("go");
  expect(await reserve("email", 50, 1)).toBe("stop"); expect(await reserve("email", 50, 2)).toBe("go");
  expect(await reserve("email", 51, 3, 21)).toBe("stop"); expect(await reserve("email", 51, 3, 22)).toBe("go");
  await later("24 hours"); expect(await reserve("email", 60, 4, 1)).toBe("go");
});
it("removes old rows at the next call, holds nothing but hashes, and refuses anything else", async () => {
  await reserve("code", 1, 1, null); await reserve("email", 1, 1); await later("25 hours"); await reserve("code", 2, null, null);
  expect(await rows("select key from kwl_signin_counts")).toEqual([{ key: `code-address:${id(2)}` }]);
  for (const args of [["code", "adult@example.test", null, null], ["code", id(1), "203.0.113.9", null], ["other", id(1), null, 5], ["email", id(1), null, null]]) {
    await expect(rows(SQL, args)).rejects.toThrow(/signin_count_refused/);
  }
});
it("is for the server only, and can be applied twice", async () => {
  const sql = readFileSync("supabase/migrations/kwl_r113_signin.sql", "utf8");
  const one = await stack.connect(); await one.query(sql); await one.end();
  for (const role of ["anon", "authenticated", "service_role"]) {
    const [r] = await rows<Record<string, boolean>>(`select has_table_privilege($1, 'kwl_signin_counts', 'select') as read,
      has_function_privilege($1, 'kwl_signin_reserve(text,text,text,integer)', 'execute') as reserve,
      has_function_privilege($1, 'kwl_signin_take(text,integer,interval)', 'execute') as take`, [role]);
    expect(r).toEqual({ read: false, reserve: role === "service_role", take: false });
  }
});
