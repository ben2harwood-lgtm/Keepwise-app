/**
 * KW-S2 database tests (`npm run test:db`): the subscription tables and RPCs in
 * supabase/migrations/kws_subscriptions.sql, on real PostgreSQL built from the real SQL files.
 * Made-up ids only; no payment provider is contacted.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomUUID } from "node:crypto";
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

/** A made-up adult with a bound founding checkout intent. */
async function adultWithIntent() {
  const subject = randomUUID();
  const [user] = await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`s-${subject}@example.test`, subject]);
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence,
    period_start, period_end, session_id) values ($1, $2, 'system', 'price_madeup', 7900, now(), now() + interval '1 year', $3) returning id`,
    [user.id, subject, id("cs_test")]);
  return { user: user.id, intent: intent.id };
}
async function bind(intent: string, sub: string, starts = "2027-01-18T00:00:00Z", ends = "2028-01-18T00:00:00Z") {
  return rows("select * from kws_bind_subscription($1, $2, 'founding', $3, $4, now() - interval '500 days')", [intent, sub, starts, ends]);
}
async function apply(event: Record<string, unknown>) {
  const e = { version: "1", ...event };
  return stack.sql("select kws_apply_event($1::jsonb, $2)", [JSON.stringify(e), digest(e)]);
}
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const window = async (user: string) => rows<{ access_starts: Date; access_ends: Date }>("select * from kws_access_window($1)", [user]);

describe("kws_subscriptions", () => {
  it("binds once per intent and per subscription, idempotently", async () => {
    const a = await adultWithIntent(); const sub = id("sub");
    await bind(a.intent, sub);
    await expect(bind(a.intent, sub)).resolves.toHaveLength(1);
    await expect(bind(a.intent, id("sub"))).rejects.toThrow(/subscription_conflict/);
    const b = await adultWithIntent();
    await expect(bind(b.intent, sub)).rejects.toThrow(/subscription_conflict/);
  });

  it("grants a founding window from 18 Jan 2027 to the paid period end, and nothing before a paid first invoice", async () => {
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub);
    expect(await window(a.user)).toHaveLength(0);
    const paid = { id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"),
      amountPence: 7900, currency: "GBP", renewal: false, paidAt: ago(3), periodEnd: "2028-01-18T00:00:00Z",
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
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, ...first, amountPence: 7900, currency: "GBP",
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

  it("a refunded renewal falls back to the earlier period; a refunded first payment closes access", async () => {
    const firstEnd = ago(35);
    const a = await adultWithIntent(); const sub = id("sub"); await bind(a.intent, sub, ago(400), firstEnd);
    const first = { invoice: id("in"), paymentId: id("pi") };
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, ...first, amountPence: 7900, currency: "GBP",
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
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"), amountPence: 7900,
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
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: sub, invoice: id("in"), paymentId: id("pi"), amountPence: 7900,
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

  it("retention lists members whose membership ended over 24 months ago, and no one else", async () => {
    const cutoff = new Date(Date.now() - 730 * 86_400_000).toISOString();
    const lapsed = async () => (await rows<{ user_id: string; membership_ended: Date }>(
      "select * from kws_lapsed_members($1::timestamptz, 500)", [cutoff])).map(r => r.user_id);
    // An ended subscription, last paid period long ago.
    const old = await adultWithIntent(); const oldSub = id("sub");
    await bind(old.intent, oldSub, "2023-01-18T00:00:00Z", "2024-01-18T00:00:00Z");
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: oldSub, invoice: id("in"), paymentId: id("pi"), amountPence: 7900,
      currency: "GBP", renewal: false, paidAt: "2023-01-18T00:00:00Z", periodEnd: "2024-01-18T00:00:00Z", occurredAt: ago(450) });
    await apply({ id: id("evt"), kind: "subscription_state", subscription: oldSub, status: "canceled", periodEnd: "2024-01-18T00:00:00Z",
      cancelAtPeriodEnd: false, endedAt: "2024-01-18T00:00:00Z", occurredAt: ago(449) });
    // The same, but ended only a year ago.
    const recent = await adultWithIntent(); const recentSub = id("sub");
    await bind(recent.intent, recentSub, ago(800), ago(435));
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: recentSub, invoice: id("in"), paymentId: id("pi"), amountPence: 7900,
      currency: "GBP", renewal: false, paidAt: ago(800), periodEnd: ago(365), occurredAt: ago(799) });
    await apply({ id: id("evt"), kind: "subscription_state", subscription: recentSub, status: "canceled", periodEnd: ago(365),
      cancelAtPeriodEnd: false, endedAt: ago(365), occurredAt: ago(364) });
    // A live subscription whose first period started long ago.
    const live = await adultWithIntent(); const liveSub = id("sub");
    await bind(live.intent, liveSub, "2023-01-18T00:00:00Z", "2024-01-18T00:00:00Z");
    await apply({ id: id("evt"), kind: "invoice_paid", subscription: liveSub, invoice: id("in"), paymentId: id("pi"), amountPence: 7900,
      currency: "GBP", renewal: false, paidAt: "2023-01-18T00:00:00Z", periodEnd: "2024-01-18T00:00:00Z", occurredAt: ago(450) });
    await apply({ id: id("evt"), kind: "subscription_state", subscription: liveSub, status: "past_due", periodEnd: "2024-01-18T00:00:00Z",
      cancelAtPeriodEnd: false, endedAt: "", occurredAt: ago(449) });
    // One-off memberships from before subscriptions: one lapsed, one refunded long ago, one current.
    const oneOff = async (paidDaysAgo: number, refundedDaysAgo?: number) => {
      const a = await adultWithIntent();
      await stack.sql(`update billing_intents set paid_at = $2, period_start = $2, period_end = $2::timestamptz + interval '1 year',
        payment_id = $3, refunded = $4, lifecycle_kind = case when $4 then 'refunded' else 'paid' end,
        lifecycle_at = coalesce($5, $2) where id = $1`,
        [a.intent, ago(paidDaysAgo), id("pi"), refundedDaysAgo !== undefined, refundedDaysAgo !== undefined ? ago(refundedDaysAgo) : null]);
      return a.user;
    };
    const lapsedOneOff = await oneOff(1200);
    const refundedOneOff = await oneOff(800, 790);
    const currentOneOff = await oneOff(400);
    const neverPaid = (await adultWithIntent()).user;
    const listed = await lapsed();
    expect(listed).toEqual(expect.arrayContaining([old.user, lapsedOneOff, refundedOneOff]));
    for (const user of [recent.user, live.user, currentOneOff, neverPaid]) expect(listed).not.toContain(user);
    // The listed member erases through the normal path; payment rows stay, unlinked.
    const [{ auth_subject: subject }] = await rows<{ auth_subject: string }>("select auth_subject from users where id = $1", [old.user]);
    await stack.sql("select kwe_erase_account($1::uuid, $2, '[]'::jsonb)", [subject, digest(randomUUID())]);
    expect(await lapsed()).not.toContain(old.user);
    expect(await rows("select 1 from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where s.provider_subscription = $1",
      [oldSub])).toHaveLength(1);
  });

  it("retention listing is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      const [fn] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_lapsed_members(timestamptz,integer)', 'execute') as ok", [role]);
      expect(fn.ok).toBe(false);
    }
    const [svc] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', 'kws_lapsed_members(timestamptz,integer)', 'execute') as ok");
    expect(svc.ok).toBe(true);
  });

  it("is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      const [grant] = await rows<{ ok: boolean }>("select has_table_privilege($1, 'billing_payments', 'select') as ok", [role]);
      expect(grant.ok).toBe(false);
      const [fn] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_access_window(uuid)', 'execute') as ok", [role]);
      expect(fn.ok).toBe(false);
    }
  });
});
