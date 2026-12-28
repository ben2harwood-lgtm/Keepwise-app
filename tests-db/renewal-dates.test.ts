/** The dates of tests/renewal-dates.test.ts on real PostgreSQL: the database must agree with lib/billing/subscription.ts. */
import { afterAll, beforeAll, expect, it } from "vitest";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import dates from "../tests/fixtures/renewal-dates.json";
import { startStack } from "../scripts/local-stack/stack.mjs";

let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "renewal-dates"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3997", reset: false });
});
afterAll(async () => { await stack?.stop(); });
async function row<T>(sql: string, args: unknown[]): Promise<T> {
  const result = await stack.sql(sql, args);
  return ((Array.isArray(result) ? result : result.rows) as T[])[0];
}
const uk = (at: string) => `((${at}) at time zone 'Europe/London')::date::text`;
const days = (what: string, at: string) => `(select array[first_day::text, last_day::text] from kwn_reminder_days('${what}', ${at}))`;

it.each(dates.monthly)("monthly, $name", async ({ contract, renewals }) => {
  for (const { n, day, reminder } of renewals as { n: number; day: string; reminder?: string[] }[]) {
    const at = "kwn_monthly_renewal($1::timestamptz, $2::integer)";
    const got = await row<{ day: string; number: number; needed: number; reminder: string[] }>(`select ${uk(at)} as day,
      kwn_renewal_number($1::timestamptz, ${at}) as number, kwn_last_reminder_renewal($1::timestamptz, ${at}) as needed, ${days("renewal_monthly", at)} as reminder`, [contract, n]);
    expect([got.number, got.day, got.needed === n]).toEqual([n, day, !!reminder]);
    if (reminder) expect(got.reminder).toEqual(reminder);
  }
});

const at = "$1::timestamptz";
const window = `select ${uk(at)} as day, ${days("renewal_early", at)} as early, ${days("renewal_late", at)} as final, kwn_missed_right_ends(${at})::text as "missedRightEnds"`;
it.each(dates.yearly.flatMap(y => y.renewals))("yearly, $day", async ({ day, early, final }) => {
  expect(await row(window, [`${day}T12:00:00Z`])).toMatchObject({ day, early, final });
});
it.each(dates.renewals)("a renewal on $name", async ({ at: when, day, early, final, missedRightEnds }) => {
  expect(await row(window, [when])).toEqual({ day, early, final, missedRightEnds });
});
