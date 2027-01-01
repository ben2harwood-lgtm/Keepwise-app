/** Deleting a paid-up account now (`npm run test:db`): kwe_delete_now and the state it leaves, on real PostgreSQL. Made-up people only. */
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "delete-now"), pgPort: await freePort(), apiPort: 0, appUrl: "http://localhost:3993", reset: true });
});
afterAll(async () => { await stack?.stop(); });
const rows = async (sql: string, args: unknown[] = []) => (await stack.sql(sql, args)).rows;
const one = async (sql: string, args: unknown[] = []) => (await rows(sql, args))[0];
async function member(status = "active") {
  const tag = randomUUID().replace(/-/g, ""); const email = `${tag}@example.test`;
  const subject = (await one("insert into auth.users (email, email_confirmed_at, last_sign_in_at) values ($1, now(), now()) returning id", [email])).id;
  const id = (await one("insert into users (email, auth_subject) values ($1, $2) returning id", [email, subject])).id;
  const intent = await one("select * from kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)", [subject]);
  const sub = await one(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts, current_period_end, status_at, contract_made)
    values ($1, $2, $3, $4, 'family-month', $5, now() - interval '20 days', now() + interval '10 days', now(), now() - interval '20 days') returning id, current_period_end::text as ends`, [id, subject, intent.id, `sub_${tag}`, status]);
  await rows("update billing_intents set paid_at = now() - interval '20 days', payment_id = $2, session_id = $3 where id = $1", [intent.id, `pi_${tag}`, `cs_test_${tag}`]);
  return { id, subject, sub: sub.id, ends: sub.ends };
}
type Member = Awaited<ReturnType<typeof member>>;
const now = (who: Member, ends = who.ends, adult = who.id, refunds: string[] = []) => rows("select * from kwe_delete_now($1, $2, $3::timestamptz, now(), $4)", [adult, who.sub, ends, refunds]);
const state = async (who: Member) => (await one("select kwe_deletion_state($1) as s", [who.id])).s;

it("stores the ending and a deletion due at once in one step, once, over one set for the end of the period", async () => {
  const who = await member();
  expect(await state(who)).toMatchObject({ due: null, pending: false, ending: false });
  await rows("select kwe_queue_deletion($1, $2, $3::timestamptz, now())", [who.id, who.sub, who.ends]);
  const [first] = await now(who); const [again] = await now(who);
  expect(first.key).toBeTruthy(); expect(again).toEqual(first);
  expect(await rows("select action, channel, past_due from notice_acknowledgements where subscription_id = $1 and action = 'end-now'", [who.sub])).toEqual([{ action: "end-now", channel: "account", past_due: false }]);
  const after = await state(who); expect(after).toMatchObject({ pending: true, ending: true }); expect(Date.parse(after.due)).toBeLessThanOrEqual(Date.now() + 1000);
});

it("shows as ending until Stripe's word arrives, for an hour at most, and is then due for deletion by itself", async () => {
  const who = await member(); const [{ key }] = await now(who);
  const due = async () => (await one("select kwe_requested_due($1) as due", [who.id])).due;
  await expect(rows("select kwe_erase_account($1, $2)", [who.subject, "a".repeat(64)])).rejects.toThrow("cancellation_pending");
  await rows("select kwn_complete_cancellation($1, null, false)", [key]);
  expect(await state(who)).toMatchObject({ pending: false, ending: true }); expect(await due()).toBeNull(); // Stripe hasn't said so yet
  await rows("update notice_acknowledgements set completed_at = now() - interval '2 hours' where key = $1", [key]);
  expect(await state(who)).toMatchObject({ pending: false, ending: false });
  await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where id = $1", [who.sub]);
  expect(await state(who)).toMatchObject({ ending: false }); expect(await due()).not.toBeNull();
  await rows("select kws_erase_lapsed($1, $2, now())", [who.subject, "b".repeat(64)]);
  expect(await rows("select 1 from users where id = $1", [who.id])).toEqual([]);
});

it("refuses another adult's membership, a stale page and one that isn't paid up and running, and stores nothing", async () => {
  const who = await member(), other = await member(), late = await member("past_due");
  await expect(now(who, who.ends, other.id)).rejects.toThrow("membership_changed");
  await expect(now(who, "2031-01-01T00:00:00Z")).rejects.toThrow("membership_changed");
  await expect(now(late)).rejects.toThrow("membership_changed");
  await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where id = $1", [other.sub]); await expect(now(other)).rejects.toThrow("membership_changed");
  expect(await rows("select 1 from notice_acknowledgements where user_id = any($1)", [[who.id, other.id, late.id]])).toEqual([]);
  expect(await rows("select 1 from kwe_deletion_queue where user_id = any($1)", [[who.id, other.id, late.id]])).toEqual([]);
  for (const [role, ok] of [["anon", false], ["authenticated", false], ["service_role", true]])
    expect(await one("select has_function_privilege($1, 'kwe_delete_now(uuid,uuid,timestamptz,timestamptz,text[])', 'execute') as ok", [role])).toEqual({ ok });
});

it("stores the refunds that are due in the same step, once, and the deletion waits for each (roll-152 D507)", async () => {
  const who = await member(), other = await member(); const pay = async (m: Member, days: number, refunded = false) => {
    const tag = randomUUID().replace(/-/g, ""); await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end, refunded, refunded_at)
      values ($1, $2, $3, 1100, 'GBP', $4 <> -3, now() + make_interval(days => $4), now() + interval '10 days', $5::boolean, case when $5::boolean then now() end)`, [`in_${tag}`, m.sub, `pi_${tag}`, days, refunded]); return `in_${tag}`; };
  const first = await pay(who, -3), back = await pay(who, -2, true), theirs = await pay(other, -3), later = await pay(who, 1);
  // Somebody else's, one already given back, one not taken yet, or no answer: nothing at all is stored.
  for (const wrong of [[theirs], [first, back], [later], ["in_none"]]) await expect(now(who, who.ends, who.id, wrong)).rejects.toThrow("membership_changed");
  await expect(rows("select * from kwe_delete_now($1, $2, $3::timestamptz, now(), null)", [who.id, who.sub, who.ends])).rejects.toThrow("membership_changed");
  expect(await rows("select 1 from notice_acknowledgements where user_id = $1", [who.id])).toEqual([]); expect(await state(who)).toMatchObject({ due: null });
  const stored = await now(who, who.ends, who.id, [first]);
  expect(stored).toMatchObject([{ action: "end-now", invoice_id: null }, { action: "refund", invoice_id: first }]); expect(await now(who, who.ends, who.id, [first])).toEqual(stored);
  // Each has its own email, and the refund's says how much. Both are on the list the hourly job finishes.
  const acks = await rows("select action, amount_pence from kwn_due_acks(now(), null) where user_id = $1 order by action", [who.id]);
  expect(acks).toEqual([{ action: "end-now", amount_pence: null }, { action: "refund", amount_pence: 1100 }]);
  expect((await rows("select action from kwn_cancellation_work(now()) where user_id = $1 and billing_pending order by action", [who.id])).map(r => r.action)).toEqual(["end-now", "refund"]);
  await rows("select kwn_complete_cancellation($1, null, false)", [stored[0].key]); await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where id = $1", [who.sub]);
  expect(await state(who)).toMatchObject({ pending: true }); await expect(rows("select kwe_erase_account($1, $2)", [who.subject, "c".repeat(64)])).rejects.toThrow("cancellation_pending");
  await rows("select kwn_complete_cancellation($1, null, false)", [stored[1].key]); expect(await state(who)).toMatchObject({ pending: false });
  // A refund already asked for on the account page is used as it is.
  const [asked] = await rows("select * from kwn_request_cancellation($1, $2, 'refund', 'account', now(), $3, null, true)", [other.id, other.sub, theirs]);
  const both = await now(other, other.ends, other.id, [theirs]); expect(both).toHaveLength(2); expect(both[1].key).toBe(asked.key);
});

