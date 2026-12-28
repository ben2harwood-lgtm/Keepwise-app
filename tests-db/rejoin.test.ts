/** Buying again after a membership ends (`npm run test:db`): supabase/migrations/kws_rejoin.sql on real PostgreSQL. Made-up ids only. */
import { afterAll, beforeAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { getDb } from "../lib/db";
import { accountExport } from "../lib/billing/account";
import { memberSubscription, pastMemberships } from "../lib/billing/membership-account";
import { membershipState } from "../lib/billing/membership-state";
import { identityStore, resolveAdultSession } from "../lib/auth/session";

let stack: Awaited<ReturnType<typeof startStack>>; let db: SupabaseClient;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "rejoin"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3993", reset: true });
  Object.assign(process.env, stack.env); db = getDb()!;
});
afterAll(async () => { await stack?.stop(); });

/** The signed-in adult as every page sees them, with a made-up token and the real access rows. */
async function resolveAdult(client: SupabaseClient, subject: string) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url"); const now = Math.floor(Date.now() / 1000);
  const found = await resolveAdultSession(`${part({ alg: "HS256" })}.${part({ sub: subject, iat: now, exp: now + 3600 })}.x`, {
    verify: async () => ({ id: subject, email: "adult@example.test" }), findAdult: identityStore(client).find,
    accessRows: async id => ({ purchases: [], subscriptions: [], membership: (await client.rpc("kws_access_window", { adult: id })).data?.[0] ?? null }),
  });
  if (found.status !== "authenticated") throw new Error(found.status);
  return found.user;
}

const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY);
interface Case { status?: string; endedDays?: number | null; refunded?: boolean; asked?: boolean; unfinished?: boolean; checking?: boolean; leaving?: boolean; paid?: boolean }
const one = async (sql: string, args: unknown[] = []) => (await stack.sql(sql, args)).rows[0];

