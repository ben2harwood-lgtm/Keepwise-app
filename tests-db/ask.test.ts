import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { startStack } from "../scripts/local-stack/stack.mjs";

// KW-ASK1: the counting function and tables, on a real local PostgreSQL. Counts only, erased with the account.
let stack: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  vi.stubEnv("ASK_TEST_ADULTS", "adult@example.test");
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "ask"), pgPort,
    apiPort: 0, appUrl: "http://localhost:3997", reset: true });
});
afterAll(async () => { vi.unstubAllEnvs(); await stack?.stop(); });

async function adult() {
  const subject = randomUUID();
  const { rows: [user] } = await stack.sql("insert into users(email,auth_subject) values ($1,$2) returning id",
    [subject + "@example.test", subject]);
  return { id: user.id as string, subject };
}
const take = async (actor: string | null, month: number | null, day: number | null) =>
  (await stack.sql("select kw_ask_take($1,$2,$3) as result", [actor, month, day])).rows[0].result;
const reset = () => stack.sql("delete from kw_ask_daily; delete from kw_ask_usage");

it("counts up to the monthly cap per account, then refuses", async () => {
  await reset();
  const a = await adult(), b = await adult();
  for (let i = 0; i < 30; i++) expect(await take(a.id, 30, 1000)).toEqual({ status: "ok", remaining: 29 - i });
  expect(await take(a.id, 30, 1000)).toEqual({ status: "month" });
  expect(await take(b.id, 30, 1000)).toEqual({ status: "ok", remaining: 29 });
  expect((await stack.sql("select questions from kw_ask_usage where user_id=$1", [a.id])).rows).toEqual([{ questions: 30 }]);
});

it("refuses everyone once the day's allowance is used, and fails closed on a missing or invalid cap", async () => {
  await reset();
  const a = await adult(), b = await adult();
  expect((await take(a.id, 30, 2)).status).toBe("ok");
  expect((await take(b.id, 30, 2)).status).toBe("ok");
  expect(await take(a.id, 30, 2)).toEqual({ status: "day" });
  for (const day of [0, -1, null]) expect(await take(b.id, 30, day)).toEqual({ status: "day" });
  for (const month of [0, 31, null]) expect(await take(b.id, month, 100)).toEqual({ status: "month" });
  expect(await take(null, 30, 100)).toEqual({ status: "denied" });
  expect(await take(randomUUID(), 30, 100)).toEqual({ status: "denied" });
  expect((await stack.sql("select sum(questions)::int as n from kw_ask_usage")).rows[0].n).toBe(2);
});

it("concurrent requests cannot both take the last question", async () => {
  await reset();
  const a = await adult();
  for (let i = 0; i < 29; i++) await take(a.id, 30, 1000);
  const extra = await stack.connect();
  try {
    const results = await Promise.all([
      take(a.id, 30, 1000),
      extra.query("select kw_ask_take($1,30,1000) as result", [a.id]).then((r: { rows: { result: unknown }[] }) => r.rows[0].result),
    ]);
    expect(results.map((r: unknown) => (r as { status: string }).status).sort()).toEqual(["month", "ok"]);
  } finally { await extra.end(); }
});

it("keeps outcome counts with no account reference and ignores unknown outcomes", async () => {
  await reset();
  for (const o of ["answered", "answered", "declined", "refused", "emergency", "nonsense", null]) {
    await stack.sql("select kw_ask_outcome($1)", [o]);
  }
  const { rows } = await stack.sql("select * from kw_ask_daily");
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ questions: 0, answered: 2, declined: 1, refused: 1, emergency: 1 });
  const columns = (await stack.sql(`select table_name, column_name from information_schema.columns
    where table_name in ('kw_ask_daily','kw_ask_usage') order by 1, 2`)).rows.map(r => `${r.table_name}.${r.column_name}`);
  expect(columns).toEqual(["kw_ask_daily.answered", "kw_ask_daily.day", "kw_ask_daily.declined", "kw_ask_daily.emergency",
    "kw_ask_daily.questions", "kw_ask_daily.refused", "kw_ask_usage.month", "kw_ask_usage.questions", "kw_ask_usage.user_id"]);
});

