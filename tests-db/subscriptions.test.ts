/**
 * KW-S2 database tests (`npm run test:db`): the subscription tables and RPCs in
 * supabase/migrations/kws_subscriptions.sql, on real PostgreSQL built from the real SQL files.
 * Made-up ids only; no payment provider is contacted.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { readFileSync } from "node:fs";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { createClient } from "@supabase/supabase-js";
import { startNowWording, upgradeStartWording } from "../lib/checkout";


let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "subs"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3998", reset: false });
});
afterAll(async () => { await stack?.stop(); });

let n = 0;
const run = randomUUID().slice(0, 8);
const id = (prefix: string) => `${prefix}_made${run}x${++n}up`;
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}

/** A made-up adult with a bound Family checkout intent. */
async function adultWithIntent(subject: string = randomUUID()) {
  const [user] = await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`s-${subject}@example.test`, subject]);
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
    period_start, period_end, session_id) values ($1, $2, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $3) returning id`,
    [user.id, subject, id("cs_test")]);
  return { user: user.id, intent: intent.id };
}
async function bind(intent: string, sub: string, starts = "2027-01-18T00:00:00Z", ends = "2028-01-18T00:00:00Z") {
  return rows("select * from kws_bind_subscription($1, $2, 'family-year', $3, $4, now() - interval '500 days')", [intent, sub, starts, ends]);
}
async function apply(event: Record<string, unknown>) {
  const e = { version: "1", ...event };
  const result = await stack.sql("select kws_apply_event($1::jsonb, $2)", [JSON.stringify(e), digest(e)]);
  // Team 12: every first payment here has had its purchase confirmation, which opens access (kwn_confirmation.sql).
  if (event.kind === "invoice_paid") await stack.sql(CONFIRMATION_GIVEN);
  return result;
}
const CONFIRMATION_GIVEN = `insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
  select s.user_id, 'purchase_confirmation_copy', p.invoice_id, 'sent', 1, now(), now(), now(), 'test'
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where not p.renewal and s.user_id is not null
  on conflict (kind, key) do nothing;
