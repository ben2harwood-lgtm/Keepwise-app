import { afterAll, beforeAll, expect, it } from "vitest";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { startStack } from "../scripts/local-stack/stack.mjs";

let stack: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const port = (probe.address() as AddressInfo).port;
      probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "plus-interest"), pgPort,
    apiPort: 0, appUrl: "http://localhost:3998", reset: true });
});
afterAll(async () => { await stack?.stop(); });

const register = (receipt: string) =>
  stack.sql("select kw_plus_register('adult@example.test', 'Once', 'from@example.test', $1)", [receipt.repeat(64)]);
const claimSql = "select * from kw_plus_claim('from@example.test', 'Once')";
const claim = async () => (await stack.sql(claimSql)).rows;

it("preserves the first receipt on repeat registration, honours withdrawal and races only one handoff", async () => {
  await register("a");
  await register("b");
  const rows = (await stack.sql("select consent_text, sender_from, consented_at from plus_interest")).rows;
  expect(rows).toEqual([{ consent_text: "Once", sender_from: "from@example.test", consented_at: expect.anything() }]);
  expect((await stack.sql("select kw_plus_withdraw(repeat('c',64)) as ok")).rows[0].ok).toBe(false);
  expect((await stack.sql("select kw_plus_withdraw(repeat('a',64)) as ok")).rows[0].ok).toBe(true);
  expect(await claim()).toEqual([]);
  await register("c");
  expect((await stack.sql("select * from kw_plus_claim('another@example.test', 'Once')")).rows).toEqual([]);
  expect((await stack.sql("select * from kw_plus_claim('from@example.test', 'Other')")).rows).toEqual([]);
  const other = await stack.connect();
  try {
    await other.query("set role service_role");
    const [first, second] = await Promise.all([claim(), other.query(claimSql)]);
    expect([...first, ...second.rows]).toEqual([{ email: "adult@example.test", id: expect.any(String) }]);
  } finally {
    await other.end();
  }
  expect(await claim()).toEqual([]);
  expect((await stack.sql("select kw_plus_register('adult@example.test','Once','from@example.test',repeat('d',64)) as ok")).rows[0].ok).toBe(false);
  expect(await claim()).toEqual([]);
});

it("does not grant browsers direct access to the data or operations", async () => {
  for (const role of ["anon", "authenticated"]) {
    for (const fn of ["kw_plus_register(text,text,text,text)", "kw_plus_withdraw(text)", "kw_plus_claim(text,text)"]) {
      expect((await stack.sql("select has_function_privilege($1,$2,'execute') as ok", [role, fn])).rows[0].ok).toBe(false);
    }
    expect((await stack.sql("select has_table_privilege($1,'plus_interest','select') as ok", [role])).rows[0].ok).toBe(false);
  }
});