/** A paid, confirmed subscription on this checkout. */
async function subscribe(user: string, subject: string, intent: string, start: Date, end: Date, { status = "active", endedDays = null, refunded = false, paid = true, confirmed = true }: Case & { confirmed?: boolean } = {}) {
  const tag = randomUUID().replace(/-/g, "");
  const sub = (await one(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts,
      current_period_end, status_at, contract_made, ended_at) values ($1, $2, $3, $4, 'family-month', $5, $6, $7, now(), $6, $8) returning id`,
    [user, subject, intent, `sub_${tag}`, status, start, end, endedDays === null ? null : from(endedDays)])).id as string;
  if (!paid) return { sub, invoice: "" };
  await stack.sql(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end, refunded, refunded_at)
    values ($1, $2, $3, 1100, 'GBP', false, $4, $5, $6, case when $6 then now() end)`, [`in_${tag}`, sub, `pi_${tag}`, start, end, refunded]);
  await stack.sql(`update billing_intents set paid_at = $2, payment_id = $3, refunded = $4, session_id = coalesce(session_id, $5) where id = $1`, [intent, start, `pi_${tag}`, refunded, `cs_test_${tag}`]);
  if (confirmed) await stack.sql(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
    values ($1, 'purchase_confirmation_copy', $2, 'sent', 1, $3, $3, $3, 'on_screen')`, [user, `in_${tag}`, start]);
  await stack.sql(`insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2::timestamptz - interval '1 minute',
    case when ($2::timestamptz at time zone 'Europe/London')::date < date '2027-01-01' then '2026-12-22.2' else '2027-01-01.7' end)`, [intent, start]);
  return { sub, invoice: `in_${tag}` };
}
const buy = (subject: string, plan = "family-month") => one("select * from kws_create_intent($1, $2, 'price_madeup', $3, null)", [subject, plan, plan === "family-month" ? 1100 : 9900]);
/** Asked the way the pages ask, with the server's own role. */
const can = async (user: string) => {
  const { data, error } = await db.rpc("kws_can_rejoin", { adult: user });
  if (error) throw error;
  return data;
};

/** An adult whose monthly membership started 40 days ago and was paid for until 9 days ago. */
async function past(state: Case = {}) {
  const subject = randomUUID();
  const user = (await one("insert into users(email, auth_subject) values ($1, $2) returning id", [`r-${subject}@example.test`, subject])).id as string;
  const first = await buy(subject);
  await stack.sql("update billing_intents set created_at = $2 where id = $1", [first.id, from(-40)]);
  const made = await subscribe(user, subject, first.id, from(-40), from(-9), { status: "canceled", endedDays: -9, ...state });
  await stack.sql("update billing_subscriptions set created_at = $2 where id = $1", [made.sub, from(-40)]);
  if (state.asked) await stack.sql(`insert into notice_acknowledgements(key, user_id, subscription_id, action, invoice_id, channel, notified_at, ends_at, past_due, amount_pence)
    values ($1, $2, $3, 'refund', $4, 'account', now(), now(), false, 1100)`, [randomUUID(), user, made.sub, made.invoice]);
  if (state.unfinished) await stack.sql(`insert into notice_acknowledgements(key, user_id, subscription_id, action, channel, notified_at, ends_at, past_due)
    values ($1, $2, $3, 'end-now', 'account', now(), now(), false)`, [randomUUID(), user, made.sub]);
  if (state.checking) await stack.sql(`insert into notice_acknowledgements(key, user_id, subscription_id, action, channel, notified_at, ends_at, past_due, completed_at, check_end)
    values ($1, $2, $3, 'cancel', 'account', now(), now(), false, now(), true)`, [randomUUID(), user, made.sub]);
  if (state.leaving) await stack.sql("insert into kwe_deletion_queue(user_id, subscription_id, due) values ($1, $2, $3)", [user, made.sub, from(-9)]);
  return { user, subject, first: first.id as string, ...made };
}

it("starts a new checkout, and keeps the old payment, receipt and subscription", async () => {
  const m = await past();
  expect(await can(m.user)).toBe(true);
  const next = await buy(m.subject, "family-year");
  expect(next).toMatchObject({ plan: "family-year", amount_pence: 9900, paid_at: null, session_id: null });
  expect(next.id).not.toBe(m.first);
  expect(await one("select paid_at, refunded, retired_at, closed_at is not null as closed from billing_intents where id = $1", [m.first]))
    .toMatchObject({ paid_at: expect.any(Date), refunded: false, retired_at: null, closed: true });
  // An abandoned checkout is reused, and doesn't take the offer away.
  expect((await buy(m.subject, "family-year")).id).toBe(next.id);
  expect(await can(m.user)).toBe(true);
});
it.each<[string, Case]>([
  ["is still running", { status: "active", endedDays: null }],
  ["ends later", { status: "canceled", endedDays: 3 }],
  ["has a failed payment", { status: "past_due", endedDays: null }],
  ["is unpaid", { status: "unpaid", endedDays: null }],
  ["is paused", { status: "paused", endedDays: null }],
  ["was never paid for", { paid: false }],
  ["has a refund being made", { asked: true }],
  ["has an overdue invoice still being cleared", { unfinished: true }],
  ["has a cancellation support still has to check", { checking: true }],
  ["is about to be deleted with its account", { leaving: true }],
])("hands back the same checkout when the membership %s", async (_label, state) => {
  const m = await past(state);
  expect(await can(m.user)).toBe(false);
  expect((await buy(m.subject)).id).toBe(m.first);
  expect((await one("select closed_at from billing_intents where id = $1", [m.first])).closed_at).toBeNull();
});
it("still refuses after a refund, on any earlier membership", async () => {
  const m = await past({ refunded: true });
  expect(await can(m.user)).toBe(false);
  await expect(buy(m.subject)).rejects.toThrow("intent_recovery_required");
  const twice = await past(); const next = await buy(twice.subject);
  await stack.sql("update billing_intents set refunded = true where id = $1", [twice.first]);
  expect(await can(twice.user)).toBe(false);
  await expect(buy(twice.subject)).rejects.toThrow("intent_recovery_required");
  expect(next.id).not.toBe(twice.first);
});
it("refuses an adult who had already started again once a refund is asked for, or buying again is switched off", async () => {
  const m = await past(); const next = await buy(m.subject);
  await stack.sql(`insert into notice_acknowledgements(key, user_id, subscription_id, action, invoice_id, channel, notified_at, ends_at, past_due, amount_pence)
    select 'late-refund', $1, s.id, 'refund', p.invoice_id, 'account', now(), now(), false, 1100 from billing_subscriptions s join billing_payments p on p.subscription_id = s.id where s.intent_id = $2`, [m.user, m.first]);
  expect(await can(m.user)).toBe(false);
  await expect(buy(m.subject)).rejects.toThrow("rejoin_unavailable");
  expect((await one("select paid_at from billing_intents where id = $1", [next.id])).paid_at).toBeNull();
});
it("sets aside a checkout that never reached Stripe, and only that", async () => {
  const m = await past(); const stuck = await buy(m.subject);
  const retire = (intent: string) => db.rpc("kws_retire_unstarted", { intent });
  expect((await retire(stuck.id)).error).toBeTruthy(); // too new
  await stack.sql("update billing_intents set created_at = now() - interval '20 minutes' where id = $1", [stuck.id]);
  expect((await retire(m.first)).error).toBeTruthy(); // paid
  expect((await retire(stuck.id)).error).toBeNull();
  // A slow first request can't bring it back, so nobody is ever sent to pay for it.
  expect((await db.rpc("kw005_bind_session", { intent: stuck.id, provider_session: "cs_test_late" })).error).toBeTruthy();
  const next = await buy(m.subject, "family-year");
  expect(next.id).not.toBe(stuck.id);
  expect((await db.rpc("kw005_bind_session", { intent: next.id, provider_session: "cs_test_bound" })).error).toBeNull();
  await stack.sql("update billing_intents set created_at = now() - interval '2 days' where id = $1", [next.id]);
  expect((await retire(next.id)).error).toBeTruthy(); // reached Stripe
  const may = await one("select has_function_privilege('anon','kws_retire_unstarted(uuid)','execute') a, has_function_privilege('authenticated','kws_retire_unstarted(uuid)','execute') b");
  expect(may).toEqual({ a: false, b: false });
});
it("gives two checkouts at the same moment one purchase", async () => {
  const m = await past();
  // Two real connections. The first holds the adult's row, so the second has to wait and then gets the same checkout.
  const [a, b] = [await stack.connect(), await stack.connect()];
  try {
    const text = "select id from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)";
    await a.query("begin"); const first = (await a.query(text, [m.subject])).rows[0].id;
    let done = false; const second = b.query(text, [m.subject]).then((r: { rows: { id: string }[] }) => { done = true; return r.rows[0].id; });
    await new Promise(resolve => setTimeout(resolve, 300)); expect(done).toBe(false);
    await a.query("commit"); expect(await second).toBe(first);
  } finally { await a.end(); await b.end(); }
  expect((await one("select count(*)::int as n from billing_intents where user_id = $1", [m.user])).n).toBe(2);
});
it("keeps the new membership closed until its own confirmation, then opens it, and allows no third", async () => {
  const m = await past(); const next = await buy(m.subject);
  const second = await subscribe(m.user, m.subject, next.id, from(-0.01), from(31), { confirmed: false });
  const waiting = await resolveAdult(db, m.subject);
  expect(waiting).toMatchObject({ hasPaidPurchase: true, isCurrent: false });
  expect(membershipState(waiting, await memberSubscription(db, waiting), { own: true }).kind).toBe("waiting");
  expect(await can(m.user)).toBe(false);
  expect((await one("select invoice_id from kwn_waiting_confirmation($1)", [m.user])).invoice_id).toBe(second.invoice);
  await stack.sql(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
    values ($1, 'purchase_confirmation_copy', $2, 'sent', 1, now(), now(), now(), 'on_screen')`, [m.user, second.invoice]);
  const open = await resolveAdult(db, m.subject);
  expect(open.isCurrent).toBe(true);
  expect(membershipState(open, await memberSubscription(db, open), { own: true }).kind).toBe("active");
  await expect(buy(m.subject)).rejects.toThrow("rejoin_unavailable");
  // The export lists both memberships, each with its own payment.
  const copy = await accountExport(db, open);
  expect(copy.subscriptions).toHaveLength(2); expect(copy.payments).toHaveLength(2);
  expect((await pastMemberships(db, open, second.sub)).map(old => [old.intentId, old.payments.length])).toEqual([[m.first, 1]]);
  // Kept for 24 months after the last one ends, so never due while one is running.
  expect((await one("select kws_membership_due($1) as due", [m.user])).due).toBeNull();
});
it("deletes an account that has had two memberships, and keeps both payments without a name", async () => {
  const m = await past(); const next = await buy(m.subject);
  await subscribe(m.user, m.subject, next.id, from(-8), from(-1), { status: "canceled", endedDays: -1 });
  await stack.sql("select kwe_erase_account($1, $2, '[]'::jsonb)", [m.subject, "a".repeat(64)]);
  expect((await one("select count(*)::int as n from users where id = $1", [m.user])).n).toBe(0);
  expect((await one("select count(*)::int as n from billing_intents where id = any($1) and user_id is null and paid_at is not null", [[m.first, next.id]])).n).toBe(2);
});
it("lets neither a visitor nor a signed-in browser call it", async () => {
  for (const role of ["anon", "authenticated"]) expect((await one("select has_function_privilege($1, 'kws_can_rejoin(uuid)', 'execute') as ok", [role])).ok).toBe(false);
});
