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
const now = (who: Member, ends = who.ends, adult = who.id) => rows("select * from kwe_delete_now($1, $2, $3::timestamptz, now())", [adult, who.sub, ends]);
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
    expect(await one("select has_function_privilege($1, 'kwe_delete_now(uuid,uuid,timestamptz,timestamptz)', 'execute') as ok", [role])).toEqual({ ok });
});