it("never tells them Family carries on when an upgrade goes back with the whole membership", async () => {
  const who = await member(); const pay = async (tag: string, renewal: boolean, days: number) => { const id = `in_${tag}${randomUUID().replace(/-/g, "")}`;
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1, $2, $3, 1100, 'GBP', $4, now() + make_interval(days => $5), now() + interval '10 days')`,
      [id, who.sub, id.replace("in_", "pi_"), renewal, days]); return id; };
  const family = await pay("f", false, -20), upgrade = await pay("u", true, -2);
  const [request] = await rows("insert into kws_start_requests(intent_id, requested_at, wording) select intent_id, now() - interval '2 days', '2027-01-01.1' from billing_subscriptions where id = $1 returning id", [who.sub]);
  await rows(`update billing_subscriptions set family_plan = 'family-month', plan = 'plus-year', family_invoice = $2, upgrade_invoice = $3, upgrade_request_id = $4,
    upgrade_day = current_date, upgrade_price = 'price_plus', upgrade_due = 1100 where id = $1`, [who.sub, family, upgrade, request.id]);
  const told = () => rows("select family_kept, upgrade from kwn_due_acks(now(), null) where user_id = $1 and action = 'refund'", [who.id]);
  await rows("select * from kwn_request_cancellation($1, $2, 'refund', 'account', now(), $3, null, true)", [who.id, who.sub, upgrade]); expect(await told()).toEqual([{ family_kept: null, upgrade: true }]);
  await rows("delete from notice_acknowledgements where subscription_id = $1", [who.sub]); await now(who, who.ends, who.id, [upgrade]); expect(await told()).toEqual([{ family_kept: false, upgrade: true }]);
  await rows("update billing_payments set refunded = true, refunded_at = now() - interval '1 minute' where invoice_id = $1", [upgrade]); expect(await told()).toEqual([{ family_kept: false, upgrade: true }]);
});

it("stores refunds with any other request to end now, dated by that request, and the deletion waits for them (roll-158 Q02)", async () => {
  const who = await member("past_due"), other = await member(); const pay = async (m: Member, when: string) => { const tag = randomUUID().replace(/-/g, "");
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1, $2, $3, 1100, 'GBP', $4::text = '1 day', now() + $4::text::interval, now() + interval '10 days')`, [`in_${tag}`, m.sub, `pi_${tag}`, when]); return `in_${tag}`; };
  const first = await pay(who, "-3 days"), later = await pay(who, "1 day"), theirs = await pay(other, "-3 days");
  const [end] = await rows("select * from kwn_request_cancellation($1, $2, 'end-now', 'email', now() - interval '1 day', null, 'case-1', true)", [who.id, who.sub]);
  const ask = async (key: string, refunds: string[] | null) => (await one("select kwe_end_refunds($1, $2) as ok", [key, refunds])).ok;
  for (const wrong of [[theirs], [first, later], ["in_none"], null]) expect(await ask(end.key, wrong)).toBe(false);
  expect(await ask("none", [first])).toBe(false); expect(await rows("select 1 from notice_acknowledgements where action = 'refund' and user_id = $1", [who.id])).toEqual([]);
  expect(await ask(end.key, [first])).toBe(true); expect(await ask(end.key, [first])).toBe(true);
  const stored = await rows("select key, invoice_id, channel, evidence_ref, notified_at, amount_pence from notice_acknowledgements where action = 'refund' and user_id = $1", [who.id]);
  expect(stored).toMatchObject([{ invoice_id: first, channel: "email", evidence_ref: "case-1", notified_at: end.notified_at, amount_pence: 1100 }]);
  await rows("select kwn_complete_cancellation($1, null, false)", [end.key]); await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where id = $1", [who.sub]);
  expect(await state(who)).toMatchObject({ pending: true }); await expect(rows("select kwe_erase_account($1, $2)", [who.subject, "d".repeat(64)])).rejects.toThrow("cancellation_pending");
  expect((await rows("select action from kwn_cancellation_work(now()) where user_id = $1 and billing_pending", [who.id])).map(r => r.action)).toEqual(["refund"]);
  for (const [role, ok] of [["anon", false], ["authenticated", false], ["service_role", true]]) expect(await one("select has_function_privilege($1, 'kwe_end_refunds(text,text[])', 'execute') as ok", [role])).toEqual({ ok });
});
