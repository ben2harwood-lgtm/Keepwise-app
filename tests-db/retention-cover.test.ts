/**
 * KW-S2 retention follow-up (`npm run test:db`): kws_retention_cover.sql, then kws_retention_followup.sql (legacy
 * one-off cover ends with the app's access period; abandoned sign-ups are deleted).
 * Household cover is remembered when it ends (removal, refund, payer deletion), and the final erase check
 * serialises with a sign-in, a co-member's renewal and a household approval (two real connections).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes, randomUUID } from "node:crypto";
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "cover"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3996", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const b64 = (n: number) => randomBytes(n).toString("base64");
const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "")}`;
const digest = () => createHash("sha256").update(randomUUID()).digest("hex");
const DAY = 86400e3;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const ahead = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const AT = () => new Date(Date.now() - 60e3).toISOString();

async function adult(madeDaysAgo: number, signedInDaysAgo: number | null) {
  const subject = randomUUID();
  await rows("insert into auth.users (id, email, created_at, last_sign_in_at) values ($1, $2, $3, $4)",
    [subject, `c-${subject}@example.test`, ago(madeDaysAgo), signedInDaysAgo === null ? null : ago(signedInDaysAgo)]);
  const [u] = await rows<{ id: string }>("insert into users (email, auth_subject, created_at) values ($1, $2, $3) returning id",
    [`c-${subject}@example.test`, subject, ago(madeDaysAgo)]);
  return { id: u.id, subject };
}
async function member(user: string, starts: string, ends: string) {
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
    period_start, period_end, session_id) select id, auth_subject, 'system', 'family-year', 'price_madeup', 9900, $2::timestamptz,
    $2::timestamptz + interval '1 year', $3 from users where id = $1 returning id`, [user, starts, id("cs_test")]);
  const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, status_at) values ($1, $2, $3, 'family-year', 'active', $4, $5, now()) returning id`,
    [user, intent.id, id("sub"), starts, ends]);
  await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
    values ($1, $2, $3, 9900, 'GBP', false, $4::timestamptz - interval '1 day', $5)`, [id("in"), sub.id, id("pi"), starts, ends]);
  return sub.id;
}
async function household(...users: string[]) {
  const [h] = await rows<{ id: string }>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id", [b64(12), b64(24 * 1024 + 16)]);
  for (const u of users) await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [h.id, u, b64(91)]);
  return h.id;
}
const dueOf = async (user: string) => (await rows<{ due: Date | null }>("select kws_account_due($1, $2::timestamptz) as due", [user, AT()]))[0].due;
const listed = async () => (await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500)", [AT()])).map(r => r.user_id);
const erase = (subject: string) => stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz, '[]'::jsonb)", [subject, digest(), AT()]);
const later = (due: Date | null, days: number) => due !== null && new Date(due).getTime() > Date.now() + days * DAY;

describe("founding grant retention", () => {
  it.each(["expiry", "early revocation"])("keeps the recipient and household for 24 months after %s", async (ending) => {
    const recipient = await adult(1200, 1000);
    const partner = await adult(1200, 1000);
    await household(recipient.id, partner.id);
    const year = new Date().getUTCFullYear();
    const end = `${year - 1}-06-01T12:00:00Z`;
    const revoked = ending === "early revocation";
    await rows(`insert into kw_founding_grants(recipient_id, redeemed_at, ends_at, revoked_at)
      values ($1, $2::timestamptz - interval '12 months', $2, $3)`,
      [recipient.id, revoked ? `${year - 1}-09-01T12:00:00Z` : end, revoked ? end : null]);

    const list = await listed();
    for (const user of [recipient, partner]) {
      expect(await dueOf(user.id)).toEqual(new Date(`${year + 1}-06-01T12:00:00Z`));
      expect(list).not.toContain(user.id);
      await expect(erase(user.subject)).rejects.toThrow(/not_lapsed/);
    }
  });
});

describe("household cover is remembered when it ends", () => {
  it("removal from a paying household: kept 24 months from the removal, not from the old sign-in", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    await member(payer.id, ago(30), ahead(300));
    await household(payer.id, joiner.id);
    await rows("delete from sync_devices where user_id = $1", [joiner.id]);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
    await expect(erase(joiner.subject)).rejects.toThrow(/not_lapsed/);
  });

  it("cover that ended yesterday is remembered even when another payer's window starts next month", async () => {
    const ended = await adult(900, 1); const future = await adult(900, 1); const joiner = await adult(900, 800);
    await member(ended.id, ago(366), ago(1));
    await member(future.id, ahead(30), ahead(395));
    await household(ended.id, future.id, joiner.id);
    const [{ cover }] = await rows<{ cover: Date | null }>("select kws_household_cover($1, now()) as cover", [joiner.id]);
    expect(cover && Math.abs(new Date(cover).getTime() - Date.now() + DAY) < 2 * 60e3).toBe(true);
    await rows("delete from sync_devices where user_id = $1", [joiner.id]);
    const [seen] = await rows<{ cover_ends: Date }>("select cover_ends from kws_cover_seen where user_id = $1", [joiner.id]);
    expect(seen).toBeDefined();
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
    await expect(erase(joiner.subject)).rejects.toThrow(/not_lapsed/);
  });

  it("the same payer's next subscription (not started yet) never hides the one that ended yesterday", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    await member(payer.id, ago(366), ago(1));
    await rows("update billing_intents set retired_at = now() where user_id = $1", [payer.id]); // a new checkout retires the old one
    await member(payer.id, ahead(30), ahead(395));
    await household(payer.id, joiner.id);
    const [{ cover }] = await rows<{ cover: Date | null }>("select kws_household_cover($1, now()) as cover", [joiner.id]);
    expect(cover && Math.abs(new Date(cover).getTime() - Date.now() + DAY) < 2 * 60e3).toBe(true);
    await rows("delete from sync_devices where user_id = $1", [joiner.id]);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
  });

  it("a legacy one-off payer's household covers the joiner too, while open and for 24 months after leaving", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select id, auth_subject, 'system', 'price_madeup', 9900, now() - interval '100 days', now() - interval '100 days' + interval '1 year', $2,
        now() - interval '100 days', $3 from users where id = $1`, [payer.id, id("cs_test"), id("pi")]);
    await household(payer.id, joiner.id);
    expect(await dueOf(joiner.id)).toBeNull();
    expect(await listed()).not.toContain(joiner.id);
    await rows("delete from sync_devices where user_id = $1", [joiner.id]);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
    await expect(erase(joiner.subject)).rejects.toThrow(/not_lapsed/);
    // A legacy purchase from January 2023 with no end date never ends (MEMBERSHIP_ACCESS_DAYS unset): still covers.
    const old = await adult(1500, 1); const joinerB = await adult(1500, 900);
    await rows("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', '2023-01-10T00:00:00Z')", [old.id]);
    await household(old.id, joinerB.id);
    expect(await dueOf(joinerB.id)).toBeNull();
    expect(await listed()).not.toContain(joinerB.id);
    await rows("delete from sync_devices where user_id = $1", [joinerB.id]);
    expect(later(await dueOf(joinerB.id), 700)).toBe(true);
  });

  it("a refund that ends the payer's window", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    const sub = await member(payer.id, ago(30), ahead(300));
    await household(payer.id, joiner.id);
    await rows("update billing_payments set refunded = true, refunded_at = now() where subscription_id = $1", [sub]);
    expect(await rows("select 1 from kws_household_window($1)", [joiner.id])).toEqual([]);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
  });

  it("the payer's deletion", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    await member(payer.id, ago(30), ahead(300));
    await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where user_id = $1", [payer.id]);
    await household(payer.id, joiner.id);
    await rows("update billing_intents set retired_at = now() where user_id = $1", [payer.id]);
    await rows("select kwe_erase_account($1::uuid, $2, '[]'::jsonb)", [payer.subject, digest()]);
    expect(await rows("select 1 from users where id = $1", [payer.id])).toEqual([]);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
    expect(await listed()).not.toContain(joiner.id);
  });

  it("a cover that expired long ago does not extend anything, and only a date is kept", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 1400);
    await member(payer.id, ago(1300), ago(800));
    await household(payer.id, joiner.id);
    await rows("delete from sync_devices where user_id = $1", [joiner.id]);
    expect(await listed()).toContain(joiner.id);
    const cols = await rows<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'kws_cover_seen' order by 1");
    expect(cols.map(c => c.column_name)).toEqual(["cover_ends", "user_id"]);
    for (const role of ["anon", "authenticated", "service_role"]) {
      const [r] = await rows<{ ok: boolean }>("select has_table_privilege($1, 'kws_cover_seen', 'select') as ok", [role]);
      expect(r.ok).toBe(false);
    }
  });
});

describe("the final erase check waits for events that would stop it", () => {
  const connect = () => stack.connect();
  const settle = () => new Promise(r => setTimeout(r, 300));

  it("leave everywhere locks households before cover and devices after it, even from a removed browser", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 800);
    await member(payer.id, ago(30), ahead(300));
    const hid = await household(payer.id, joiner.id);
    const billing = await connect();
    try {
      await billing.query("begin");
      await billing.query("select pg_advisory_xact_lock(kws_cover_lock_key($1))", [payer.id]);
      const leave = rows("select kwsync_leave($1, $2, true)", [joiner.id, randomUUID()]);
      await settle();
      // While waiting for the cover lock, leave must hold the household but no browser row.
      const homes = await billing.query("select id from sync_households where id = $1 for update skip locked", [hid]);
      const browsers = await billing.query("select id from sync_devices where user_id = $1 for update skip locked", [joiner.id]);
      await billing.query("commit");
      await leave;
      expect(homes.rows).toHaveLength(0);
      expect(browsers.rows).toHaveLength(1);
    } finally { await billing.end(); }
    expect(await rows("select 1 from sync_devices where user_id = $1", [joiner.id])).toHaveLength(0);
    expect(later(await dueOf(joiner.id), 700)).toBe(true);
  });

  it("two paying co-members' billing updates at once never deadlock on each other's cover notes", async () => {
    const a = await adult(900, 1); const b = await adult(900, 1); const j = await adult(900, 1);
    const subA = await member(a.id, ago(30), ahead(300)); const subB = await member(b.id, ago(30), ahead(300));
    await household(a.id, b.id, j.id);
    const one = await connect(); const two = await connect();
    try {
      await one.query("begin"); await two.query("begin");
      // As kws_apply_event does: each takes its own adult's rows FOR UPDATE, then changes the subscription.
      await one.query("select 1 from billing_subscriptions where id = $1 for update", [subA]);
      await one.query("select 1 from users where id = $1 for update", [a.id]);
      await two.query("select 1 from billing_subscriptions where id = $1 for update", [subB]);
      await two.query("select 1 from users where id = $1 for update", [b.id]);
      const first = one.query("update billing_subscriptions set status_at = now() where id = $1", [subA]).then(() => one.query("commit"));
      const second = two.query("update billing_subscriptions set status_at = now() where id = $1", [subB]).then(() => two.query("commit"));
      await Promise.all([first, second]);
      expect((await rows("select 1 from kws_cover_seen where user_id = any($1::uuid[])", [[a.id, b.id, j.id]])).length).toBe(3);
    } finally { await one.end(); await two.end(); }
    // The cover date is deleted with the account.
    await rows("delete from sync_devices where user_id = $1", [j.id]);
    await rows("delete from users where id = $1", [j.id]);
    expect(await rows("select 1 from kws_cover_seen where user_id = $1", [j.id])).toHaveLength(0);
  });

  it("an erasure's billing change and a co-member's billing change at once: no lock upgrade, no deadlock", async () => {
    const a = await adult(900, 1); const b = await adult(900, 1);
    const subA = await member(a.id, ago(30), ahead(300)); const subB = await member(b.id, ago(30), ahead(300));
    await household(a.id, b.id);
    const erasing = await connect(); const billing = await connect();
    try {
      await erasing.query("begin"); await billing.query("begin");
      // As kwe_erase_account does first: detach A's subscription (its cover trigger takes A's cover lock exclusively).
      await erasing.query("update billing_subscriptions set status_at = now() where id = $1", [subA]);
      const other = billing.query("update billing_subscriptions set status_at = now() where id = $1", [subB]);
      await settle();
      // Then the account deletion's own exclusive request: already held, so it never waits on B.
      await erasing.query("select pg_advisory_xact_lock(kws_cover_lock_key($1))", [a.id]);
      await erasing.query("commit");
      await other; await billing.query("commit");
    } finally { await erasing.end(); await billing.end(); }
  });

  it("deleting a joiner with no billing rows while the payer's billing changes: one lock order, no deadlock", async () => {
    let payer = await adult(900, 1); let joiner = await adult(900, 1);
    if (joiner.id < payer.id) [payer, joiner] = [joiner, payer]; // the joiner's id sorts after the payer's
    const sub = await member(payer.id, ago(30), ahead(300));
    await household(payer.id, joiner.id);
    const deleting = await connect(); const billing = await connect();
    try {
      await billing.query("begin"); await deleting.query("begin");
      const del = deleting.query("delete from users where id = $1", [joiner.id]).then(() => deleting.query("commit"));
      const upd = billing.query("update billing_subscriptions set status_at = now() where id = $1", [sub]).then(() => billing.query("commit"));
      await Promise.all([del, upd]);
    } finally { await deleting.end(); await billing.end(); }
    expect(await rows("select 1 from users where id = $1", [joiner.id])).toHaveLength(0);
    expect(await rows("select 1 from kws_cover_seen where user_id = $1", [joiner.id])).toHaveLength(0);
  });

  it("deleting an account while another adult removes its browser (kwsync_rotate's lock order): no deadlock", async () => {
    const payer = await adult(900, 1); const joiner = await adult(900, 1);
    await member(payer.id, ago(30), ahead(300));
    const hid = await household(payer.id, joiner.id);
    const [{ id: device }] = await rows<{ id: string }>("select id from sync_devices where user_id = $1", [joiner.id]);
    const rotating = await connect(); const deleting = await connect();
    try {
      // As kwsync_rotate: the household row first, then the browser row its DELETE locks before the cover trigger.
      await rotating.query("begin");
      await rotating.query("select 1 from sync_households where id = $1 for update", [hid]);
      await rotating.query("select 1 from sync_devices where id = $1 for update", [device]);
      await deleting.query("begin");
      const del = deleting.query("delete from users where id = $1", [joiner.id]).then(() => deleting.query("commit"));
      await settle();
      // The rotation's delete now asks for the cover locks. Before the fix the account deletion already held them
      // and waited on this browser row: a deadlock.
      await rotating.query("delete from sync_devices where id = $1", [device]);
      await rotating.query("commit");
      await del;
    } finally { await rotating.end(); await deleting.end(); }
    expect(await rows("select 1 from users where id = $1", [joiner.id])).toHaveLength(0);
    expect(await rows("select 1 from kws_cover_seen where user_id = $1", [joiner.id])).toHaveLength(0);
  });

  it("one statement removing two adults' browsers while a third adult's billing changes: no lock upgrade, no deadlock", async () => {
    const people = [await adult(900, 1), await adult(900, 1), await adult(900, 1)].sort((x, y) => x.id < y.id ? -1 : 1);
    const [b, c, a] = people; // ids: b < c < a
    const subC = await member(c.id, ago(30), ahead(300));
    const hid = await household(a.id, b.id, c.id);
    const [devA] = await rows<{ id: string }>("select id from sync_devices where user_id = $1", [a.id]);
    const [devB] = await rows<{ id: string }>("select id from sync_devices where user_id = $1", [b.id]);
    const rotating = await connect(); const billing = await connect();
    try {
      await rotating.query("begin");
      await rotating.query("select 1 from sync_households where id = $1 for update", [hid]);
      await rotating.query("delete from sync_devices where id = $1", [devA.id]); // A removed first
      await billing.query("begin");
      const upd = billing.query("update billing_subscriptions set status_at = now() where id = $1", [subC]).then(() => billing.query("commit"));
      await settle();
      // Then B, in the same transaction (as kwsync_rotate's one DELETE does row by row). Before the fix this asked for
      // B exclusively while the billing change held B shared and waited for this transaction: a deadlock.
      await rotating.query("delete from sync_devices where id = $1", [devB.id]);
      await rotating.query("commit");
      await upd;
    } finally { await rotating.end(); await billing.end(); }
    expect(await rows("select 1 from sync_devices where household_id = $1", [hid])).toHaveLength(1);
  });

  it("a cover note in flight never leaves a row behind for an account deleted meanwhile", async () => {
    const a = await adult(900, 1); const j = await adult(900, 1);
    await member(a.id, ago(30), ahead(300));
    const hid = await household(a.id, j.id);
    const noter = await connect();
    try {
      await noter.query("begin");
      await noter.query("select kws_note_cover_in($1)", [hid]); // holds the shared cover locks, row for j written
      let done = false;
      const deleting = stack.sql("delete from users where id = $1", [j.id]).finally(() => { done = true; });
      await settle();
      expect(done).toBe(false); // the deletion waits for the note
      await noter.query("commit");
      await deleting;
      expect(await rows("select 1 from kws_cover_seen where user_id = $1", [j.id])).toHaveLength(0);
    } finally { await noter.end(); }
  });

  it("a co-member's one-off payment made after the job's cutoff still stops the erasure", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 800);
    await household(payer.id, joiner.id);
    const cutoff = new Date(Date.now() - 120e3).toISOString();
    expect((await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500)", [cutoff])).map(r => r.user_id)).toContain(joiner.id);
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select id, auth_subject, 'system', 'price_madeup', 9900, now() - interval '30 seconds', now() - interval '30 seconds' + interval '1 year', $2,
        now() - interval '30 seconds', $3 from users where id = $1`, [payer.id, id("cs_test"), id("pi")]);
    await expect(stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz, '[]'::jsonb)", [joiner.subject, digest(), cutoff]))
      .rejects.toThrow(/not_lapsed/);
    expect(await rows("select 1 from users where id = $1", [joiner.id])).toHaveLength(1);
  });

  it("a one-off payment that lands while the erasure waits for its locks still stops it (clock time, not now())", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 800);
    await household(payer.id, joiner.id);
    expect(await listed()).toContain(joiner.id);
    const paying = await connect();
    try {
      await paying.query("begin");
      await paying.query("select 1 from users where id = $1 for update", [payer.id]); // as the payment webhook holds it
      let done = false;
      const attempt = erase(joiner.subject).then(() => "erased", (e: Error) => e.message).finally(() => { done = true; });
      await settle();
      expect(done).toBe(false); // the erasure started, and waits
      // Read the clock once after erasure starts so the period spans exactly one year.
      await paying.query(`with payment as (select clock_timestamp() as paid_at)
        insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
        select id, auth_subject, 'system', 'price_madeup', 9900, payment.paid_at, payment.paid_at + interval '1 year', $2,
          payment.paid_at, $3 from users cross join payment where id = $1`, [payer.id, id("cs_test"), id("pi")]);
      await paying.query("commit");
      expect(await attempt).toMatch(/not_lapsed/);
      expect(await rows("select 1 from users where id = $1", [joiner.id])).toHaveLength(1);
    } finally { await paying.end(); }
  });

  it("a former payer's self-service deletion while a co-member leaves: households first, no deadlock", async () => {
    const payer = await adult(900, 1); const other = await adult(900, 1);
    await member(payer.id, ago(400), ago(30));
    await rows("update billing_subscriptions set status = 'canceled', ended_at = now() - interval '30 days' where user_id = $1", [payer.id]);
    await rows("update billing_intents set retired_at = now() where user_id = $1", [payer.id]);
    const hid = await household(payer.id, other.id);
    const leaving = await connect(); const deleting = await connect();
    try {
      // As kws_leave_households: the household row first, then (on delete) the browsers' cover notes.
      await leaving.query("begin");
      await leaving.query("select 1 from sync_households where id = $1 for update", [hid]);
      await deleting.query("begin");
      const del = deleting.query("select kwe_erase_account($1::uuid, $2, '[]'::jsonb)", [payer.subject, digest()])
        .then(() => deleting.query("commit"));
      await settle();
      // Before the fix the deletion had already detached the subscription (taking the cover locks) and waited for
      // the household here, while this delete's cover note waited for those locks: a deadlock.
      await leaving.query("delete from sync_devices where household_id = $1 and user_id = $2", [hid, other.id]);
      await leaving.query("commit");
      await del;
    } finally { await leaving.end(); await deleting.end(); }
    expect(await rows("select 1 from users where id = $1", [payer.id])).toHaveLength(0);
    expect(await rows("select 1 from sync_devices where user_id = $1", [other.id])).toHaveLength(0);
  });

  it("a co-member's first subscription checkout binding while the erasure waits: users before the checkout, no deadlock", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 800);
    await household(payer.id, joiner.id);
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
      period_start, period_end, session_id) select id, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [payer.id, id("cs_test")]);
    const holding = await connect(); const binding = await connect();
    try {
      await holding.query("begin");
      await holding.query("select 1 from users where id = $1 for update", [payer.id]); // a webhook holds the payer for a moment
      const erasure = erase(joiner.subject).then(() => "erased", (e: Error) => e.message);
      await settle(); // the erasure took the subscriptions and waits for the payer's users row
      await binding.query("begin");
      const bound = binding.query("select kws_bind_subscription($1::uuid, $2, 'family-year', now(), now() + interval '1 year', now())",
        [intent.id, id("sub")]).then(() => binding.query("commit")).then(() => "bound", (e: Error) => e.message);
      await settle();
      // Before the fix the binder held the checkout and waited for the payer's row, which the erasure got next while
      // it waited for that checkout: PostgreSQL aborted one of them (a paid membership left unrecorded).
      await holding.query("commit");
      const [erased, bind] = await Promise.all([erasure, bound]);
      expect(bind).toBe("bound");
      expect(erased).not.toMatch(/deadlock/);
    } finally { await holding.end(); await binding.end(); }
  });

  it("a sign-in in flight: erasure waits, then sees it and refuses", async () => {
    const idle = await adult(900, 760);
    expect(await listed()).toContain(idle.id);
    const other = await connect();
    try {
      await other.query("begin");
      await other.query("update auth.users set last_sign_in_at = now() where id = $1", [idle.subject]);
      let done = false;
      const attempt = erase(idle.subject).then(() => "erased", (e: Error) => e.message).finally(() => { done = true; });
      await settle();
      expect(done).toBe(false);
      await other.query("commit");
      expect(await attempt).toMatch(/not_lapsed/);
      expect(await rows("select 1 from users where id = $1", [idle.id])).toHaveLength(1);
    } finally { await other.end(); }
  });

  it("a co-member's renewal in flight: erasure waits, then sees the new cover and refuses", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 800);
    const sub = await member(payer.id, ago(1300), ago(760));
    await household(payer.id, joiner.id);
    expect(await listed()).toContain(joiner.id);
    const other = await connect();
    try {
      await other.query("begin");
      await other.query("select 1 from billing_subscriptions where id = $1 for update", [sub]);
      await other.query("select 1 from users where id = $1 for update", [payer.id]);
      await other.query(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
        values ($1, $2, $3, 9900, 'GBP', true, now(), $4)`, [id("in"), sub, id("pi"), ahead(365)]);
      let done = false;
      const attempt = erase(joiner.subject).then(() => "erased", (e: Error) => e.message).finally(() => { done = true; });
      await settle();
      expect(done).toBe(false);
      await other.query("commit");
      expect(await attempt).toMatch(/not_lapsed/);
      expect(await rows("select 1 from users where id = $1", [joiner.id])).toHaveLength(1);
    } finally { await other.end(); }
  });

  it("an approval into a paying household in flight: erasure waits, then refuses", async () => {
    const payer = await adult(900, 1); const idle = await adult(900, 760);
    await member(payer.id, ago(30), ahead(300));
    const hid = await household(payer.id);
    await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
      values ($1, $2, $3, 'pending', null, null)`, [hid, idle.id, b64(91)]);
    expect(await listed()).toContain(idle.id);
    const other = await connect();
    try {
      await other.query("begin");
      await other.query(`update sync_devices set status = 'active', wrapped_key = '{"v":1}'::jsonb, key_epoch = 1 where user_id = $1`, [idle.id]);
      let done = false;
      const attempt = erase(idle.subject).then(() => "erased", (e: Error) => e.message).finally(() => { done = true; });
      await settle();
      expect(done).toBe(false);
      await other.query("commit");
      expect(await attempt).toMatch(/not_lapsed/);
    } finally { await other.end(); }
  });
});

describe("leaving every shared household from the account page", () => {
  it("removes every browser of the adult in every household, and only then reports how many it left", async () => {
    const a = await adult(10, 1); const b = await adult(10, 1); const c = await adult(10, 1);
    const one = await household(a.id, b.id); const two = await household(a.id, c.id);
    await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
      values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [one, a.id, b64(91)]);
    expect((await rows<{ n: number }>("select (kws_household_browsers($1)->>'browsers')::int as n", [a.id]))[0].n).toBe(3);
    expect((await rows<{ n: number }>("select (kws_leave_households($1)->>'left')::int as n", [a.id]))[0].n).toBe(2);
    expect((await rows<{ n: number }>("select (kws_household_browsers($1)->>'browsers')::int as n", [a.id]))[0].n).toBe(0);
    expect((await rows("select 1 from sync_devices where household_id = any($1::uuid[]) and user_id <> $2", [[one, two], a.id])).length).toBe(2);
    expect((await rows<{ n: number }>("select (kws_leave_households($1)->>'left')::int as n", [a.id]))[0].n).toBe(0);
  });
});

describe("before claiming full retention coverage (Astra, PR 76 round 7)", () => {
  it("legacy one-off cover ends where the app says (MEMBERSHIP_ACCESS_DAYS mirrored), chained over paid renewals", async () => {
    const payer = await adult(1500, 1); const joiner = await adult(1500, 900);
    await rows("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', '2023-01-10T00:00:00Z')", [payer.id]);
    await household(payer.id, joiner.id);
    try {
      expect(await dueOf(joiner.id)).toBeNull(); // unset: never ends, as in the app
      await rows("select kws_set_access_days(365)");
      // Ended 10 January 2024: kept 24 months after that (10 January 2026), and after the joiner's own sign-in rule.
      const due = await dueOf(joiner.id);
      expect(due).not.toBeNull(); expect(new Date(due!).getTime()).toBeLessThan(Date.now());
      expect(await listed()).toContain(joiner.id);
      // A paid stay-current renewal on 1 December 2023 runs on from the earlier end: to 9 January 2025, so the joiner
      // is kept until 9 January 2027.
      await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
        select id, auth_subject, 'stay-current', 'price_madeup', 2900, '2023-12-01T00:00:00Z', '2024-12-01T00:00:00Z', $2, '2023-12-01T00:00:00Z', $3
        from users where id = $1`, [payer.id, id("cs_test"), id("pi")]);
      const [w] = await rows<{ ends: Date }>("select ends from kws_legacy_cover($1)", [payer.id]);
      expect(new Date(w.ends).toISOString()).toBe("2025-01-09T00:00:00.000Z");
      const kept = await dueOf(joiner.id);
      expect(new Date(kept!).toISOString()).toBe("2027-01-09T00:00:00.000Z");
      expect(await listed()).not.toContain(joiner.id);
    } finally { await rows("select kws_set_access_days(null)"); }
  });

  it("an abandoned sign-up (a sign-in account with no account row) is listed within 30 days and deleted under its own lock", async () => {
    const make = async (madeDaysAgo: number, signedInDaysAgo: number | null) => {
      const subject = randomUUID();
      await rows("insert into auth.users (id, email, created_at, last_sign_in_at) values ($1, $2, $3, $4)",
        [subject, `s-${subject}@example.test`, ago(madeDaysAgo), signedInDaysAgo === null ? null : ago(signedInDaysAgo)]);
      return subject;
    };
    const old = await make(31, null); const recent = await make(28, null); const usedRecently = await make(900, 29);
    // Signed in once, but the account row was never made: not an unused sign-in, so 24 months (Astra R10 J01-7).
    const usedLongAgo = await make(900, 100); const usedTwoYearsAgo = await make(900, 800);
    const askedAgain = await make(100, null);
    await rows("update auth.users set confirmation_sent_at = $2 where id = $1", [askedAgain, ago(5)]);
    const withAccount = await adult(900, 800);
    const signIns = async () => (await rows<{ auth_subject: string }>("select * from kws_lapsed_signins($1::timestamptz, 500)", [AT()])).map(r => r.auth_subject);
    const found = await signIns();
    expect(found).toContain(old);
    expect(found).not.toContain(recent); expect(found).not.toContain(usedRecently); expect(found).not.toContain(withAccount.subject);
    expect(found).not.toContain(askedAgain); expect(found).not.toContain(usedLongAgo); expect(found).toContain(usedTwoYearsAgo);
    await expect(stack.sql("select kws_erase_signin($1::uuid, $2::timestamptz)", [usedLongAgo, AT()])).rejects.toThrow(/not_lapsed/);
    await expect(stack.sql("select kws_erase_signin($1::uuid, $2::timestamptz)", [recent, AT()])).rejects.toThrow(/not_lapsed/);
    // The adult finished signing in after listing: an account row now exists, so nothing is deleted.
    await rows("insert into users (email, auth_subject) values ($1, $2)", [`s-${old}@example.test`, old]);
    await expect(stack.sql("select kws_erase_signin($1::uuid, $2::timestamptz)", [old, AT()])).rejects.toThrow(/not_lapsed/);
    await rows("delete from users where auth_subject = $1", [old]);
    await stack.sql("select kws_erase_signin($1::uuid, $2::timestamptz)", [old, AT()]);
    expect(await rows("select 1 from auth.users where id = $1", [old])).toHaveLength(0);
    expect(await rows("select 1 from auth.users where id = $1", [recent])).toHaveLength(1);
    // All that are due go in one request, and nobody else does (Astra Q03 J01-8).
    const [{ gone }] = await rows<{ gone: { found: number; erased: number; held: number; faults: number } }>("select kws_erase_lapsed_signins($1::timestamptz, 500) as gone", [AT()]);
    expect(gone.erased).toBeGreaterThan(0); expect(gone).toMatchObject({ found: gone.erased, held: 0, faults: 0 });
    expect(await signIns()).toEqual([]);
    for (const kept of [recent, askedAgain, usedLongAgo, usedRecently, withAccount.subject]) expect(await rows("select 1 from auth.users where id = $1", [kept])).toHaveLength(1);
    await expect(rows("select kws_erase_lapsed_signins(now() + interval '1 day')")).rejects.toThrow(/cutoff_not_allowed/);
  });

  it("a sign-in somebody else has locked is a fault at once and goes next time, never a wait that undoes the rest (Astra Q15 J01-10)", async () => {
    const make = async () => (await rows<{ id: string }>("insert into auth.users (email, created_at) values ($1, $2) returning id", [`l-${randomUUID()}@example.test`, ago(40)]))[0].id;
    const locked = await make(), refused = await make(), free = await make();
    const run = async () => (await rows<{ gone: object }>("select kws_erase_lapsed_signins($1::timestamptz, 500) as gone", [AT()]))[0].gone;
    const other = await stack.connect();
    try {
      await other.query("begin"); await other.query("select 1 from auth.users where id = $1 for update", [locked]);
      // Any other refusal from the database is a fault too: only not_lapsed is expected.
      await rows(`create function test_refuse() returns trigger language plpgsql as $$ begin
        if old.id = '${refused}' then raise exception 'something_else'; end if; return old; end $$`);
      await rows("create trigger test_refuse before delete on auth.users for each row execute function test_refuse()");
      expect(await run()).toEqual({ found: 3, erased: 1, held: 0, faults: 2 });
      expect(await rows("select 1 from auth.users where id = $1", [free])).toHaveLength(0);
    } finally {
      await other.query("rollback"); await other.end();
      await rows("drop trigger if exists test_refuse on auth.users"); await rows("drop function if exists test_refuse()");
    }
    expect(await run()).toEqual({ found: 2, erased: 2, held: 0, faults: 0 });
  });

  it("goes on from the last sign-in tried, so ones that can't be deleted never use up every page (Astra roll-44 Q05 J01-15)", async () => {
    await rows(`insert into auth.users (email, created_at) select 'page-' || n || '@example.test', now() - interval '60 days' + n * interval '1 minute' from generate_series(1, 5) n`);
    const page = async () => (await rows<{ gone: object }>("select kws_erase_lapsed_signins($1::timestamptz, 2) as gone", [AT()]))[0].gone;
    const left = async () => (await rows<{ email: string }>("select email from auth.users where email like 'page-%' order by 1")).map(r => r.email[5]);
    const other = await stack.connect();
    try {
      await other.query("begin"); await other.query("select 1 from auth.users where email in ('page-1@example.test', 'page-2@example.test') for update");
      expect(await page()).toEqual({ found: 2, erased: 0, held: 0, faults: 2 });
      expect(await page()).toEqual({ found: 2, erased: 2, held: 0, faults: 0 });
      expect(await page()).toEqual({ found: 1, erased: 1, held: 0, faults: 0 }); expect(await left()).toEqual(["1", "2"]);
      expect(await rows("select signin_tried_due, signin_tried from kws_settings")).toEqual([{ signin_tried_due: null, signin_tried: null }]);
    } finally { await other.query("rollback"); await other.end(); }
    await page(); expect(await left()).toEqual([]);
    expect(await page()).toEqual({ found: 0, erased: 0, held: 0, faults: 0 });
  });

  it("takes accounts about to pass the two-day limit first, in turns of their own (Astra roll-44 Q05 J01-8)", async () => {
    const made: string[] = [];
    // Due this many hours ago, as an account with no membership is: 24 months after it was made.
    for (const hours of [60, 40, 30, 20]) {
      const one = await adult(900, null); made.push(one.id);
      await rows("update users set created_at = (now() - $2::interval) - interval '24 months' where id = $1", [one.id, `${hours} hours`]);
      await rows("update auth.users set created_at = (now() - $2::interval) - interval '24 months' where id = $1", [one.subject, `${hours} hours`]);
    }
    const work = async () => (await rows<{ work: { accounts: { user_id: string; due: string; urgent: boolean }[] } }>("select kws_retention_work($1::timestamptz, $2::timestamptz, null) as work", [AT(), ago(2)]))[0].work.accounts.filter(a => made.includes(a.user_id));
    const order = async () => (await work()).map(a => made.indexOf(a.user_id));
    const all = await work(); expect(all.map(a => a.urgent)).toEqual([true, true, false, false]);
    const keep = (i: number) => rows("select kws_keep_retention_place(null, null, $1, $2, $3)", [all[i].due, all[i].user_id, all[i].urgent]);
    try {
      await keep(2); expect(await order()).toEqual([0, 1, 3, 2]); // a place among the others never sends an urgent one to the back
      await keep(0); expect(await order()).toEqual([1, 0, 2, 3]);
      // Once they are all about to be late, one already tried still waits behind the one that wasn't (roll-80 Q09 J01-8).
      await keep(2); const [{ work: next }] = await rows<{ work: { accounts: { user_id: string; urgent: boolean }[] } }>("select kws_retention_work($1::timestamptz, $2::timestamptz, null) as work", [AT(), ago(0.75)]);
      const mine = next.accounts.filter(a => made.includes(a.user_id));
      expect(mine.every(a => a.urgent)).toBe(true); expect(mine.map(a => made.indexOf(a.user_id))).toEqual([3, 0, 1, 2]);
    } finally { await rows("select kws_keep_retention_place(null, null, null, null, null)"); await rows("delete from users where id = any($1)", [made]); await rows("delete from auth.users a where a.email like 'c-%' and not exists (select 1 from users u where u.auth_subject = a.id) and a.created_at < now() - interval '700 days'"); }
  });

  it("stores the address's entry on Resend's list in the same step as the deletion, with the sign-in's id only when the timer did it", async () => {
    const who = await adult(900, 800), stays = await adult(900, 5);
    const erase = (subject: string, at: string | null, entry: string) => rows("select kwe_erase_noted($1, $2, $3, '[]', $4)", [subject, digest(), at, entry]);
    const waiting = async () => (await rows<{ entry: string }>("select * from kwe_suppression_removals order by 1")).map(r => ({ ...r, noted_on: undefined }));
    await expect(erase(stays.subject, AT(), "entry-stays")).rejects.toThrow(/not_lapsed/); expect(await waiting()).toEqual([]);
    await erase(who.subject, AT(), "entry-lapsed"); await erase(stays.subject, null, "entry-own");
    expect(await waiting()).toEqual([{ entry: "entry-lapsed", subject: who.subject }, { entry: "entry-own", subject: null }]);
    const [{ work }] = await rows<{ work: { suppressed: string[] } }>("select kws_retention_work($1::timestamptz, $2::timestamptz, 0) as work", [AT(), ago(2)]);
    expect(work.suppressed.sort()).toEqual(["entry-lapsed", "entry-own"]);
    await rows(`select kwe_suppressions_removed('["entry-lapsed", "entry-own"]')`); expect(await waiting()).toEqual([]);
    for (const fn of ["kwe_erase_noted(uuid,text,timestamptz,jsonb,text)", "kwe_suppressions_removed(jsonb)"]) for (const [role, ok] of [["anon", false], ["authenticated", false], ["service_role", true]] as const)
      expect(await rows("select has_function_privilege($1, $2, 'execute') as ok", [role, fn])).toEqual([{ ok }]);
    await rows("delete from kwe_erasure_jobs where subject is not null");
  });

  it("lists the work past a thousand accounts, carrying on after the last one tried (Astra Q15 J01-8)", async () => {
    type Work = { pending: number; jobs: { receipt_hash: string; created_at: string }[]; found: number; overdue: number; signins: number;
      accounts: { user_id: string; due: string; urgent: boolean; checkouts: number }[] };
    const work = async (most: number | null) => (await rows<{ work: Work }>("select kws_retention_work($1::timestamptz, $2::timestamptz, $3) as work", [AT(), ago(2), most]))[0].work;
    const keep = (job: Work["jobs"][number] | null, account: Work["accounts"][number] | null) => rows("select kws_keep_retention_place($1, $2, $3, $4, $5)",
      [job?.created_at ?? null, job?.receipt_hash ?? null, account?.due ?? null, account?.user_id ?? null, account?.urgent ?? null]);
    const before = await work(null);
    await rows(`with made as (insert into auth.users (email, created_at) select 'many-' || n || '@example.test', now() - interval '900 days' + n * interval '1 second'
        from generate_series(1, 1010) n returning id, email, created_at)
      insert into users (email, auth_subject, created_at) select email, id, created_at from made`);
    try {
      const all = await work(null);
      expect(all.found).toBe(before.found + 1010); expect(all.overdue).toBe(before.overdue + 1010);
      expect(all.signins).toBe(before.signins);
      // The same accounts, in the same order, as the listing the erasure's own check follows.
      expect(all.accounts.slice(0, 500).map(a => a.user_id)).toEqual(await listed());
      const ids = all.accounts.map(a => a.user_id);
      expect((await work(5)).accounts.map(a => a.user_id)).toEqual(ids.slice(0, 5));
      await keep(null, all.accounts[1001]);
      expect((await work(5)).accounts.map(a => a.user_id)).toEqual(ids.slice(1002, 1007));
      // The end of the list, then its start again. The place outlives the account it names.
      await keep(null, all.accounts.at(-3)!);
      await rows("delete from users where id = $1", [ids.at(-3)]);
      expect((await work(5)).accounts.map(a => a.user_id)).toEqual([...ids.slice(-2), ...ids.slice(0, 3)]);

      // Deletions left to finish keep a place of their own. Every run writes both, and none left clears its place, so an
      // id never outlives its work (Astra roll-44 Q05 J01-14).
      for (let i = 0; i < 4; i += 1) await rows("insert into kwe_erasure_jobs(receipt_hash, subject) values ($1, $2)", [digest(), randomUUID()]);
      const jobs = await work(null);
      expect(jobs.pending).toBe(before.pending + 4);
      const hashes = jobs.jobs.map(j => j.receipt_hash);
      await keep(jobs.jobs.at(-2)!, all.accounts.at(-3)!);
      const next = await work(3);
      expect(next.jobs.map(j => j.receipt_hash)).toEqual([hashes.at(-1), hashes[0], hashes[1]]);
      expect(next.accounts[0].user_id).toBe(ids.at(-2));
      await keep(null, null);
      expect(await rows("select job_tried_at, job_tried, account_tried_due, account_tried, account_tried_urgent from kws_settings"))
        .toEqual([{ job_tried_at: null, job_tried: null, account_tried_due: null, account_tried: null, account_tried_urgent: null }]);
      expect((await work(1)).accounts[0].user_id).toBe(ids[0]);

      const one = all.accounts.find(a => a.user_id === ids.at(-1))!;
      expect(one.checkouts).toBe(0);
      await rows(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence, period_start, period_end, session_id)
        select id, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $2 from users where id = $1`, [one.user_id, id("cs_test")]);
      expect((await work(null)).accounts.find(a => a.user_id === one.user_id)?.checkouts).toBe(1);
      await expect(rows("select kws_retention_work(now() + interval '1 day', now())")).rejects.toThrow(/cutoff_not_allowed/);
      for (const fn of ["kws_retention_work(timestamptz,timestamptz,integer)", "kws_keep_retention_place(timestamptz,text,timestamptz,uuid,boolean)"]) {
        for (const [role, ok] of [["anon", false], ["authenticated", false], ["service_role", true]] as const) {
          expect(await rows("select has_function_privilege($1, $2, 'execute') as ok", [role, fn])).toEqual([{ ok }]);
        }
      }
    } finally {
      await rows("delete from billing_intents where user_id in (select id from users where email like 'many-%')");
      await rows("delete from users where email like 'many-%'"); await rows("delete from auth.users where email like 'many-%'");
      await rows("delete from kwe_erasure_jobs where subject is not null");
    }
  });

  it("remembers when a deletion run last finished", async () => {
    await rows("select kws_set_access_days(null)");
    await rows("select kws_note_retention_run()");
    const [{ ran }] = await rows<{ ran: Date }>("select kws_last_retention_run() as ran");
    expect(Math.abs(Date.now() - new Date(ran).getTime())).toBeLessThan(60_000);
  });

  it("one locked household keeps its own free-year record and is a fault, and the rest are still cleared (Astra roll-44 Q05 J01-13)", async () => {
    const old = async () => {
      const who = await adult(1300, 5);
      const [g] = await rows<{ id: string }>("insert into kw_founding_grants(recipient_id, redeemed_at, ends_at) values ($1, $2, $3) returning id", [who.id, ago(1200), ago(800)]);
      return { ...who, grant: g.id };
    };
    const locked = await old(), free = await old(); const other = await stack.connect();
    const clear = async () => (await rows<{ done: object }>("select kws_clear_short_records($1::timestamptz) as done", [AT()]))[0].done;
    const kept = async () => (await rows<{ id: string }>("select id from kw_founding_grants where id = any($1)", [[locked.grant, free.grant]])).map(r => r.id);
    try {
      await other.query("begin"); await other.query("select pg_advisory_xact_lock(kws_cover_lock_key($1))", [locked.id]);
      expect(await clear()).toMatchObject({ grants: 1, faults: 1 }); expect(await kept()).toEqual([locked.grant]);
    } finally { await other.query("rollback"); await other.end(); }
    expect(await clear()).toMatchObject({ grants: 1, faults: 0 }); expect(await kept()).toEqual([]);
  });

  it("twenty records that can't be cleared don't stop the one after them for ever (Astra roll-80 Q09 J01-20)", async () => {
    // Ids that sort before everyone else's, then one that sorts after them.
    const ids = Array.from({ length: 21 }, (_, i) => `00000000-0000-4000-8000-0000000000${String(i + 10)}`);
    const other = await stack.connect(); const clear = async () => (await rows<{ done: Record<string, number> }>("select kws_clear_short_records($1::timestamptz) as done", [AT()]))[0].done;
    const place = async () => (await rows<{ grant_tried: string | null }>("select grant_tried from kws_settings"))[0].grant_tried;
    try {
      for (const id of ids) {
        await rows("insert into users (id, email) values ($1, $2)", [id, `stuck-${id}@example.test`]);
        await rows("insert into kw_founding_grants(recipient_id, redeemed_at, ends_at) values ($1, $2, $3)", [id, ago(1200), ago(800)]);
      }
      await other.query("begin"); for (const id of ids.slice(0, 20)) await other.query("select pg_advisory_xact_lock(kws_cover_lock_key($1))", [id]);
      expect(await clear()).toMatchObject({ grants: 0, faults: 20 }); expect(await place()).toBe(ids[19]);
      expect(await clear()).toMatchObject({ grants: 1 });
      await other.query("rollback");
      // Nothing left to pass over, so no id is kept.
      await clear(); expect(await place()).toBeNull(); expect(await rows("select 1 from kw_founding_grants where recipient_id = any($1)", [ids])).toEqual([]);
    } finally { await other.query("rollback"); await other.end(); await rows("delete from kw_founding_grants where recipient_id = any($1)", [ids]); await rows("delete from users where id = any($1)", [ids]); }
  }, 30_000);

  it("clears finished receipts, unused codes and old free-year records on time, and nothing else", async () => {
    const hash = () => randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
    const [unfinished, fresh, finished] = [hash(), hash(), hash()];
    for (const one of [unfinished, fresh, finished]) await rows("insert into kwe_erasure_jobs(receipt_hash, subject) values ($1, $2)", [one, randomUUID()]);
    await rows("update kwe_erasure_jobs set subject = null, finished_at = $2 where receipt_hash = $1", [finished, ago(2)]);
    await rows("update kwe_erasure_jobs set subject = null where receipt_hash = $1", [fresh]);
    const grant = async (columns: string, values: unknown[]) => (await rows<{ id: string }>(
      `insert into kw_founding_grants(${columns}) values (${values.map((_, i) => `$${i + 1}`).join(", ")}) returning id`, values))[0].id;
    const unused = await grant("code_hash, expires_at", [hash(), ago(31)]);
    const waiting = await grant("code_hash, expires_at", [hash(), ago(29)]);
    const unlinked = await grant("redeemed_at, ends_at", [ago(1200), ago(800)]);
    const recentlyEnded = await grant("redeemed_at, ends_at", [ago(400), ago(35)]);
    // Astra R10 J01-6: an account still in use never keeps its invitation past 24 months.
    const linked = await grant("recipient_id, redeemed_at, ends_at", [(await adult(1300, 5)).id, ago(1200), ago(800)]);
    // Two days early, so a late run keeps the promise. The account and the household it covered lose no time by it.
    const recipient = await adult(1300, 1100), partner = await adult(1300, 1100);
    await household(recipient.id, partner.id);
    const [{ ends }] = await rows<{ ends: Date }>("select now() - interval '24 months' + interval '1 day' as ends");
    const nearly = await grant("recipient_id, redeemed_at, ends_at", [recipient.id, ago(1100), ends]);
    const due = [await dueOf(recipient.id), await dueOf(partner.id)];
    expect(due.every(day => later(day, 0))).toBe(true);
    const [{ done }] = await rows<{ done: Record<string, number> }>("select kws_clear_short_records($1::timestamptz) as done", [AT()]);
    expect(done).toEqual({ receipts: 1, codes: 1, grants: 3, faults: 0 });
    expect([await dueOf(recipient.id), await dueOf(partner.id)]).toEqual(due);
    expect(await listed()).not.toContain(recipient.id);
    const receipts = (await rows<{ receipt_hash: string }>("select receipt_hash from kwe_erasure_jobs")).map(r => r.receipt_hash);
    expect(receipts).toContain(unfinished); expect(receipts).toContain(fresh); expect(receipts).not.toContain(finished);
    const grants = (await rows<{ id: string }>("select id from kw_founding_grants")).map(r => r.id);
    for (const kept of [waiting, recentlyEnded]) expect(grants).toContain(kept);
    for (const gone of [unused, unlinked, linked, nearly]) expect(grants).not.toContain(gone);
    await expect(rows("select kws_clear_short_records(now() + interval '1 day')")).rejects.toThrow(/cutoff_not_allowed/);
    for (const role of ["anon", "authenticated"]) {
      const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_clear_short_records(timestamptz)', 'execute') as ok", [role]);
      expect(r.ok).toBe(false);
    }
  });
});