it("purges old rows on the next call and erases an account's counts with the account", async () => {
  await reset();
  const a = await adult();
  await stack.sql("insert into kw_ask_usage(user_id,month,questions) values ($1,(date_trunc('month',now())-interval '3 months')::date,5)", [a.id]);
  await stack.sql("insert into kw_ask_daily(day,questions) values (current_date-40,7)");
  await take(a.id, 30, 100);
  expect((await stack.sql("select questions from kw_ask_usage where user_id=$1", [a.id])).rows).toEqual([{ questions: 1 }]);
  expect((await stack.sql("select day from kw_ask_daily where day < current_date-35")).rows).toEqual([]);
  await stack.sql("select kwe_erase_account($1,$2)", [a.subject, randomBytes(32).toString("hex")]);
  expect((await stack.sql("select * from kw_ask_usage where user_id=$1", [a.id])).rows).toEqual([]);
});

it("purges old rows even while Ask is closed, on an outcome count, and on its own", async () => {
  const seed = async () => {
    await reset();
    const a = await adult();
    await stack.sql("insert into kw_ask_usage(user_id,month,questions) values ($1,(date_trunc('month',now() at time zone 'Europe/London')-interval '2 months')::date,5)", [a.id]);
    await stack.sql("insert into kw_ask_daily(day,questions) values ((now() at time zone 'Europe/London')::date-36,7)");
    return a;
  };
  const left = async () => ({
    usage: (await stack.sql("select count(*)::int as n from kw_ask_usage")).rows[0].n,
    daily: (await stack.sql("select count(*)::int as n from kw_ask_daily where questions = 7")).rows[0].n,
  });
  const a = await seed();
  expect(await take(a.id, 30, 0)).toEqual({ status: "day" });
  expect(await left()).toEqual({ usage: 0, daily: 0 });
  const b = await seed();
  expect(await take(b.id, 0, 100)).toEqual({ status: "month" });
  expect(await left()).toEqual({ usage: 0, daily: 0 });
  await seed();
  await stack.sql("select kw_ask_outcome('emergency')");
  expect(await left()).toEqual({ usage: 0, daily: 0 });
  await seed();
  await stack.sql("select kw_ask_prune()");
  expect(await left()).toEqual({ usage: 0, daily: 0 });
});

it("keeps daily rows 35 days old and deletes older ones", async () => {
  await reset();
  await stack.sql(`insert into kw_ask_daily(day,questions) values
    ((now() at time zone 'Europe/London')::date-35,1), ((now() at time zone 'Europe/London')::date-36,1)`);
  await stack.sql("select kw_ask_prune()");
  expect((await stack.sql("select ((now() at time zone 'Europe/London')::date - day) as age from kw_ask_daily")).rows).toEqual([{ age: 35 }]);
});

it("indexes usage by month for the purge", async () => {
  const { rows } = await stack.sql("select indexdef from pg_indexes where tablename = 'kw_ask_usage'");
  expect(rows.map((r: { indexdef: string }) => r.indexdef).some((d: string) => /\(month\)/.test(d))).toBe(true);
});

it("only the server role can call the functions; nobody reads the tables directly", async () => {
  for (const role of ["anon", "authenticated", "service_role"]) {
    const result = await stack.sql(`select has_function_privilege($1,'kw_ask_take(uuid,integer,integer)','execute') as take,
      has_function_privilege($1,'kw_ask_outcome(text)','execute') as outcome,
      has_function_privilege($1,'kw_ask_prune()','execute') as prune,
      has_table_privilege($1,'kw_ask_usage','select,insert,update,delete') as usage,
      has_table_privilege($1,'kw_ask_daily','select,insert,update,delete') as daily`, [role]);
    expect(result.rows[0]).toEqual({ take: role === "service_role", outcome: role === "service_role", prune: role === "service_role",
      usage: false, daily: false });
  }
});
