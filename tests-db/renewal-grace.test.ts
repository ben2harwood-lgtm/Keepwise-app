/** Renewal grace (`npm run test:db`): supabase/migrations/kws_renewal_grace.sql on real PostgreSQL. Made-up ids only. */
import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "renewal-grace"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3994", reset: false });
});
afterAll(async () => { await stack?.stop(); });

const HOUR = 3_600_000;
const ago = (hours: number) => new Date(Date.now() - hours * HOUR);
interface Case { hoursAgo: number; status?: string; cancelled?: "before" | "in the gap"; ended?: boolean; refunded?: boolean; paid?: boolean; older?: boolean }

/** A confirmed monthly member whose paid period ended some hours ago. Stripe has already started the next one. */
async function member({ hoursAgo, status = "active", cancelled, ended, refunded, paid, older }: Case) {
  const subject = randomUUID(); const tag = subject.replace(/-/g, ""); const end = ago(hoursAgo); const start = new Date(end.getTime() - 31 * 24 * HOUR);
  const next = new Date(end.getTime() + 31 * 24 * HOUR);
  const one = async (sql: string, args: unknown[]) => (await stack.sql(sql, args)).rows[0].id as string;
  const user = await one("insert into users(email, auth_subject) values ($1, $2) returning id", [`g-${tag}@example.test`, subject]);
  const intent = await one(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence, period_start, period_end, session_id)
    values ($1, $2, 'system', 'family-month', 'price_madeup', 1100, $3::timestamptz,
      (($3::timestamptz at time zone 'Europe/London') + interval '365 days') at time zone 'Europe/London', $4) returning id`, [user, subject, start, `cs_test_${tag}`]);
  const sub = await one(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts,
      current_period_end, cancel_at_period_end, status_at, contract_made, ended_at)
    values ($1, $2, $3, $4, 'family-month', $5, $6, $7, $8, now(), $6, $9) returning id`,
    [user, subject, intent, `sub_${tag}`, status, start, cancelled === "before" ? end : next, Boolean(cancelled), ended ? ago(0.01) : null]);
  const pay = (invoice: string, renewal: boolean, from: Date, to: Date, back: boolean) => stack.sql(
    `insert into billing_payments values ($1, $2, $3, 1100, 'GBP', $4, $5, $6, $7, case when $7 then now() end, case when not $4 then $5::timestamptz end, null)`,
    [invoice, sub, `pi_${invoice}`, renewal, from, to, back]);
  await pay(`in_${tag}`, false, start, end, false);
  if (paid || refunded) await pay(`in_2${tag}`, true, end, next, Boolean(refunded));
  // A renewal further back, refunded a moment ago: Stripe has not reported the end yet.
  if (older) await pay(`in_0${tag}`, true, new Date(start.getTime() - 24 * HOUR), start, true);
  await stack.sql(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
    values ($1, 'purchase_confirmation_copy', $2, 'sent', 1, $3, $3, $3, 'on_screen')`, [user, `in_${tag}`, start]);
  await stack.sql(`insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2::timestamptz - interval '1 minute',
    case when ($2::timestamptz at time zone 'Europe/London')::date < date '2027-01-01' then '2026-12-22.2' else '2027-01-01.7' end)`, [intent, start]);
  return user;
}
async function open(user: string) {
  const { rows } = await stack.sql("select access_ends from kws_access_window($1)", [user]);
  return rows.some((row: { access_ends: Date }) => row.access_ends.getTime() > Date.now());
}

it.each<[string, Case, boolean]>([
  ["the paid period is still running", { hoursAgo: -1 }, true],
  ["the renewal is being taken", { hoursAgo: 1 }, true],
  ["it is still being taken just inside three days", { hoursAgo: 71 }, true],
  ["three days have passed", { hoursAgo: 73 }, false],
  ["the payment failed", { hoursAgo: 1, status: "past_due" }, false],
  ["the payment was given up", { hoursAgo: 1, status: "unpaid" }, false],
  ["a failed payment then went through", { hoursAgo: 73, paid: true }, true],
  ["renewal was cancelled before it was due", { hoursAgo: 1, cancelled: "before" }, false],
  ["it was cancelled while being taken", { hoursAgo: 1, cancelled: "in the gap" }, true],
  ["it was cancelled while being taken, three days on", { hoursAgo: 73, cancelled: "in the gap" }, false],
  ["it was cancelled while being taken, then failed", { hoursAgo: 1, cancelled: "in the gap", status: "past_due" }, false],
  ["the renewal was refunded", { hoursAgo: 1, refunded: true }, false],
  ["an earlier payment was refunded and the end has not arrived", { hoursAgo: -1, older: true }, false],
  ["the membership ended", { hoursAgo: 1, status: "canceled", ended: true }, false],
])("when %s, access open is as expected", async (_name, facts, expected) => {
  expect(await open(await member(facts))).toBe(expected);
});

it.each([
  ["not yet, ten minutes after", "active", null, "2027-02-10T12:00Z", "2027-02-10T12:10Z", false],
  ["paid", "active", "in_1", "2027-02-10T12:00Z", "2027-02-10T12:10Z", true],
  ["failed", "past_due", null, "2027-02-10T12:00Z", "2027-02-10T12:10Z", true],
  ["two hours on", "active", null, "2027-02-10T12:00Z", "2027-02-10T14:00Z", true],
  ["late evening, before the last half hour", "active", null, "2027-02-10T22:40Z", "2027-02-10T23:25Z", false],
  ["late evening, in the last half hour", "active", null, "2027-02-10T22:40Z", "2027-02-10T23:30Z", true],
  ["summer time, before the last half hour", "active", null, "2027-07-10T21:40Z", "2027-07-10T22:20Z", false],
  ["summer time, in the last half hour", "active", null, "2027-07-10T21:40Z", "2027-07-10T22:30Z", true],
])("the renewal note is ready as expected: %s", async (_name, status, invoice, renewed, at, ready) => {
  const { rows } = await stack.sql("select kwn_renewal_note_ready($1, $2, $3, $4) as ready", [status, invoice, renewed, at]);
  expect(rows[0].ready).toBe(ready);
});