insert into kws_start_requests(intent_id, requested_at, wording)
  select s.intent_id, p.paid_at - interval '1 minute', case when (p.paid_at at time zone 'Europe/London')::date < date '2027-01-01' then '2026-12-11.2' else '2027-01-01.1' end
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where not p.renewal and s.intent_id is not null
    and not exists (select 1 from kws_start_requests r where r.intent_id = s.intent_id and r.requested_at <= p.paid_at)`;
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
async function window(user: string) {
  const windows = await rows<{ access_starts: Date; access_ends: Date; via_gift: boolean; via_apple: boolean; subscription_ends: Date }>(
    "select * from kws_access_window($1)", [user]);
  // These adults own their subscriptions. Check the gift metadata as well as the exact paid period.
  return windows.map(({ via_gift, via_apple, subscription_ends, ...period }) => {
    expect(via_apple).toBe(false);
    expect(via_gift).toBe(false);
    expect(subscription_ends).toEqual(period.access_ends);
    return period;
  });
}

describe("kws_subscriptions", () => {
  it.each(["2026-12-31T23:59:59Z", "2027-01-01T00:00:00Z"])("matches the checkout plan and UK wording at %s", async (at) => {
    const date = new Date(at);
    const other = new Date(date.getUTCFullYear() === 2026 ? "2027-01-01" : "2026-12-31");
    for (const plan of ["family-year", "family-month", "plus-year"] as const) {
      const wording = startNowWording(date, plan).version;
      const wrongPlan = plan === "family-year" ? "plus-year" : "family-year";
      expect(await rows(`select kwn_start_wording_fits($1,$2,$3) as matching,
        kwn_start_wording_fits($1,$2,$4) as mismatched,
        kwn_start_wording_fits($1,$5,$3) as stale,
        kwn_start_wording_fits($1,$2) as gift,
        kwn_start_wording_fits($1,$2,'upgrade') as checkout_for_upgrade,
        kwn_start_wording_fits($6,$2,'upgrade') as upgrade`,
      [wording, at, plan, wrongPlan, other, upgradeStartWording(date).version])).toEqual([{
        matching: true, mismatched: false, stale: false, gift: plan === "family-year", checkout_for_upgrade: false, upgrade: true,
      }]);
    }
  });

  it("keeps access during an upgrade, blocks past_due, and restores only eligible Family time on a Plus refund", async () => {
    await stack.sql(readFileSync("tests-db/plus-upgrade.sql", "utf8"));
  });

  it.each([
    ["family-year", 9900, "family", "2026-01-31"],
    ["family-month", 1100, "family", "2025-02-28"],
    ["plus-year", 19900, "plus", "2026-01-31"],
  ] as const)("keeps %s and its entitlement bound from intent to paid period", async (plan, amount, tier, end) => {
    const subject = randomUUID();
    await rows("insert into users(email, auth_subject) values ($1,$2)", [`plan-${subject}@example.test`, subject]);
    const create = (selected: string) => rows("select * from kws_create_intent($1,$2,'price_fixture',$3,$4)",
      [subject, selected, amount, "a".repeat(64)]);
    await expect(create("plus-month")).rejects.toThrow(/invalid_plan/);
    const [intent] = await create(plan);
    expect(intent).toMatchObject({ plan, entitlement_tier: tier, amount_pence: amount });
    const other = tier === "plus" ? "family-year" : "plus-year";
    expect(await create(other)).toEqual([intent]);
    await rows("select kw005_bind_session($1,$2)", [intent.id, id("cs_test")]);
    const provider = id("sub");
    const activation = { id: id("evt"), kind: "subscription_state", subscription: provider, status: "active",
      occurredAt: "2025-01-31T00:00:01Z", periodEnd: end, cancelAtPeriodEnd: false, endedAt: null };
    await expect(apply(activation)).rejects.toThrow(/no rows/);
    const bindPlan = (selected: string) => rows(`select * from kws_bind_subscription($1,$2,$3,'2025-01-31',$4,
      '2025-01-31T00:00:02Z','2025-01-31','active')`,
      [intent.id, provider, selected, end]);
    await expect(bindPlan(other)).rejects.toThrow(/foreign key/);
    expect(await bindPlan(plan)).toMatchObject([{ plan, entitlement_tier: tier }]);
    await apply(activation);
    await apply(activation);
    const [sub] = await rows("select id,user_id,status,status_at from billing_subscriptions where intent_id=$1", [intent.id]);
    expect(sub).toMatchObject({ status: "active", status_at: new Date("2025-01-31T00:00:02Z") });
    const paid = { id: id("evt"), kind: "invoice_paid", subscription: provider, invoice: id("in"), paymentId: id("pi"),
      currency: "GBP", renewal: false, paidAt: "2025-01-31", periodEnd: end, occurredAt: "2025-02-01" };
    await expect(apply({ ...paid, amountPence: amount - 1 })).rejects.toThrow(/payment_conflict/);
    await expect(apply({ ...paid, amountPence: amount, periodEnd: "2025-04-15" })).rejects.toThrow(/billing_intents_paid_period/);
    await apply({ ...paid, amountPence: amount });
    expect(await rows(`select kind, plan, price_pence, previous_pence, anchor_at from
      kwn_due_renewals($1::timestamptz - interval '5 days') where subscription_id =
      (select id from billing_subscriptions where intent_id=$2)`, [end, intent.id])).toEqual(plan === "family-month" ? [] /* monthly: before the sixth renewal, not the first */ : [{
      plan, kind: "renewal_late", price_pence: amount, previous_pence: null, anchor_at: new Date(end),
    }]);
    expect(await rows("select period_end from billing_intents where id=$1", [intent.id])).toEqual([{ period_end: new Date(end) }]);
    expect(await rows("select * from kwn_request_cancellation($1,$2,'cancel','account',now(),null,null,true)",
      [sub.user_id, sub.id])).toHaveLength(1);
  });

  it("keeps newer verified state when an older trialing checkout is replayed", async () => {
    const { intent } = await adultWithIntent();
    const subscription = id("sub");
    const checkout = (status: string) => rows(`select * from kws_bind_subscription($1,$2,'family-year',
      '2025-01-01','2026-01-01','2025-01-01T00:00:02Z','2025-01-01',$3)`, [intent, subscription, status]);
    await expect(checkout("paused")).rejects.toThrow(/invalid_status/);
    expect(await checkout("trialing")).toMatchObject([{ status: "trialing" }]);
    const occurredAt = "2025-01-01T00:00:03Z";
    await apply({ id: id("evt"), kind: "subscription_state", subscription, status: "incomplete",
      occurredAt, periodEnd: "2026-01-01", cancelAtPeriodEnd: true, endedAt: null });
    expect(await checkout("trialing")).toMatchObject([{ status: "incomplete", status_at: new Date(occurredAt), cancel_at_period_end: true }]);
  });

  it.each([
    ["2027-08-30T23:30:00Z", "2027-09-30T23:30:00Z"],
    ["2025-08-30T23:30:00Z", "2025-09-30T23:30:00Z"],
    ["2025-03-15T23:30:00Z", "2025-04-15T23:30:00Z"],
  ])("keeps the provider's monthly period starting at %s through payment and access", async (start, periodEnd) => {
    const subject = randomUUID();
    const subscription = id("sub");
    await rows("insert into users(email, auth_subject) values ($1,$2)", [`month-${subject}@example.test`, subject]);
    const [intent] = await rows<{ id: string; user_id: string }>(
      "select * from kws_create_intent($1,'family-month','price_fixture',1100,null)", [subject]);
    await rows("select kw005_bind_session($1,$2)", [intent.id, id("cs_test")]);
    await rows("select kws_bind_subscription($1,$2,'family-month',$3,$4,now())", [intent.id, subscription, start, periodEnd]);

    // The RPC uses the bound start for the period and rejects future events. Also exercise the same capture in 2025.
    const paidAt = new Date(Math.min(Date.parse(start), Date.now())).toISOString();
    const paid = { id: id("evt"), kind: "invoice_paid", subscription, invoice: id("in"), paymentId: id("pi"),
      amountPence: 1100, currency: "GBP", renewal: false, paidAt, occurredAt: paidAt, periodEnd };
    for (const days of [1, 365]) {
      const invalidEnd = new Date(Date.parse(start) + days * 86_400_000).toISOString();
      await expect(apply({ ...paid, periodEnd: invalidEnd })).rejects.toThrow(/billing_intents_paid_period/);
    }
    await apply(paid);
    expect(await rows("select period_start, period_end from billing_intents where id=$1", [intent.id]))
      .toEqual([{ period_start: new Date(start), period_end: new Date(periodEnd) }]);
    expect(await window(intent.user_id)).toEqual([{ access_starts: new Date(start), access_ends: new Date(periodEnd) }]);
  });

  it("binds once per intent and per subscription, idempotently", async () => {
    const a = await adultWithIntent(); const sub = id("sub");
    await bind(a.intent, sub);
    await expect(bind(a.intent, sub)).resolves.toHaveLength(1);
    await expect(bind(a.intent, id("sub"))).rejects.toThrow(/subscription_conflict/);
    const b = await adultWithIntent();
    await expect(bind(b.intent, sub)).rejects.toThrow(/subscription_conflict/);
  });

  it("grants a Family window from 18 Jan 2027 to the paid period end, and nothing before a paid first invoice", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    expect(await window(a.user)).toHaveLength(0);
    const paid = { id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"),
      amountPence: 9900, currency: "GBP", renewal: false, paidAt: ago(3), periodEnd: "2028-01-18T00:00:00Z",
      occurredAt: ago(2.9) };
    await apply(paid);
    await apply(paid); // replay is a no-op
    await expect(apply({ ...paid, amountPence: 100 })).rejects.toThrow(/event_conflict/);
    const [w] = await window(a.user);
    expect(w.access_starts.toISOString()).toBe("2027-01-18T00:00:00.000Z");
    expect(w.access_ends.toISOString()).toBe("2028-01-18T00:00:00.000Z");
  });

  it("the first payment confirms the checkout intent for the account page, receipt and erasure; a renewal leaves it alone", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    const intent = async () => (await rows<{ paid_at: Date | null; payment_id: string | null; period_start: Date; period_end: Date; refunded: boolean }>(
      "select paid_at, payment_id, period_start, period_end, refunded from billing_intents where id = $1", [a.intent]))[0];
    const first = { invoice: id("in"), paymentId: id("pi") };
    const paidAt = ago(3);
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, ...first, amountPence: 9900, currency: "GBP",
      renewal: false, paidAt, periodEnd: "2028-01-18T00:00:00Z", occurredAt: ago(2.9) });
    expect(await intent()).toMatchObject({ payment_id: first.paymentId, refunded: false });
    expect((await intent()).paid_at?.toISOString()).toBe(paidAt);
    expect((await intent()).period_start.toISOString()).toBe("2027-01-18T00:00:00.000Z");
    expect((await intent()).period_end.toISOString()).toBe("2028-01-18T00:00:00.000Z");
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"), amountPence: 9900,
      currency: "GBP", renewal: true, paidAt: ago(2), periodEnd: "2029-01-18T00:00:00Z", occurredAt: ago(1.9) });
    expect((await intent()).payment_id).toBe(first.paymentId);
    expect((await rows("select 1 from purchases where user_id = $1", [a.user]))).toHaveLength(0);
    await apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, ...first, occurredAt: ago(1) });
    expect((await intent()).refunded).toBe(true);
  });

  it("keeps every start-now tick (a retry never overwrites the one before payment), and records when cancellation details were sent", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    await rows("select kws_note_start_now($1, '2026-12-11.2')", [a.intent]);
    const [before] = await rows<{ requested_at: Date }>("select requested_at from kws_start_requests where intent_id = $1", [a.intent]);
    await rows("select kws_note_start_now($1, '2026-12-11.2')", [a.intent]); // a retry, perhaps after payment
    const ticks = await rows<{ requested_at: Date }>("select requested_at from kws_start_requests where intent_id = $1 order by id", [a.intent]);
    expect(ticks).toHaveLength(2);
    expect(ticks[0].requested_at.toISOString()).toBe(before.requested_at.toISOString());
    await expect(stack.sql("select kws_note_start_now($1, 'not a version')", [a.intent])).rejects.toThrow();
    for (const role of ["anon", "authenticated"]) {
      const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_note_start_now(uuid,text)', 'execute') as ok", [role]);
      expect(r.ok).toBe(false);
    }

    const invoice = id("in");
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice, paymentId: id("pi"), amountPence: 9900, currency: "GBP",
      renewal: false, paidAt: ago(3), periodEnd: "2028-01-18T00:00:00Z", occurredAt: ago(2.9) });
    const sent = async () => (await rows<{ at: Date | null }>("select cancel_info_at as at from billing_payments where invoice_id = $1", [invoice]))[0].at;
    expect(await sent()).toBeNull();
    const first = ago(2.5);
    await rows("select kws_note_cancel_info($1, $2::timestamptz)", [invoice, first]);
    await rows("select kws_note_cancel_info($1, $2::timestamptz)", [invoice, ago(1)]); // the first send is kept
    expect((await sent())?.toISOString()).toBe(first);
    await expect(stack.sql("select kws_note_cancel_info($1, now() + interval '1 day')", [invoice])).rejects.toThrow(/invalid/);
    await expect(stack.sql("select kws_note_cancel_info($1, now())", [id("in")])).rejects.toThrow(/unknown_payment/);
  });

  it("a refunded renewal falls back to the earlier period; a refunded first payment closes access", async () => {
    const firstEnd = ago(35);
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub, ago(400), firstEnd);
    const first = { invoice: id("in"), paymentId: id("pi") };
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, ...first, amountPence: 9900, currency: "GBP",
      renewal: false, paidAt: ago(400), periodEnd: firstEnd, occurredAt: ago(399) });
    const renewal = { invoice: id("in"), paymentId: id("pi") };
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, ...renewal, amountPence: 9900, currency: "GBP",
      renewal: true, paidAt: ago(35), periodEnd: "2028-01-18T00:00:00Z", occurredAt: ago(34) });
    expect((await window(a.user))[0].access_ends.toISOString()).toBe("2028-01-18T00:00:00.000Z");
    await apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, ...renewal, occurredAt: ago(30) });
    expect((await window(a.user))[0].access_ends.toISOString()).toBe(firstEnd);
    await apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, ...first, occurredAt: ago(29) });
    expect(await window(a.user)).toHaveLength(0);
    await expect(apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, invoice: id("in"), paymentId: id("pi"),
      occurredAt: ago(1) })).rejects.toThrow(/payment_unknown/);
    await expect(apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, ...first,
      occurredAt: new Date(Date.now() + 3_600_000).toISOString() })).rejects.toThrow(/event_time/);
  });

  it("a cancelled subscription is not revived by an older or later state event, and ending cuts access", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"), amountPence: 9900,
      currency: "GBP", renewal: false, paidAt: ago(5), periodEnd: "2028-01-18T00:00:00Z", occurredAt: ago(4.9) });
    const state = (status: string, occurredAt: string, endedAt = "") => apply({ id: id("evt"), kind: "subscription_state", subscription: sub,
      status, periodEnd: "2028-01-18T00:00:00Z", cancelAtPeriodEnd: false, endedAt, occurredAt });
    await state("active", ago(4.8));
    const ended = ago(3);
    await state("canceled", ended, ended);
    await state("active", ago(4));
    await state("active", ago(1));
    const [s] = await rows<{ status: string }>("select status from billing_subscriptions where provider_subscription = $1", [sub]);
    expect(s.status).toBe("canceled");
    expect((await window(a.user))[0].access_ends.toISOString()).toBe(ended);
  });

  it("erasure refuses a membership that can still renew, and keeps only financial rows once it has ended", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"), amountPence: 9900,
      currency: "GBP", renewal: false, paidAt: ago(3), periodEnd: "2028-01-18T00:00:00Z", occurredAt: ago(2.9) });
    await apply({ id: id("evt"), kind: "subscription_state", subscription: sub, status: "active", periodEnd: "2028-01-18T00:00:00Z",
      cancelAtPeriodEnd: false, endedAt: "", occurredAt: ago(2.8) });
    const [{ auth_subject: subject }] = await rows<{ auth_subject: string }>("select auth_subject from users where id = $1", [a.user]);
    const erase = () => stack.sql("select kwe_erase_account($1::uuid, $2, '[]'::jsonb)", [subject, digest(randomUUID())]);
    await expect(erase()).rejects.toThrow(/subscription_live/);
    expect(await rows("select 1 from users where id = $1", [a.user])).toHaveLength(1);
    await apply({ id: id("evt"), kind: "subscription_state", subscription: sub, status: "canceled", periodEnd: "2028-01-18T00:00:00Z",
      cancelAtPeriodEnd: false, endedAt: ago(1), occurredAt: ago(0.9) });
    await erase();
    expect(await rows("select 1 from users where id = $1", [a.user])).toHaveLength(0);
    expect(await rows("select user_id, auth_subject, status from billing_subscriptions where provider_subscription = $1", [sub]))
      .toEqual([{ user_id: null, auth_subject: null, status: "canceled" }]);
    expect(await rows("select 1 from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where s.provider_subscription = $1", [sub]))
      .toHaveLength(1);
    // A late refund notice still applies to the retained financial rows.
    await expect(apply({ id: id("evt"), kind: "subscription_state", subscription: sub, status: "canceled",
      periodEnd: "2028-01-18T00:00:00Z", cancelAtPeriodEnd: false, endedAt: ago(1), occurredAt: ago(0.5) })).resolves.toBeDefined();
  });

  it("the erasure core is reachable only through the subscription check", async () => {
    const [{ ok }] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', 'kwe_erase_account_core(uuid,text,jsonb)', 'execute') as ok");
    expect(ok).toBe(false);
  });

  it("erasure takes row locks in the same order as kws_apply_event: subscriptions, then the user", async () => {
    const body = async (fn: string) => (await rows<{ d: string }>("select pg_get_functiondef($1::regprocedure) as d", [fn]))[0].d;
    const lockAt = (src: string, table: string) => src.search(new RegExp(`from ${table}\\b[^;]*for update`));
    const erase = await body("kwe_erase_account(uuid,text,jsonb)");
    const apply = await body("kws_apply_event(jsonb,text)");
    for (const src of [erase, apply]) {
      expect(lockAt(src, "billing_subscriptions")).toBeGreaterThan(-1);
      expect(lockAt(src, "billing_subscriptions")).toBeLessThan(lockAt(src, "users"));
    }
  });

  it("retention: only paid auto-renewing memberships, each due on its own end + 24 months, re-checked under lock", async () => {
    const AT = "2026-01-01T00:00:00.000Z"; // fixed run time: a membership is due when it ended on or before 1 Jan 2024
    const listedAt = async (at: string) => (await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500)", [at]))
      .map(r => r.user_id);
    const lapsed = () => listedAt(AT);
    /** A legacy paid renewal or a fresh subscription intent after an earlier membership ended. */
    const extraIntent = async (user: string, start: string, paid: boolean) => {
      if (!paid) await rows("update billing_intents set retired_at=now() where user_id=$1 and tier='system'", [user]);
      return (await rows<{ id: string }>(`insert into billing_intents(user_id,
      auth_subject, tier, plan, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select id, auth_subject, case when $4 then 'stay-current' else 'system' end, case when not $4 then 'family-year' end,
        'price_madeup', case when $4 then 2900 else 9900 end, $2::timestamptz, $2::timestamptz + interval '1 year', $3,
        case when $4 then $2::timestamptz end, case when $4 then $5 end from users where id = $1 returning id`,
      [user, start, id("cs_test"), paid, id("pi")]))[0].id;
    };
    /** A paid (unless told otherwise) auto-renewing membership on this intent, then a final state. */
    const subscribe = async (intent: string, opts: { paid?: boolean; refunded?: boolean; status?: string; endedAt?: string }) => {
      const sub = id("sub"); const pi = id("pi"); const invoice = id("in");
      await bind(intent, sub, "2023-01-18T00:00:00Z", "2024-01-18T00:00:00Z");
      if (opts.paid !== false) await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice, paymentId: pi,
        amountPence: 9900, currency: "GBP", renewal: false, paidAt: "2023-01-18T00:00:00Z", periodEnd: "2024-01-18T00:00:00Z", occurredAt: ago(450) });
      if (opts.refunded) await apply({ id: id("evt"), kind: "invoice_refunded", subscription: sub, invoice, paymentId: pi, occurredAt: ago(449) });
      await apply({ id: id("evt"), kind: "subscription_state", subscription: sub, status: opts.status ?? "canceled",
        periodEnd: "2024-01-18T00:00:00Z", cancelAtPeriodEnd: false, endedAt: opts.endedAt ?? "", occurredAt: ago(448) });
      return sub;
    };
    const member = async (opts: Parameters<typeof subscribe>[1], subject?: string) => {
      const a = await adultWithIntent(subject); return { ...a, sub: await subscribe(a.intent, opts) };
    };

    const atAnniversary = await member({ endedAt: "2024-01-01T00:00:00Z" });
    const older = await member({ endedAt: "2023-06-01T00:00:00Z" });
    const refundedAndEnded = await member({ refunded: true, endedAt: "2023-02-01T00:00:00Z" });
    const secondLate = await member({ endedAt: "2024-01-01T00:00:01Z" });
    const endedToday = await member({ endedAt: ago(1) });
    const pastDue = await member({ status: "past_due" });
    const neverPaid = await member({ paid: false, endedAt: "2023-02-01T00:00:00Z" });
    const staleLive = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await stack.sql("update billing_subscriptions set status = 'past_due' where provider_subscription = $1", [staleLive.sub]);
    // One-off (pre-subscription) memberships never count, alone or next to an ended subscription.
    const oneOff = await adultWithIntent();
    await stack.sql(`update billing_intents set paid_at = '2022-01-01', period_start = '2022-01-01', period_end = '2023-01-01',
      payment_id = $2 where id = $1`, [oneOff.intent, id("pi")]);
    const withRenewal = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await extraIntent(withRenewal.user, "2023-03-01T00:00:00Z", true);
    const withPurchase = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await stack.sql("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', '2023-03-01')", [withPurchase.user]);
    const withLegacySub = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await stack.sql("insert into subscriptions(user_id, status, current_period_end) values ($1, 'canceled', '2023-03-01')", [withLegacySub.user]);
    // Two subscriptions: the later end decides.
    const twoOld = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await subscribe(await extraIntent(twoOld.user, "2023-03-01T00:00:00Z", false), { endedAt: "2023-09-01T00:00:00Z" });
    const twoMixed = await member({ endedAt: "2023-02-01T00:00:00Z" });
    await subscribe(await extraIntent(twoMixed.user, "2023-03-01T00:00:00Z", false), { endedAt: ago(100) });
    const noBilling = (await adultWithIntent()).user;

    const listed = await lapsed();
    expect(listed).toEqual(expect.arrayContaining([atAnniversary.user, older.user, refundedAndEnded.user, twoOld.user]));
    for (const user of [secondLate.user, endedToday.user, pastDue.user, neverPaid.user, staleLive.user, oneOff.user, withRenewal.user,
      withPurchase.user, withLegacySub.user, twoMixed.user, noBilling]) expect(listed).not.toContain(user);

    // Each end's own anniversary, inclusive, never early (2024 is a leap year).
    const lateOn28 = await member({ endedAt: "2024-02-28T23:00:00Z" });
    const on29 = await member({ endedAt: "2024-02-29T10:00:00Z" });
    expect(await listedAt("2026-02-28T12:00:00Z")).not.toContain(lateOn28.user);
    expect(await listedAt("2026-02-28T22:59:59Z")).not.toContain(lateOn28.user);
    expect(await listedAt("2026-02-28T23:00:00Z")).toContain(lateOn28.user);
    expect(await listedAt("2026-02-28T09:59:59Z")).not.toContain(on29.user);
    expect(await listedAt("2026-02-28T10:00:00Z")).toContain(on29.user);
    // Two subscriptions ending either side of midnight on 28/29 Feb 2024: the latest anniversary decides (28 Feb 2026 23:00 UTC),
    // not the latest end + 24 months (which clamps to 28 Feb 2026 10:00), in either order.
    const leapPair = async (first: string, second: string) => {
      const m = await member({ endedAt: first });
      await subscribe(await extraIntent(m.user, "2023-03-01T00:00:00Z", false), { endedAt: second });
      return m;
    };
    const pairA = await leapPair("2024-02-28T23:00:00Z", "2024-02-29T10:00:00Z");
    const pairB = await leapPair("2024-02-29T10:00:00Z", "2024-02-28T23:00:00Z");
    for (const pair of [pairA, pairB]) {
      expect(await listedAt("2026-02-28T10:00:00Z")).not.toContain(pair.user);
      expect(await listedAt("2026-02-28T22:59:59Z")).not.toContain(pair.user);
      expect(await listedAt("2026-02-28T23:00:00Z")).toContain(pair.user);
    }
    // The anniversary is taken in UTC whatever the caller's session time zone (in Tokyo, 28 Feb 23:00 UTC is already 29 Feb).
    for (const [user, due] of [[lateOn28.user, "2026-02-28T23:00:00Z"], [on29.user, "2026-02-28T10:00:00Z"], [pairA.user, "2026-02-28T23:00:00Z"]]) {
      await stack.sql(`do $$ begin set local timezone = 'Asia/Tokyo';
        if kws_membership_due('${user}'::uuid) is distinct from '${due}'::timestamptz then raise exception 'wrong_due'; end if;
        if not exists (select 1 from kws_lapsed_members('2026-03-01 08:00', 500) where user_id = '${user}'::uuid
          and due = '${due}'::timestamptz) then raise exception 'not_listed'; end if; end $$`);
    }

    // No run time, or one later than the database's clock, is refused by both functions.
    await expect(rows("select * from kws_lapsed_members(null, 10)")).rejects.toThrow(/cutoff_not_allowed/);
    await expect(rows("select * from kws_lapsed_members(now() + interval '1 hour', 10)")).rejects.toThrow(/cutoff_not_allowed/);
    const subjectOf = async (user: string) => (await rows<{ auth_subject: string }>("select auth_subject from users where id = $1", [user]))[0].auth_subject;
    await expect(stack.sql("select kws_erase_lapsed($1::uuid, $2, null)", [await subjectOf(endedToday.user), digest(randomUUID())])).rejects.toThrow(/cutoff_not_allowed/);
    await expect(stack.sql("select kws_erase_lapsed($1::uuid, $2, now() + interval '1 hour')", [await subjectOf(endedToday.user), digest(randomUUID())])).rejects.toThrow(/cutoff_not_allowed/);
    // Direct erasure: refused one second before the deadline, allowed exactly at it.
    const eraseAt = async (user: string, at: string) =>
      stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz)", [await subjectOf(user), digest(randomUUID()), at]);
    for (const [user, before, at] of [[lateOn28.user, "2026-02-28T22:59:59Z", "2026-02-28T23:00:00Z"],
      [on29.user, "2026-02-28T09:59:59Z", "2026-02-28T10:00:00Z"], [pairA.user, "2026-02-28T22:59:59Z", "2026-02-28T23:00:00Z"],
      [pairB.user, "2026-02-28T22:59:59Z", "2026-02-28T23:00:00Z"]]) {
      await expect(eraseAt(user, before)).rejects.toThrow(/not_lapsed/);
      expect(await rows("select 1 from users where id = $1", [user])).toHaveLength(1);
      await eraseAt(user, at);
      expect(await rows("select 1 from users where id = $1", [user])).toHaveLength(0);
    }

    // The cursor continues after the last row it returned.
    const ordered = await rows<{ user_id: string; due: Date }>("select * from kws_lapsed_members($1::timestamptz, 500)", [AT]);
    const rest = await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500, $2, $3)", [AT, ordered[0].due, ordered[0].user_id]);
    expect(rest.map(r => r.user_id)).toEqual(ordered.slice(1).map(r => r.user_id));

    const eraseLapsed = async (user: string) => stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz)", [await subjectOf(user), digest(randomUUID()), AT]);
    // Listed, then something changes before its turn: the locked re-check refuses.
    await stack.sql("update billing_subscriptions set ended_at = null, status = 'active' where provider_subscription = $1", [older.sub]);
    await expect(eraseLapsed(older.user)).rejects.toThrow(/not_lapsed/);
    await extraIntent(refundedAndEnded.user, "2025-01-01T00:00:00Z", true); // a one-off renewal completes after listing
    await expect(eraseLapsed(refundedAndEnded.user)).rejects.toThrow(/not_lapsed/);
    await expect(eraseLapsed(secondLate.user)).rejects.toThrow(/not_lapsed/);
    for (const user of [older.user, refundedAndEnded.user, secondLate.user]) expect(await rows("select 1 from users where id = $1", [user])).toHaveLength(1);
    // A due member erases; the payment row stays, unlinked.
    await eraseLapsed(atAnniversary.user);
    expect(await rows("select 1 from users where id = $1", [atAnniversary.user])).toHaveLength(0);
    expect(await rows(`select s.user_id from billing_payments p join billing_subscriptions s on s.id = p.subscription_id
      where s.provider_subscription = $1`, [atAnniversary.sub])).toEqual([{ user_id: null }]);
    expect(await lapsed()).not.toContain(atAnniversary.user);

    // The real route, authorised, as the service role through the data API, for an adult with a real sign-in account.
    const [{ id: authId }] = await rows<{ id: string }>("insert into auth.users (email) values ($1) returning id", [`r-${randomUUID()}@example.test`]);
    const signedUp = await member({ endedAt: "2023-02-01T00:00:00Z" }, authId);
    const secret = "s".repeat(40);
    Object.assign(process.env, { SUPABASE_URL: stack.env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: stack.env.SUPABASE_SERVICE_ROLE_KEY,
      SUPABASE_ANON_KEY: stack.env.SUPABASE_ANON_KEY, RETENTION_JOB_SECRET: secret, RETENTION_TIMER_SECRET: "t".repeat(40), RETENTION_ERASE: "1" });
    const { POST } = await import("../app/api/ops/retention/route");
    const call = (mode: string, auth = `Bearer ${secret}`) => POST(new Request("http://localhost/api/ops/retention",
      { method: "POST", headers: { authorization: auth }, body: JSON.stringify({ mode }) }));
    expect((await call("erase", "Bearer wrong")).status).toBe(404);
    // Freeze the route's clock (Date only) so which fixtures are due never drifts with the real date.
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-01T00:00:00Z") });
    try {
    const dry = await (await call("dry-run")).json() as { found: number; erased: number };
    expect(dry.found).toBeGreaterThanOrEqual(2); expect(dry.erased).toBe(0);
    const run = await (await call("erase")).json() as { found: number; erased: number; held: unknown[] };
    expect(run.erased).toBe(dry.found); expect(run.held).toEqual([]);
    expect(await rows("select 1 from users where id = $1", [signedUp.user])).toHaveLength(0);
    expect(await rows("select 1 from auth.users where id = $1", [authId])).toHaveLength(0);
    for (const user of [endedToday.user, pastDue.user, staleLive.user, oneOff.user, withRenewal.user, withPurchase.user, withLegacySub.user,
      twoMixed.user, neverPaid.user, older.user, refundedAndEnded.user]) expect(await rows("select 1 from users where id = $1", [user])).toHaveLength(1);
    // Earlier deletions left to finish: a few each run (Astra Q03 J01-8), so three later runs clear them.
    for (const hour of ["06", "12", "18"]) { vi.setSystemTime(new Date(`2026-12-01T${hour}:00:00Z`)); await call("erase"); }
    expect(await rows("select 1 from kwe_erasure_jobs where subject is not null")).toEqual([]);
    } finally { vi.useRealTimers(); }
  });

  it("retention functions are service-only", async () => {
    for (const fn of ["kws_lapsed_members(timestamptz,integer,timestamptz,uuid)", "kws_erase_lapsed(uuid,text,timestamptz,jsonb)"]) {
      for (const role of ["anon", "authenticated"]) {
        const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, fn]);
        expect(r.ok).toBe(false);
      }
      const [svc] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', $1, 'execute') as ok", [fn]);
      expect(svc.ok).toBe(true);
    }
    for (const helper of ["kws_membership_due(uuid)"]) {
      const [svc] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', $1, 'execute') as ok", [helper]);
      expect(svc.ok).toBe(true);
      const [anon] = await rows<{ ok: boolean }>("select has_function_privilege('anon', $1, 'execute') as ok", [helper]);
      expect(anon.ok).toBe(false);
    }
  });

  it("is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      const [grant] = await rows<{ ok: boolean }>("select has_table_privilege($1, 'billing_payments', 'select') as ok", [role]);
      expect(grant.ok).toBe(false);
      const [fn] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_access_window(uuid)', 'execute') as ok", [role]);
      expect(fn.ok).toBe(false);
      const [create] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_create_intent(uuid,text,text,integer,text)', 'execute') as ok", [role]);
      expect(create.ok).toBe(false);
      const [binding] = await rows<{ ok: boolean }>(`select has_function_privilege($1,
        'kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz,text)', 'execute') as ok`, [role]);
      expect(binding.ok).toBe(false);
      const [upgrade] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_prepare_upgrade(uuid,text,date,integer,text,text)', 'execute') as ok", [role]);
      expect(upgrade.ok).toBe(false);
    }
  });
});

describe("requested erasure (migration 32)", () => {
  async function member(status: string, stopped = false) {
    const subject = randomUUID();
    const { user, intent } = await adultWithIntent(subject);
    const provider = id("sub");
    const start = ago(366);
    const end = new Date(Date.parse(start) + 365 * 86400_000).toISOString();
    await bind(intent, provider, start, end);
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: provider, invoice: id("in"), paymentId: id("pi"),
      amountPence: 9900, currency: "GBP", renewal: false, paidAt: start, periodEnd: end, occurredAt: ago(365) });
    const project = (state: string, endedAt: string | null, when: string) => apply({ id: id("evt"), kind: "subscription_state",
      subscription: provider, status: state, periodEnd: end, cancelAtPeriodEnd: stopped, endedAt, occurredAt: when });
    await project(status, null, ago(364));
    const [{ id: sub }] = await rows<{ id: string }>("select id from billing_subscriptions where intent_id = $1", [intent]);
    const hash = digest(randomUUID());
    const queue = () => rows("select kwe_queue_deletion($1,$2,$3,now()) as cancel", [user, sub, end]);
    const erase = () => rows("select kwe_erase_account($1,$2)", [subject, hash]);
    const consume = () => rows("select kws_erase_lapsed($1,$2,now())", [subject, hash]);
    const finish = () => rows("select kwn_complete_cancellation(key,null,false) as done from notice_acknowledgements where user_id=$1", [user]);
    const ended = () => project("canceled", end, ago(0.5));
    return { user, sub, subject, queue, finish, ended, consume, erase };
  }

  it.each([true, false])("queues once, waits for terminal webhook and runs in retention (already cancelled %s)", async stopped => {
    const m = await member("active", stopped);
    expect(await m.queue()).toEqual([{ cancel: true }]);
    expect(await m.queue()).toEqual([{ cancel: true }]);
    expect(await rows("select 1 from kwe_deletion_queue where user_id=$1", [m.user])).toHaveLength(1);
    expect(await rows("select kwn_resume($1,$2,gen_random_uuid()) as resumed", [m.user, m.sub])).toEqual([{ resumed: false }]);
    expect(await m.finish()).toEqual([{ done: true }]);
    await expect(m.consume()).rejects.toThrow(/not_lapsed/);
    await m.ended();
    expect(await rows("select 1 from kws_lapsed_members(now(),500) where user_id=$1", [m.user])).toHaveLength(1);
    await m.consume();
    expect(await rows("select 1 from users where id=$1", [m.user])).toHaveLength(0);
    expect(await rows("select 1 from kwe_erasure_jobs where subject=$1", [m.subject])).toHaveLength(1);
  });

  async function completedStopBeforeRelease() {
    const m = await member("active", true);
    const [{ key }] = await rows("select key from kwn_request_cancellation($1,$2,'cancel','account',now(),null,null,true)", [m.user, m.sub]);
    const claim = randomUUID();
    expect(await rows("select kwn_claim_renewal($1,$2,$3) as claimed", [m.sub, claim, key])).toEqual([{ claimed: true }]);
    expect(await m.finish()).toEqual([{ done: true }]);
    return { ...m, claim, key };
  }

  it("records a new provider stop when deletion follows resume before its webhook", async () => {
    const m = await completedStopBeforeRelease();
    await rows(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, delivered_at, provider_id)
      select s.user_id, k.kind, kwn_renewal_key(s.id, s.current_period_end), 'sent', 1, w.day, w.day, w.day, w.day, 'test' from billing_subscriptions s
      cross join (values ('renewal_early'), ('renewal_late')) k(kind) cross join lateral (select r.last_day + time '12:00' as day from kwn_reminder_days(k.kind, s.current_period_end) r) w where s.id = $1`, [m.sub]);
    const release = (claim: string) => rows("select kwn_release_renewal($1,$2) as released", [m.sub, claim]);
    expect(await release(m.claim)).toEqual([{ released: true }]);
    const resume = randomUUID();
    expect(await rows("select kwn_resume($1,$2,$3) as resumed", [m.user, m.sub, resume])).toEqual([{ resumed: true }]);
    // The provider accepted renewal. Release the claim without projecting its webhook.
    expect(await release(resume)).toEqual([{ released: true }]);
    expect(await rows("select cancel_at_period_end from billing_subscriptions where id=$1", [m.sub]))
      .toEqual([{ cancel_at_period_end: true }]);

    expect(await m.queue()).toEqual([{ cancel: true }]);
    expect(await rows(`select action, key <> $2 as new_request from kwn_cancellation_work(now())
      where subscription_id=$1 and billing_pending`, [m.sub, m.key])).toEqual([{ action: "cancel", new_request: true }]);
  });

  it("blocks deletion on a fresh renewal claim but allows it after the five-minute lease expires", async () => {
    const m = await completedStopBeforeRelease();
    // Simulate a worker crash after completion, before kwn_release_renewal.
    await expect(m.queue()).rejects.toThrow(/membership_changed/);
    expect(await rows("select 1 from kwe_deletion_queue where user_id=$1", [m.user])).toHaveLength(0);
    await rows("update billing_subscriptions set renewal_claimed_at=clock_timestamp()-interval '5 minutes 1 second' where id=$1", [m.sub]);
    expect(await m.queue()).toEqual([{ cancel: true }]);
    expect(await rows("select subscription_id from kwe_deletion_queue where user_id=$1", [m.user]))
      .toEqual([{ subscription_id: m.sub }]);
  });

  it("withdrawal between listing and consumption prevents erasure", async () => {
    const m = await member("active", true);
    await m.queue();
    expect(await m.finish()).toEqual([{ done: true }]);
    await m.ended();
    expect(await rows("select kwe_cancel_deletion($1) as removed", [m.user])).toEqual([{ removed: true }]);
    await expect(m.consume()).rejects.toThrow(/not_lapsed/);
    expect(await rows("select 1 from users where id=$1", [m.user])).toHaveLength(1);
  });

  it.each(["paused", "unpaid", "incomplete", "past_due"])("preserves %s end-now recovery before erasing", async status => {
    const m = await member(status);
    expect(await rows("select * from kwn_request_cancellation($1,$2,'end-now','account',now(),null,null,true)", [m.user, m.sub])).toHaveLength(1);
    await m.ended();
    await expect(m.erase()).rejects.toThrow(/cancellation_pending/);
    expect(await rows("select action from kwn_cancellation_work(now()) where user_id=$1 and billing_pending", [m.user])).toEqual([{ action: "end-now" }]);
    expect(await m.finish()).toEqual([{ done: true }]);
    await m.erase();
    expect(await rows("select 1 from users where id=$1", [m.user])).toHaveLength(0);
  });

  it("takes an end-now request for a renewal still being paid for, and for no other running membership", async () => {
    const asked = (m: { user: string; sub: string }) => rows("select * from kwn_request_cancellation($1,$2,'end-now','account',now(),null,null,true)", [m.user, m.sub]);
    const m = await member("active");
    await rows("update billing_payments set period_end = now() + interval '1 hour' where subscription_id=$1", [m.sub]);
    expect(await asked(m)).toHaveLength(0);
    await rows("update billing_payments set paid_at = now() - interval '40 days', period_end = now() - interval '1 hour' where subscription_id=$1", [m.sub]);
    await rows("update billing_subscriptions set cancel_at_period_end = true, current_period_end = now() - interval '2 hours' where id=$1", [m.sub]);
    expect(await asked(m)).toHaveLength(0); // Stopped before it was due: nothing is being taken.
    await rows("update billing_subscriptions set current_period_end = now() + interval '30 days' where id=$1", [m.sub]);
    expect(await asked(m)).toHaveLength(1);
    expect(await rows("select has_function_privilege('anon','kws_renewal_owed(uuid,timestamptz)','execute') a, has_function_privilege('authenticated','kws_renewal_owed(uuid,timestamptz)','execute') b")).toEqual([{ a: false, b: false }]);
  });

  it("lets support close a membership refund request returned another way, with a case reference", async () => {
    const m = await member("active");
    const [{ payment }] = await rows<{ payment: string }>("select payment_id as payment from billing_payments where subscription_id=$1", [m.sub]);
    const close = async () => rows("select kws_close_refund($1,'case-1',(select amount_pence from billing_payments where payment_id=$1),'{}')", [payment]);
    await expect(close()).rejects.toThrow(/refund_not_open/);
    await rows(`select a.key from billing_payments p cross join lateral
      kwn_request_cancellation($1,$2,'refund','account',now(),p.invoice_id,null,true) a where p.subscription_id=$2`, [m.user, m.sub]);
    await close(); // Stripe may refuse outright, so there need be no failed refund on record.
    expect(await rows("select refund_id, case_ref, closed_at is not null as closed from kws_refund_holds where payment_id=$1", [payment]))
      .toEqual([{ refund_id: null, case_ref: "case-1", closed: true }]);
    await m.ended();
    await expect(m.erase()).rejects.toThrow(/cancellation_pending/);
    await m.finish(); // The notices job does this once every payment is settled (tests/membership-actions.test.ts).
    await m.erase();
    expect(await rows("select 1 from users where id=$1", [m.user])).toHaveLength(0);
  });

  it("holds a larger or a later failed refund afresh after a small one is closed", async () => {
    const payment = "pi_" + randomUUID().replace(/-/g, ""); const [small, other, full] = [id("re"), id("re"), id("re")];
    const hold = (refund: string, amount: number) => rows("select kws_hold_refund($1,$2,$3,true)", [payment, refund, amount]);
    const held = async () => (await rows<{ held: string }>(
      "select concat_ws(' ', refund_id, amount_pence, case_ref) as held from kws_refund_holds where payment_id=$1", [payment]))[0].held;
    await hold(small, 1000);
    await rows("select kws_close_refund($1,'case-1',1000,$2)", [payment, [small]]);
    await hold(small, 1000);
    expect(await held()).toBe(`${small} 1000 case-1`); // The same message again.
    await hold(other, 1000);
    expect(await held()).toBe(`${other} 1000`);
    await rows("select kws_close_refund($1,'case-2',1000,$2)", [payment, [other]]);
    await hold(full, 9900);
    expect(await held()).toBe(`${full} 9900`);
    await hold(small, 1000);
    expect(await held()).toBe(`${full} 9900`);
  });

  it("keeps a refund we have asked for again when Stripe repeats the same failure", async () => {
    const payment = id("pi"); const [first, second] = [id("re"), id("re")];
    const hold = (refund: string, gaveUp = false) => rows("select kws_hold_refund($1,$2,9900,$3,9900)", [payment, refund, gaveUp]);
    const owed = async () => (await rows<{ owed: boolean }>("select owed from kws_refund_holds where payment_id=$1", [payment]))[0].owed;
    await hold(first); expect(await owed()).toBe(false);
    await rows("select kws_owe_refund($1,9900)", [payment]);
    await hold(first); expect(await owed()).toBe(true);
    // A new failure, or giving up, still needs a person.
    await hold(second); expect(await owed()).toBe(false);
    await rows("select kws_owe_refund($1,9900)", [payment]);
    await hold(first, true); expect(await owed()).toBe(false);
  });

  it("counts each failed refund of one payment, up to the whole of it, and settles them together", async () => {
    const payment = id("pi"); const re = [id("re"), id("re"), id("re"), id("re")];
    const hold = (refund: string | null, amount: number) => rows("select kws_hold_refund($1,$2,$3,false,9900)", [payment, refund, amount]);
    const owed = async () => (await rows<{ owes: string }>("select concat_ws(' ', amount_pence, owed) as owes from kws_refund_holds where payment_id=$1 and closed_at is null", [payment]))[0]?.owes;
    const failed = async () => (await rows("select amount_pence, settled_at is not null as settled from kws_failed_refunds where payment_id=$1 order by amount_pence", [payment])).map((r) => `${r.amount_pence} ${r.settled}`);
    await hold(re[0], 1000); await hold(re[1], 1500); await hold(re[1], 1500);
    expect(await owed()).toBe("2500 f"); // The second is no longer lost behind the first.
    await rows("select kws_owe_refund($1,9900)", [payment]);
    expect(await owed()).toBe("9900 t");
    await hold(re[2], 9900); await hold(re[3], 9900);
    expect(await owed()).toBe("9900 f"); // Two tries at the same money are never more than the payment.
    // Support looked while 2500 was owed. The later failures aren't settled unseen (Astra roll-96 Q02 J01-3).
    await expect(rows("select kws_close_refund($1,'case-1',2500,$2)", [payment, re])).rejects.toThrow(/refund_changed/);
    expect(await failed()).toEqual(["1000 false", "1500 false", "9900 false", "9900 false"]);
    // The amount is the same after the last failure, so support also names each refund it looked at (roll-106 Q03 J01-2).
    for (const looked of [re.slice(0, 3), [...re, id("re")], [], null])
      await expect(rows("select kws_close_refund($1,'case-1',9900,$2)", [payment, looked])).rejects.toThrow(/refund_changed/);
    expect(await failed()).toEqual(["1000 false", "1500 false", "9900 false", "9900 false"]);
    await rows("select kws_close_refund($1,'case-1',9900,$2)", [payment, [...re].reverse()]);
    expect(await owed()).toBeUndefined();
    expect(await failed()).toEqual(["1000 true", "1500 true", "9900 true", "9900 true"]);
    await hold(re[0], 1000);
    expect(await owed()).toBeUndefined(); // The first message again.
    const later = id("pi"); await rows("select kws_owe_refund($1,1100)", [later]); await rows("select kws_release_refund($1)", [later]);
    expect(await rows("select 1 from kws_refund_holds where payment_id=$1", [later])).toHaveLength(0);
  });

  it("records a payment and the refund Stripe had already made in one step, and never one without the other", async () => {
    const m = await member("active");
    const [{ provider }] = await rows<{ provider: string }>("select provider_subscription as provider from billing_subscriptions where id=$1", [m.sub]);
    const invoice = id("in"); const paymentId = id("pi"); const event = id("evt");
    const paid = { version: 1, id: event, kind: "invoice_paid", subscription: provider, invoice, paymentId, amountPence: 9900, currency: "GBP",
      renewal: true, paidAt: ago(2), periodEnd: ago(-300), occurredAt: ago(1) };
    const refund = { version: 1, id: `${event}_refunded`, kind: "invoice_refunded", subscription: provider, invoice, paymentId, occurredAt: ago(1) };
    const both = (r: object) => rows("select kws_apply_refunded_payment($1,$2,$3)", [paid, r, "e".repeat(64)]);
    const seen = () => rows("select refunded from billing_payments where invoice_id=$1", [invoice]);
    await expect(both({ ...refund, paymentId: id("pi") })).rejects.toThrow(/payment_unknown/);
    await expect(both({ ...refund, invoice: id("in") })).rejects.toThrow(/event_binding/);
    expect(await seen()).toEqual([]);
    await both(refund); await both(refund);
    expect(await seen()).toEqual([{ refunded: true }]);
  });

  it("dates a letter's cancellation by the period it was written in, and asks support when that can't be told", async () => {
    const letter = async (sent: number, paid: [number, number][], ends: number, renewals: number[] = []) => {
      const m = await member("active");
      await rows("delete from billing_payments where subscription_id=$1", [m.sub]);
      await rows("update billing_subscriptions set access_starts=$2, current_period_end=$3 where id=$1", [m.sub, ago(1130), ago(ends)]);
      for (const [i, [at, until]] of paid.entries()) await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
        values ($1,$2,$3,1100,'GBP',$4,$5,$6)`, [id("in"), m.sub, id("pi"), i > 0, ago(at), ago(until)]);
      await rows("delete from notice_renewals where subscription_id=$1", [m.sub]);
      for (const at of renewals) await rows("insert into notice_renewals(subscription_id,renewed_at) values ($1,$2)", [m.sub, ago(at)]);
      await rows("select kwn_request_cancellation($1,$2,'cancel','post',$3,null,'case-1',true)", [m.user, m.sub, ago(sent)]);
      const [row] = await rows<{ days: number; check_end: boolean }>("select round(extract(epoch from now()-ends_at)/86400)::int as days, check_end from notice_acknowledgements where subscription_id=$1", [m.sub]);
      await rows("delete from notice_acknowledgements where subscription_id=$1", [m.sub]);
      return `${row.days} ${row.check_end}`;
    };
    // Written 764 days ago, after the renewal of day 765 began and before it was paid on day 763. Read after the renewal of day 400.
    expect(await letter(764, [[1130, 765], [763, 400], [399, 35]], 35)).toBe("400 true");
    // The same with that payment never recorded: only the renewal itself says when the period ended.
    expect(await letter(764, [[1130, 765], [399, 35]], 35, [765, 400])).toBe("400 true");
    // No record of the renewal between, so the date is a guess and support is told.
    expect(await letter(764, [[1130, 765]], 35)).toBe("35 true");
    // Written in the current period: nothing to check.
    expect(await letter(200, [[1130, 765], [763, 400], [399, 35]], 35)).toBe("35 false");
  });

  it("keeps failed refunds to the service role alone", async () => {
    for (const fn of ["kws_hold_refund(text,text,integer,boolean,integer)", "kws_owe_refund(text,integer)", "kws_apply_refunded_payment(jsonb,jsonb,text)", "kws_release_refund(text)", "kws_close_refund(text,text,integer,text[])"]) {
      expect(await rows(`select has_function_privilege('anon',$1,'execute') as anon,
        has_function_privilege('authenticated',$1,'execute') as signed_in, has_function_privilege('service_role',$1,'execute') as service`, [fn]))
        .toEqual([{ anon: false, signed_in: false, service: true }]);
    }
    expect(await rows(`select has_table_privilege('anon','kws_refund_holds','select') as anon,
      has_table_privilege('authenticated','kws_refund_holds','select') as signed_in,
      has_table_privilege('service_role','kws_refund_holds','update') as edit`)).toEqual([{ anon: false, signed_in: false, edit: false }]);
    expect(await rows(`select has_table_privilege('anon','kws_failed_refunds','select') as anon, has_table_privilege('authenticated','kws_failed_refunds','select') as signed_in,
      has_table_privilege('service_role','kws_failed_refunds','insert') as edit`))
      .toEqual([{ anon: false, signed_in: false, edit: false }]);
  });

  it("holds a queued erasure through a pending refund and removes only matching contact data", async () => {
    const m = await member("active", true);
    await m.queue();
    expect(await m.finish()).toEqual([{ done: true }]);
    expect(await rows(`select a.key from billing_payments p cross join lateral
      kwn_request_cancellation($1,$2,'refund','account',now(),p.invoice_id,null,true) a where p.subscription_id=$2`,
      [m.user, m.sub])).toHaveLength(1);
    const email = `s-${m.subject}@example.test`;
    const other = `s-${randomUUID()}@example.test`;
    for (const address of [email, other]) {
      await rows("insert into plus_interest(email, consent_text, sender_from) values($1,'fixture','fixture')", [address]);
      await rows("insert into quiz_responses(email) values(upper($1))", [address]);
      await rows("insert into enquiries(email, kind, contact_name) values(upper($1),'school','fixture')", [address]);
    }
    await m.ended();
    await expect(m.consume()).rejects.toThrow(/cancellation_pending/);
    await m.finish();
    await m.consume();
    for (const table of ["plus_interest", "quiz_responses", "enquiries"]) {
      expect(await rows(`select lower(email) as email from ${table} where lower(email) in ($1,$2)`, [email, other])).toEqual([{ email: other }]);
    }
  });

  it("takes a billing-off proof only for a checkout with no Stripe session, which can never be given one afterwards", async () => {
    const subject = randomUUID();
    const { user, intent } = await adultWithIntent(subject);
    const [{ session_id }] = await rows("select session_id from billing_intents where id=$1", [intent]);
    const erase = (provider_session: unknown) => rows("select kwe_erase_account($1,$2,$3::jsonb)",
      [subject, digest(randomUUID()), JSON.stringify([{ intent, billing_off: true, provider_session }])]);
    await expect(erase(null)).rejects.toThrow(/payment_in_progress/);
    await expect(erase(session_id)).rejects.toThrow(/payment_in_progress/);
    expect(await rows("select 1 from users where id=$1", [user])).toHaveLength(1);
    // The other order: Stripe answers a slow first request only after the account has gone.
    await rows("update billing_intents set session_id=null where id=$1", [intent]);
    await expect(erase(session_id)).rejects.toThrow(/payment_in_progress/);
    await erase(null);
    await expect(rows("select kw005_bind_session($1,$2)", [intent, session_id])).rejects.toThrow(/session_conflict/);
    expect(await rows("select user_id, session_id, retired_at is not null as retired from billing_intents where id=$1", [intent]))
      .toEqual([{ user_id: null, session_id: null, retired: true }]);
  });

  it("never binds a session to an erased checkout that was not set aside", async () => {
    const { intent } = await adultWithIntent();
    await rows("update billing_intents set session_id=null, user_id=null, auth_subject=null, erased_at=now() where id=$1", [intent]);
    await expect(rows("select kw005_bind_session($1,$2)", [intent, id("cs_test")])).rejects.toThrow(/session_conflict/);
  });

  it.each([
    ["active with an end date", "active", "now() - interval '1 day'"], ["active with a future end date", "active", "now() + interval '1 day'"],
    ["cancelled with a future end date", "canceled", "now() + interval '1 day'"], ["cancelled with no end date", "canceled", "null"],
  ])("holds a membership that contradicts itself: %s", async (_, status, endedAt) => {
    const m = await member("active");
    await rows(`update billing_subscriptions set status=$2, ended_at=${endedAt} where id=$1`, [m.sub, status]);
    await expect(m.erase()).rejects.toThrow(/subscription_live/);
    expect(await rows("select 1 from users where id=$1", [m.user])).toHaveLength(1);
    await rows("update billing_subscriptions set status='canceled', ended_at=now() - interval '1 day' where id=$1", [m.sub]);
    await m.erase();
  });
});

describe("buying, after the last January check (kws_r113_buying.sql)", () => {
  /** A running membership whose renewal is off, renewing this many days from now. */
  async function stopped(days: number, plan: "family-year" | "family-month" = "family-year", madeDaysAgo = 200) {
    const { user, intent } = await adultWithIntent(); const provider = id("sub");
    if (plan === "family-month") await rows("update billing_intents set plan = 'family-month', amount_pence = 1100 where id = $1", [intent]);
    const [{ id: sub }] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts, current_period_end, status_at, contract_made, cancel_at_period_end)
      select $1, auth_subject, $2, $3, $4, 'active', $5, $6, now(), $5, true from users where id = $1 returning id`, [user, intent, provider, plan, ago(madeDaysAgo), ago(-days)]);
    return { user, sub, provider, resume: async () => {
      const claim = randomUUID(); const done = (await rows<{ r: boolean }>("select kwn_resume($1, $2, $3) as r", [user, sub, claim]))[0].r;
      if (done) await rows("select kwn_release_renewal($1, $2)", [sub, claim]); return done;
    } };
  }
  const arrived = (m: { user: string; sub: string }, kind: string) => rows(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, delivered_at, provider_id)
    select $1, $3, kwn_renewal_key(s.id, s.current_period_end), 'sent', 1, w.day, w.day, w.day, w.day, 'test' from billing_subscriptions s
    cross join lateral (select r.first_day + time '12:00' as day from kwn_reminder_days($3, s.current_period_end) r) w where s.id = $2`, [m.user, m.sub, kind]);

  it("turns renewal back on only while every reminder the next payment needs can still arrive (H03 J01-2)", async () => {
    expect(await (await stopped(20)).resume()).toBe(true);
    for (const days of [6, 1.5]) await expect((await stopped(days)).resume(), String(days)).rejects.toThrow("reminder_missed");
    // The early one arrived before they cancelled, and there is still time for the second.
    const early = await stopped(6); await arrived(early, "renewal_early"); expect(await early.resume()).toBe(true);
    const late = await stopped(1.5); await arrived(late, "renewal_early"); await expect(late.resume()).rejects.toThrow("reminder_missed");
    await arrived(late, "renewal_late"); expect(await late.resume()).toBe(true);
    // Refused, so nothing about the cancellation has changed.
    const m = await stopped(1.5); await expect(m.resume()).rejects.toThrow("reminder_missed");
    expect(await rows("select cancel_at_period_end, renewal_claim from billing_subscriptions where id = $1", [m.sub]).catch(() => rows("select cancel_at_period_end from billing_subscriptions where id = $1", [m.sub])))
      .toEqual([expect.objectContaining({ cancel_at_period_end: true })]);
  });
  it("asks a monthly membership only before the renewal its six-monthly reminder is for", async () => {
    const month = async (n: number) => {
      // Made so that the nth monthly renewal is tomorrow and a half.
      const [{ made }] = await rows<{ made: Date }>("select ((now() at time zone 'utc') + interval '36 hours' - make_interval(months => $1)) at time zone 'utc' as made", [n]);
      const m = await stopped(1.5, "family-month"); await rows("update billing_subscriptions set contract_made = $2, access_starts = $2, current_period_end = kwn_monthly_renewal($2, $3) where id = $1", [m.sub, made, n]);
      return { m, needed: (await rows<{ x: boolean }>("select kwn_monthly_reminder_needed($1, current_period_end) as x from billing_subscriptions where id = $1", [m.sub]))[0].x };
    };
    const second = await month(2); expect(second.needed).toBe(false); expect(await second.m.resume()).toBe(true);
    const later = await month(8); expect(later.needed).toBe(true); await expect(later.m.resume()).rejects.toThrow("reminder_missed");
    await arrived(later.m, "renewal_monthly"); expect(await later.m.resume()).toBe(true);
  });
  it("keeps renewal off while a bank is asking about a payment, and after it was lost (H03 J01-3)", async () => {
    const m = await stopped(100); const dispute = id("du");
    const note = () => rows("select kws_note_dispute($1, 'pi_x', $2, 9900)", [dispute, m.provider]); await note(); await note();
    const open = async () => (await rows<{ id: string }>("select id from kws_payment_work(now(), 'test') where kind = 'dispute'")).some(d => d.id === dispute);
    expect(await open()).toBe(true); expect(await m.resume()).toBe(false);
    const close = async (result: string) => (await rows<{ x: boolean }>("select kws_close_dispute($1, $2, 'case-1') as x", [dispute, result]))[0].x;
    await expect(close("maybe")).rejects.toThrow("dispute_result"); expect(await close("lost")).toBe(true); expect(await close("won")).toBe(false);
    await note(); expect(await open()).toBe(false); expect(await m.resume()).toBe(false);
    // Closed without a loss: renewal can go back on, and a late copy of the message stops nothing.
    const says = async () => (await rows<{ x: boolean }>("select kws_note_dispute($1, 'pi_x', $2, 9900) as x", [dispute, m.provider]))[0].x; expect(await says()).toBe(true);
    await rows("update kws_disputes set closed_at = null, result = null, case_ref = null where dispute_id = $1", [dispute]); expect(await says()).toBe(true);
    // Stripe already says it closed without a loss: closed here too, and an unknown word is refused.
    const heard = async (which: string, ended: string) => (await rows<{ x: boolean }>("select kws_note_dispute($1, 'pi_x', $2, 9900, $3) as x", [which, m.provider, ended]))[0].x;
    await expect(heard(id("du"), "maybe")).rejects.toThrow(); const late = id("du"); expect(await heard(late, "prevented")).toBe(false);
    expect((await rows("select id from kws_payment_work(now(), 'test') where id = $1", [late]))).toEqual([]); // One already open stays with support: renewal may be off for it.
    expect(await heard(dispute, "won")).toBe(false); expect(await open()).toBe(true);
    expect(await close("warning_closed")).toBe(true); expect(await says()).toBe(false); expect(await m.resume()).toBe(true);
  });
  it("lists the payment pages nobody told us the end of, each in its turn (H03 J01-1)", async () => {
    const { intent } = await adultWithIntent();
    const mine = async (mode = "test") => (await rows<{ id: string; stuck: boolean; due: boolean }>("select id, stuck, due from kws_payment_work(now(), $1)", [mode])).filter(w => w.id === intent).map(({ stuck, due }) => ({ stuck, due }));
    // Older ones from the other tests would fill the list.
    await rows("insert into kws_checkout_checks(intent_id, result) select id, 'settled' from billing_intents where id <> $1 on conflict (intent_id) do update set result = 'settled'", [intent]);
    const age = (hours: number) => rows("update billing_intents set session_at = now() - make_interval(hours => $2) where id = $1", [intent, hours]);
    const note = (outcome: string, hours = 0) => rows("select kws_note_checkout($1, $2)", [intent, outcome]).then(() => rows("update kws_checkout_checks set checked_at = now() - make_interval(hours => $2) where intent_id = $1", [intent, hours]));
    expect(await mine()).toEqual([]); await age(2); expect(await mine()).toEqual([{ stuck: false, due: true }]); expect(await mine("live")).toEqual([]);
    await note("waiting", 5); expect(await mine()).toEqual([]); await note("waiting", 7); expect(await mine()).toHaveLength(1);
    await age(61 * 24); expect(await mine()).toEqual([]);
    // Paid and not recorded: told every time, and tried again each hour, also once part of it is on record.
    await note("stuck"); expect(await mine()).toEqual([{ stuck: true, due: false }]);
    await rows("update billing_intents set paid_at = now() where id = $1", [intent]); await note("stuck", 2); expect(await mine()).toEqual([{ stuck: true, due: true }]);
    await note("settled"); expect(await mine()).toEqual([]);
    // One nobody has got round to for a day is told to support, whatever was found before.
    await rows("update billing_intents set paid_at = null where id = $1", [intent]); await age(50);
    await note("waiting", 23); expect(await mine()).toEqual([{ stuck: false, due: true }]); await note("waiting", 25); expect(await mine()).toEqual([{ stuck: true, due: true }]);
    // Twenty-one stuck ones never keep a new one out, whether or not they are due (roll-120 Q01 J01-1).
    await rows("delete from kws_checkout_checks where intent_id = $1", [intent]); await age(2);
    const others: string[] = []; for (let i = 0; i < 21; i++) others.push((await adultWithIntent()).intent);
    for (const hours of [0, 2]) {
      await rows("update billing_intents set session_at = now() - interval '9 hours' where id = any($1)", [others]);
      await rows("insert into kws_checkout_checks(intent_id, result, checked_at) select x, 'stuck', now() - make_interval(hours => $2) from unnest($1::uuid[]) x on conflict (intent_id) do update set checked_at = excluded.checked_at", [others, hours]);
      expect(await mine()).toEqual([{ stuck: false, due: true }]);
      const all = await rows<{ id: string; stuck: boolean }>("select id, stuck from kws_payment_work(now(), 'test')");
      expect(new Set(all.map(w => w.id)).size).toBe(all.length); expect(all.filter(w => w.stuck && others.includes(w.id)).length).toBeGreaterThanOrEqual(20);
    }
    await rows("delete from kws_checkout_checks where intent_id = any($1)", [others]); await rows("insert into kws_checkout_checks(intent_id, result) select x, 'settled' from unnest($1::uuid[]) x", [others]);
  });
  it("is closed to everyone but the server", async () => {
    for (const role of ["anon", "authenticated"]) for (const name of ["kwn_resume(uuid,uuid,uuid)", "kw005_bind_session(uuid,text)", "kws_disputed(text)", "kws_note_dispute(text,text,text,integer,text)", "kws_close_dispute(text,text,text)", "kws_payment_work(timestamptz,text)", "kws_note_checkout(uuid,text)"])
      expect((await rows<{ x: boolean }>("select has_function_privilege($1, $2, 'execute') as x", [role, name]))[0].x, name).toBe(false);
    for (const table of ["kws_disputes", "kws_checkout_checks"]) expect((await rows<{ x: boolean }>("select has_table_privilege('anon', $1, 'select') or has_table_privilege('authenticated', $1, 'select') as x", [table]))[0].x).toBe(false);
  });
});
