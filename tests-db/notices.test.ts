/**
 * Team 12 database tests (`npm run test:db`): supabase/migrations/kwn_notices.sql on real PostgreSQL,
 * and the notices job end to end through the local stand-in. Made-up people only; nothing is emailed.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS } from "../scripts/local-stack/config.mjs";
import { runNotices } from "../lib/notices/job";
import { gbpPence, offer } from "../lib/pricing";
import type { EmailMessage, EmailSender } from "../lib/notices/provider";

let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "notices"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3997", reset: false });
});
afterAll(async () => { await stack?.stop(); });

let n = 0;
const run = randomUUID().slice(0, 8);
const pid = (prefix: string) => `${prefix}_made${run}x${++n}up`;
async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const DAY = 86_400_000;
/** A fixed "now" far from today, so other test files' rows never fall in these windows. */
const NOW = new Date("2031-03-10T09:00:00Z");
const at = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();

async function adult() {
  const subject = randomUUID();
  const [user] = await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`n-${subject}@example.test`, subject]);
  return user.id;
}
async function subscription(user: string, opts: { plan?: string; status?: string; renewsInDays: number; cancel?: boolean; startsInDays?: number }) {
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence,
    period_start, period_end, session_id) select $1, auth_subject, 'system', 'price_madeup', 7900, now(), now() + interval '1 year', $2
    from users where id = $1 returning id`, [user, pid("cs_test")]);
  const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, cancel_at_period_end, status_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $6) returning id`,
    [user, intent.id, pid("sub"), opts.plan ?? "founding", opts.status ?? "trialing", at(opts.startsInDays ?? -400), at(opts.renewsInDays), opts.cancel ?? false]);
  return sub.id;
}
const dueRenewals = (now = NOW.toISOString()) =>
  rows<{ user_id: string; kind: string; key: string; anchor_at: Date }>("select * from kwn_due_renewals($1, 30, 7, 4)", [now]);
const mine = <T extends { user_id: string }>(list: T[], user: string) => list.filter((r) => r.user_id === user);
/** Records a send as accepted by the provider and then delivered (the provider's event), as the job and webhook do. */
async function sendAndDeliver(send: string | null, at: string, deliveredAt = at) {
  const provider = pid("em");
  await rows("select kwn_finish($1, 'sent', $3, $2)", [send, at, provider]);
  await rows("select kwn_delivery_event($1, 'delivered', $2)", [provider, deliveredAt]);
  return provider;
}
const claim = async (user: string, kind: string, key: string, when = NOW.toISOString()) =>
  (await rows<{ id: string }>("select * from kwn_claim($1, $2, $3, $4, 15, 23)", [user, kind, key, when]))[0]?.id ?? null;

describe("kwn_notices", () => {
  it("yearly renewals: early reminder from 30 days, second from 7 days, none further out, cancelled, ended or past due", async () => {
    const early = await adult(); await subscription(early, { renewsInDays: 28 });
    const late = await adult(); await subscription(late, { renewsInDays: 5, status: "active", plan: "standard-year" });
    const far = await adult(); await subscription(far, { renewsInDays: 40 });
    const cancelled = await adult(); await subscription(cancelled, { renewsInDays: 5, cancel: true });
    const ended = await adult(); await subscription(ended, { renewsInDays: 5, status: "canceled" });
    const pastDue = await adult(); await subscription(pastDue, { renewsInDays: 5, status: "past_due" });
    const due = await dueRenewals();
    expect(mine(due, early).map((r) => r.kind)).toEqual(["renewal_early"]);
    expect(mine(due, late).map((r) => r.kind)).toEqual(["renewal_late"]);
    for (const u of [far, cancelled, ended, pastDue]) expect(mine(due, u)).toHaveLength(0);
  });

  it("claims a send once; a sent notice is no longer due; a failed or stale claim can be retried", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 30 });
    const [d] = mine(await dueRenewals(), u);
    const first = await claim(u, d.kind, d.key);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(await claim(u, d.kind, d.key)).toBeNull();
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, NOW.toISOString()]);
    // Not straight away: the first retry waits 5 minutes.
    expect(await claim(u, d.kind, d.key, new Date(NOW.getTime() + 60_000).toISOString())).toBeNull();
    const retry = await claim(u, d.kind, d.key, at(0.01));
    expect(retry).toBe(first);
    // Still claimed after the lease: a crashed run's claim may be taken again.
    expect(await claim(u, d.kind, d.key, at(0.03))).toBe(first);
    const accepted = pid("em");
    await rows("select kwn_finish($1, 'sent', $3, $2)", [first, NOW.toISOString(), accepted]);
    expect(mine(await dueRenewals(), u)).toHaveLength(0);
    expect(await claim(u, d.kind, d.key, at(0.5))).toBeNull();
    // Delivered: never again.
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [accepted, at(0.001)]);
    expect(mine(await dueRenewals(at(1.01)), u)).toHaveLength(0);
    expect(await claim(u, d.kind, d.key, at(1.01))).toBeNull();
    await expect(rows("select kwn_finish($1, 'sent', $3, $2)", [first, NOW.toISOString(), pid("em")])).rejects.toThrow(/not_claimed/);
  });

  it("keeps an undelivered reminder visible to support through retries and the switch to the late window", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 30 });
    const [d] = mine(await dueRenewals(), u);
    const support = async (when: string) => (await rows<{ count: number }>(
      "select coalesce(sum(unresolved), 0)::int as count from kwn_renewal_support($1, 15) where kind = 'renewal_early'", [when]))[0].count;
    const baseline = await support(at(0));
    const id = await claim(u, d.kind, d.key);
    const first = pid("em");
    await rows("select kwn_finish($1, 'sent', $2, $3)", [id, first, at(0)]);
    expect(await support(at(0.99))).toBe(baseline);
    expect(await support(at(1))).toBe(baseline + 1);
    expect(mine(await dueRenewals(at(1)), u)).toHaveLength(1);
    expect(await claim(u, d.kind, d.key, at(1))).toBe(id);
    const retry = pid("em");
    await rows("select kwn_finish($1, 'sent', $2, $3)", [id, retry, at(1)]);
    expect(await support(at(1))).toBe(baseline + 1);
    await rows("select kwn_delivery_event($1, 'bounced', $2)", [retry, at(1.01)]);
    expect(mine(await dueRenewals(at(1.02)), u)).toHaveLength(1);
    expect(await claim(u, d.kind, d.key, at(2))).toBe(id);
    const last = pid("em");
    await rows("select kwn_finish($1, 'sent', $2, $3)", [id, last, at(2)]);
    expect(mine(await dueRenewals(at(23)), u).map(r => r.kind)).toEqual(["renewal_late"]);
    expect(await support(at(23))).toBe(baseline + 1);
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [last, at(23.01)]);
    expect(await support(at(23.01))).toBe(baseline);
  });

  it("an unknown outcome or a crashed run is retried only within 23 hours of the first attempt, and taints later retries", async () => {
    const u = await adult(); const key = `test:${pid("k")}`;
    const first = await claim(u, "checkin", key);
    await rows("select kwn_finish($1, 'unknown', null, $2)", [first, NOW.toISOString()]);
    expect(await claim(u, "checkin", key, at(0.5))).toBe(first);
    // The provider then refused: still inside the window, because an earlier attempt may have gone.
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, at(0.5)]);
    expect(await claim(u, "checkin", key, at(1.5))).toBeNull();
    expect((await rows<{ state: string; ambiguous: boolean }>("select state, ambiguous from notice_sends where id = $1", [first]))[0])
      .toEqual({ state: "failed", ambiguous: true });
    // A crashed run's claim: retried after the lease, but not after the window.
    const crashed = await claim(u, "radar", key);
    expect(await claim(u, "radar", key, at(1))).toBeNull();
    expect(crashed).not.toBeNull();
    // A plain refusal with no unknown attempt before it may be retried any time.
    const refused = await claim(u, "renewal_late", key);
    await rows("select kwn_finish($1, 'failed', null, $2)", [refused, NOW.toISOString()]);
    expect(await claim(u, "renewal_late", key, at(3))).toBe(refused);
    await expect(rows("select kwn_finish($1, 'maybe', null, $2)", [refused, NOW.toISOString()])).rejects.toThrow(/outcome/);
  });

  it("waits longer between each retry, so a burst of runs during an outage can't use up the tries", async () => {
    const u = await adult(); const key = `test:${pid("k")}`;
    const mins = (m: number) => new Date(NOW.getTime() + m * 60_000).toISOString();
    const first = await claim(u, "renewal_late", key, mins(0));
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, mins(0)]);
    for (const m of [1, 2, 3, 4]) expect(await claim(u, "renewal_late", key, mins(m))).toBeNull();
    expect(await claim(u, "renewal_late", key, mins(5))).toBe(first);
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, mins(5)]);
    expect(await claim(u, "renewal_late", key, mins(14))).toBeNull();
    expect(await claim(u, "renewal_late", key, mins(15))).toBe(first);
    expect((await rows<{ attempts: number }>("select attempts from notice_sends where id = $1", [first]))[0].attempts).toBe(3);
  });
  it("a purchase confirmation keeps trying past the 23-hour window and never runs out of tries: a second copy does no harm, a missing one does", async () => {
    const u = await adult(); const key = `in_${pid("x")}`;
    const first = await claim(u, "purchase_confirmation", key);
    await rows("select kwn_finish($1, 'unknown', null, $2)", [first, NOW.toISOString()]);
    expect(await claim(u, "purchase_confirmation", key, at(1.5))).toBe(first);
    for (let i = 2; i < 40; i++) {
      await rows("select kwn_finish($1, 'failed', null, $2)", [first, at(i)]);
      expect(await claim(u, "purchase_confirmation", key, at(i + 1))).toBe(first);
    }
    // Pauses top out at 6 hours.
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, at(40)]);
    expect(await claim(u, "purchase_confirmation", key, at(41))).toBe(first);
    await rows("select kwn_finish($1, 'failed', null, $2)", [first, at(41)]);
    expect(await claim(u, "purchase_confirmation", key, at(41.2))).toBeNull();
    expect(await claim(u, "purchase_confirmation", key, at(41.26))).toBe(first);
  });
  it("a retry keeps the email's words while an earlier try may have gone, and starts afresh when nothing went", async () => {
    const u = await adult(); const key = `${randomUUID()}:20310309T090000`;
    const basis = async (when: string, k = key, kind = "renewal_late") =>
      (await rows<{ basis_at: Date | null }>("select * from kwn_claim($1, $2, $3, $4, 15, 23)",
        [u, kind, k, when]))[0]?.basis_at?.toISOString() ?? null;
    const id = async (k = key) => (await rows<{ id: string }>("select id from notice_sends where key = $1", [k]))[0].id;
    expect(await basis(NOW.toISOString())).toBe(NOW.toISOString());
    await rows("select kwn_finish($1, 'unknown', null, $2)", [await id(), NOW.toISOString()]);
    expect(await basis(at(0.5))).toBe(NOW.toISOString());
    await rows("select kwn_finish($1, 'unknown', null, $2)", [await id(), at(0.5)]);
    // Past the provider's window: a renewal reminder is still retried (the law requires it), with new words and a new key.
    expect(await basis(at(1.5))).toBe(new Date(at(1.5)).toISOString());
    // That new key's own window: an unknown outcome at 1.5 days keeps the 1.5-day basis for the next 23 hours.
    await rows("select kwn_finish($1, 'unknown', null, $2)", [await id(), at(1.5)]);
    expect(await basis(at(1.75))).toBe(new Date(at(1.5)).toISOString());
    await rows("select kwn_finish($1, 'unknown', null, $2)", [await id(), at(1.75)]);
    expect(await basis(at(2.6))).toBe(new Date(at(2.6)).toISOString());
    // A definite refusal of a send that never went at all starts afresh too.
    const key2 = `${randomUUID()}:20310309T090000`;
    expect(await basis(NOW.toISOString(), key2)).toBe(NOW.toISOString());
    await rows("select kwn_finish($1, 'failed', null, $2)", [await id(key2), NOW.toISOString()]);
    expect(await basis(at(0.5), key2)).toBe(new Date(at(0.5)).toISOString());
    // A purchase confirmation always works its words out afresh: its deadline runs from when it actually arrives.
    // So does a renewal notice.
    for (const [kind, k] of [["purchase_confirmation", `in_${pid("b")}`], ["cooling_off", `${randomUUID()}:20310309T090000`]]) {
      expect(await basis(NOW.toISOString(), k, kind)).toBe(NOW.toISOString());
      await rows("select kwn_finish($1, 'unknown', null, $2)", [await id(k), NOW.toISOString()]);
      expect(await basis(at(0.5), k, kind)).toBe(new Date(at(0.5)).toISOString());
    }
  });
  it("an opt-in email stops retrying after 5 attempts; a renewal reminder never stops", async () => {
    const u = await adult(); const key = `${u}:${pid("k")}`; const rkey = `${randomUUID()}:20310320T090000`;
    for (let i = 0; i < 5; i++) {
      for (const [kind, k] of [["checkin", key], ["renewal_late", rkey]]) {
        const c = await claim(u, kind, k, at(i * 0.5));
        expect(c).not.toBeNull();
        await rows("select kwn_finish($1, 'failed', null, $2)", [c, at(i * 0.5)]);
      }
    }
    expect(await claim(u, "checkin", key, at(10))).toBeNull();
    expect(await claim(u, "renewal_late", rkey, at(10))).not.toBeNull();
  });

  it("only offers the two five-day UK windows, never the morning of renewal", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 30 });
    for (const days of [31, 30, 29, 26, 25, 15, 8, 7, 6, 3, 2, 1, 0, -1]) {
      const when = at(30 - days - 1 / 24);
      const expected = days <= 30 && days >= 26 ? ["renewal_early"] : days <= 7 && days >= 3 ? ["renewal_late"] : [];
      expect(mine(await dueRenewals(when), u).map(r => r.kind), String(days)).toEqual(expected);
    }
  });

  const review = (when: string, record = true) =>
    rows<{ kind: string; missed: number; at_risk: number }>(
      "select kind, missed::int, at_risk::int from kwn_renewal_support($1, 15, $2, 30, 7, 4)", [when, record]);
  const misses = (sub: string) => rows<{ kind: string; last_safe_day: string }>(
    "select kind, last_safe_day::text from notice_missed_reminders where key like $1 order by kind", [sub + ":%"]);

  it("flags an unclaimed reminder before close, persists the miss once and keeps it after the second succeeds", async () => {
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 30 });
    expect((await review(at(3))).find(r => r.kind === "renewal_early")!.at_risk).toBeGreaterThan(0);
    expect((await review(at(4))).find(r => r.kind === "renewal_early")!.at_risk).toBeGreaterThan(0);
    expect((await review(at(5), false)).find(r => r.kind === "renewal_early")!.missed).toBeGreaterThan(0);
    expect(await misses(sub)).toEqual([]);
    await review(at(5));
    const [late] = mine(await dueRenewals(at(23)), u);
    await sendAndDeliver(await claim(u, late.kind, late.key, at(23)), at(23));
    await review(at(31));
    await rows("update billing_subscriptions set cancel_at_period_end=true where id=$1", [sub]);
    const before = (await review(at(32))).find(r => r.kind === "renewal_early")!.missed;
    await rows("update notice_missed_reminders set assessed_at=$2 where key=$1", [late.key, at(32)]);
    const after = (await review(at(32))).find(r => r.kind === "renewal_early")?.missed ?? 0;
    expect(after).toBe(before - 1);
    expect(await misses(sub)).toEqual([{ kind: "renewal_early", last_safe_day: "2031-03-14" }]);
  });

  it("keeps a window missed before cancellation, without inventing a later obligation", async () => {
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 30 });
    await rows("update billing_subscriptions set cancel_at_period_end=true, status_at=$2 where id=$1", [sub, at(6)]);
    await review(at(29));
    expect((await misses(sub)).map(r => r.kind)).toEqual(["renewal_early"]);
    expect(mine(await dueRenewals(at(23)), u)).toEqual([]);
  });

  it("recovers both misses after downtime and rollover, including an accepted but late delivery", async () => {
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 7 });
    await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      values ($1,$2,$3,7900,'GBP',false,$4,$5)`, [pid("in"), sub, pid("pi"), at(-358), at(7)]);
    const [late] = mine(await dueRenewals(), u);
    await sendAndDeliver(await claim(u, late.kind, late.key), at(0), at(7));
    await rows("update billing_subscriptions set current_period_end=$2, status='past_due' where id=$1", [sub, at(372)]);
    await review(at(8));
    expect((await misses(sub)).map(r => r.kind)).toEqual(["renewal_early", "renewal_late"]);
  });

  async function monthly(start: string, firstEnd: string) {
    const u = await adult();
    const sub = await subscription(u, { plan: "standard-month", status: "active", renewsInDays: 3 });
    await rows("update billing_subscriptions set access_starts=$2, current_period_end=$3 where id=$1", [sub, start, firstEnd]);
    await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      values ($1,$2,$3,$4,'GBP',false,$5,$6)`, [pid("in"), sub, pid("pi"), offer.standardMonthPence, start, firstEnd]);
    const due = async (renewal: string, cancel = false) => {
      await rows("update billing_subscriptions set current_period_end=$2, cancel_at_period_end=$3 where id=$1", [sub, renewal, cancel]);
      return mine(await dueRenewals(new Date(Date.parse(renewal) - 7 * DAY).toISOString()), u);
    };
    return { u, sub, due };
  }

  it("1 June start selects December and June despite an extra email, failed delivery, cancellation and resumption", async () => {
    const { u, sub, due } = await monthly("2027-06-01T10:00Z", "2027-07-01T10:00Z");
    for (const month of ["07", "08", "09", "10", "11"]) expect(await due(`2027-${month}-01T10:00Z`)).toEqual([]);
    const extra = "2027-10-25T10:00Z";
    await sendAndDeliver(await claim(u, "renewal_monthly", sub + ":20271101T100000", extra), extra);
    const dec = "2027-12-01T10:00Z";
    expect(await due(dec, true)).toEqual([]);
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const ack = await db.rpc("kwn_record_ack", { adult: u, sub, action: "cancel", ends_at: dec, past_due: false,
      invoice: null, cancelled_at: Date.parse("2027-11-24T09:00Z") / 1000 });
    expect(ack.error).toBeNull();
    expect(ack.data).toEqual([{ key: expect.stringContaining("cancel:" + sub) }]);
    const [d] = await due(dec);
    expect(d.kind).toBe("renewal_monthly");
    const when = "2027-11-24T10:00Z";
    await rows("select kwn_finish($1,'failed',null,$2)", [await claim(u, d.kind, d.key, when), when]);
    expect(mine(await dueRenewals("2027-11-25T10:00Z"), u)).toEqual([d]);
    await review("2027-11-29T10:00Z");
    expect((await misses(sub)).map(r => r.kind)).toEqual(["renewal_monthly"]);
    expect(await due("2028-01-01T10:00Z")).toEqual([]);
    expect(await due("2028-05-01T10:00Z")).toEqual([]);
    const jun = "2028-06-01T10:00Z";
    const [next] = await due(jun);
    expect(next.kind).toBe("renewal_monthly");
    await sendAndDeliver(await claim(u, next.kind, next.key, "2028-05-25T10:00Z"), "2028-05-25T10:00Z");
    expect(await due(jun)).toEqual([]);
    expect(await due("2028-07-01T10:00Z")).toEqual([]);
    expect((await due("2028-12-01T10:00Z")).map(r => r.kind)).toEqual(["renewal_monthly"]);
  });

  it("starts the next period on 1 March after a clamped February, so August still ends on the 31st", async () => {
    const { due } = await monthly("2027-08-31T09:00Z", "2027-09-30T09:00Z");
    expect((await due("2028-02-29T09:00Z")).map(r => r.kind)).toEqual(["renewal_monthly"]);
    expect(await due("2028-07-31T09:00Z")).toEqual([]);
    expect((await due("2028-08-31T09:00Z")).map(r => r.kind)).toEqual(["renewal_monthly"]);
  });

  it("selects the last UK liability in the period when the UTC anchor crosses midnight in summer", async () => {
    const { due } = await monthly("2027-01-10T23:30Z", "2027-02-10T23:30Z");
    // Period ends 10 July. The July payment falls on 11 July in the UK.
    expect((await due("2027-06-10T23:30Z")).map(r => r.kind)).toEqual(["renewal_monthly"]);
    expect(await due("2027-07-10T23:30Z")).toEqual([]);
    expect((await due("2027-12-10T23:30Z")).map(r => r.kind)).toEqual(["renewal_monthly"]);
  });

  it.each([28, 29, 30, 31])("keeps a %i January anchor across short and leap Februaries", async day => {
    for (const year of [2027, 2028]) {
      const start = `${year}-01-${day}T10:00Z`;
      const feb = `${year}-02-${year === 2028 && day > 28 ? 29 : 28}T10:00Z`;
      const { due } = await monthly(start, feb);
      expect(await due(feb)).toEqual([]);
      expect(await due(`${year}-06-${Math.min(30, day)}T10:00Z`)).toEqual([]);
      const [july] = await due(`${year}-07-${day}T10:00Z`);
      expect(july.kind).toBe("renewal_monthly");
      expect(july.anchor_at).toEqual(new Date(start));
      expect((await due(`${year + 1}-01-${day}T10:00Z`)).map(r => r.kind)).toEqual(["renewal_monthly"]);
    }
  });

  it("renewal notice: due from the renewal date whether or not the payment has gone through, until it is sent", async () => {
    type Row = { user_id: string; key: string; renewed_at: Date; invoice_id: string | null; amount_pence: number | null;
      paid_at: Date | null; cancel_info_at: Date | null };
    const due = async (who: string, when = NOW.toISOString()) =>
      mine(await rows<Row>("select * from kwn_due_cooling_off($1, 400)", [when]), who);
    const pay = (sub: string, renewal: boolean, paidAt: string, periodEnd: string, refunded = false) => rows<{ invoice_id: string }>(
      `insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end,
      refunded, refunded_at) values ($1, $2, $3, $4, 'GBP', $5, $6, $7, $8, $9) returning invoice_id`,
      [pid("in"), sub, pid("pi"), renewal ? 9900 : 7900, renewal, paidAt, periodEnd, refunded, refunded ? paidAt : null]);
    const keyFor = (sub: string, renewedAt: string) => `${sub}:${renewedAt.slice(0, 19).replace(/[-:]/g, "")}`;

    // The card charge has not gone through yet: the member is still liable from the renewal date, so the notice is due.
    const unpaid = await adult(); const subU = await subscription(unpaid, { status: "past_due", renewsInDays: 364 });
    await pay(subU, false, at(-366), at(-1));
    const [u1] = await due(unpaid);
    expect(u1.key).toBe(keyFor(subU, at(-1)));
    expect(u1.paid_at).toBeNull();
    expect(u1.invoice_id).toBeNull();
    // Sent, then the payment lands: the payment takes the notice's send time as when the cancellation details arrived.
    await sendAndDeliver(await claim(unpaid, "cooling_off", u1.key), NOW.toISOString());
    expect(await due(unpaid)).toHaveLength(0);
    const [late] = await pay(subU, true, at(0.5), at(364));
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1",
      [late.invoice_id]))[0].cancel_info_at.toISOString()).toBe(NOW.toISOString());

    // Paid on the day: the notice carries the payment, and sending it notes cancel_info_at on that payment.
    const paid = await adult(); const subP = await subscription(paid, { status: "active", renewsInDays: 363 });
    await pay(subP, false, at(-367), at(-2));
    const [renewal] = await pay(subP, true, at(-2), at(363));
    const [p1] = await due(paid);
    expect([p1.key, p1.invoice_id, p1.amount_pence]).toEqual([keyFor(subP, at(-2)), renewal.invoice_id, 9900]);
    await sendAndDeliver(await claim(paid, "cooling_off", p1.key), NOW.toISOString());
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1",
      [renewal.invoice_id]))[0].cancel_info_at.toISOString()).toBe(NOW.toISOString());
    expect(await due(paid)).toHaveLength(0);

    // Renewed, paid and refunded (cancelled in its 14 days) before the notice went: no notice, even before
    // the subscription's end reaches us.
    const refunded = await adult(); const subR = await subscription(refunded, { status: "active", renewsInDays: 363 });
    await pay(subR, false, at(-367), at(-2));
    await pay(subR, true, at(-2), at(363), true);
    expect(await due(refunded)).toHaveLength(0);

    // A refunded earlier period still marks the renewal of a membership that carried on.
    const carried = await adult(); const subC = await subscription(carried, { status: "active", renewsInDays: 363 });
    await pay(subC, false, at(-367), at(-2), true);
    expect((await due(carried)).map((r) => r.key)).toEqual([keyFor(subC, at(-2))]);

    // Missed for weeks (failures, an outage): still due, so a corrective notice goes.
    const missed = await adult(); const subM = await subscription(missed, { status: "active", renewsInDays: 335 });
    await pay(subM, false, at(-395), at(-30));
    await pay(subM, true, at(-30), at(335));
    expect((await due(missed)).map((r) => r.key)).toEqual([keyFor(subM, at(-30))]);

    // Not renewed: the subscription ended before the date, or has not moved past it.
    const ended = await adult(); const subE = await subscription(ended, { status: "canceled", renewsInDays: 364 });
    await rows("update billing_subscriptions set ended_at = $2 where id = $1", [subE, at(-5)]);
    await pay(subE, false, at(-366), at(-1));
    expect(await due(ended)).toHaveLength(0);
    const notYet = await adult(); const subN = await subscription(notYet, { status: "active", renewsInDays: -1 });
    await pay(subN, false, at(-366), at(-1));
    expect(await due(notYet)).toHaveLength(0);
    // A first payment alone, with its period still running, is never a renewal.
    const fresh = await adult(); const subF = await subscription(fresh, { status: "active", renewsInDays: 300 });
    await pay(subF, false, at(-65), at(300));
    expect(await due(fresh)).toHaveLength(0);
  });

  it("a bounced required notice is sent again; an accepted one with no delivery in 24 hours is too", async () => {
    const u = await adult(); const sub = await subscription(u, { status: "active", renewsInDays: 360 });
    const [p] = await rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence,
      currency, renewal, paid_at, period_end) values ($1, $2, $3, 7900, 'GBP', false, $4, $5) returning invoice_id`,
      [pid("in"), sub, pid("pi"), at(-0.5), at(360)]);
    const due = async (when = NOW.toISOString()) =>
      mine(await rows<{ user_id: string; key: string }>("select * from kwn_due_confirmations($1)", [when]), u);
    const first = pid("em");
    await rows("select kwn_finish($1, 'sent', $3, $2)", [await claim(u, "purchase_confirmation", p.invoice_id), NOW.toISOString(), first]);
    expect(await due()).toHaveLength(0);
    // Bounced: due again, and claimable after the usual pause.
    expect((await rows<{ ok: boolean }>("select kwn_delivery_event($1, 'bounced', $2) as ok", [first, at(0.001)]))[0].ok).toBe(true);
    expect(await due(at(0.002))).toHaveLength(1);
    const second = pid("em");
    await rows("select kwn_finish($1, 'sent', $3, $2)", [await claim(u, "purchase_confirmation", p.invoice_id, at(0.01)), at(0.01), second]);
    // Accepted, then nothing for 24 hours: due again and claimable.
    expect(await due(at(0.5))).toHaveLength(0);
    expect(await due(at(1.02))).toHaveLength(1);
    const third = await claim(u, "purchase_confirmation", p.invoice_id, at(1.02));
    expect(third).not.toBeNull();
    // A late delivery of an earlier try still counts, and a bounce of an earlier try no longer matters.
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [second, at(1.03)]);
    await rows("select kwn_delivery_event($1, 'bounced', $2)", [first, at(1.04)]);
    const [row] = await rows<{ delivered_at: Date | null }>("select delivered_at from notice_sends where id = $1", [third]);
    expect(row.delivered_at?.toISOString()).toBe(new Date(at(1.03)).toISOString());
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1", [p.invoice_id]))[0]
      .cancel_info_at.toISOString()).toBe(new Date(at(1.03)).toISOString());
    // An id we never sent is ignored.
    expect((await rows<{ ok: boolean }>("select kwn_delivery_event($1, 'delivered', $2) as ok", [pid("em"), at(1.05)]))[0].ok).toBe(false);
    // A delivery event that beats our own record of the send waits for it, and then counts.
    const v = await adult(); const subV = await subscription(v, { status: "active", renewsInDays: 360 });
    const [q] = await rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence,
      currency, renewal, paid_at, period_end) values ($1, $2, $3, 7900, 'GBP', false, $4, $5) returning invoice_id`,
      [pid("in"), subV, pid("pi"), at(-0.5), at(360)]);
    const fast = pid("em"); const c = await claim(v, "purchase_confirmation", q.invoice_id);
    expect((await rows<{ ok: boolean }>("select kwn_delivery_event($1, 'delivered', $2) as ok", [fast, at(0.0001)]))[0].ok).toBe(false);
    await rows("select kwn_finish($1, 'sent', $3, $2)", [c, at(0.0002), fast]);
    expect((await rows<{ delivered_at: Date | null }>("select delivered_at from notice_sends where id = $1", [c]))[0].delivered_at?.toISOString())
      .toBe(new Date(at(0.0001)).toISOString());
    expect(await rows("select 1 from notice_events_waiting where provider_id = $1", [fast])).toHaveLength(0);
  });

  it("opt-in emails go only to members who opted in before the period began, while their membership is open", async () => {
    const quarterStart = "2031-01-01T00:00:00Z"; const nextQuarter = "2031-04-01T00:00:00Z";
    const due = async (start: string, key: string, now = NOW.toISOString()) =>
      rows<{ user_id: string; key: string }>("select * from kwn_due_optin($1, 'checkin', $2, $3)", [now, start, key]);
    const before = await adult(); await subscription(before, { renewsInDays: 200, status: "active" });
    await rows("select kwn_set_choices($1, true, false, $2)", [before, "2030-12-01T00:00:00Z"]);
    const midQuarter = await adult(); await subscription(midQuarter, { renewsInDays: 200, status: "active" });
    await rows("select kwn_set_choices($1, true, true, $2)", [midQuarter, "2031-02-01T00:00:00Z"]);
    const lapsed = await adult(); await subscription(lapsed, { renewsInDays: -5, status: "canceled" });
    await rows("select kwn_set_choices($1, true, false, $2)", [lapsed, "2030-12-01T00:00:00Z"]);
    const notYetOpen = await adult(); await subscription(notYetOpen, { renewsInDays: 400, startsInDays: 5 });
    await rows("select kwn_set_choices($1, true, false, $2)", [notYetOpen, "2030-12-01T00:00:00Z"]);
    expect(mine(await due(quarterStart, "2031-Q1"), notYetOpen)).toHaveLength(0);
    expect(mine(await due(quarterStart, "2031-Q1", at(6)), notYetOpen)).toHaveLength(1);
    const now = mine(await due(quarterStart, "2031-Q1"), before);
    expect(now.map((r) => r.key)).toEqual([`${before}:2031-Q1`]);
    expect(mine(await due(quarterStart, "2031-Q1"), midQuarter)).toHaveLength(0);
    expect(mine(await due(quarterStart, "2031-Q1"), lapsed)).toHaveLength(0);
    // A period that hasn't started yet is never due.
    expect(mine(await due(nextQuarter, "2031-Q2"), before)).toHaveLength(0);
    expect(mine(await due(nextQuarter, "2031-Q2", "2031-04-02T00:00:00Z"), midQuarter)).toHaveLength(1);
    // Re-saving keeps the first opt-in time; unsubscribing clears only that email.
    await rows("select kwn_set_choices($1, true, true, $2)", [before, "2031-03-01T00:00:00Z"]);
    expect(mine(await due(quarterStart, "2031-Q1"), before)).toHaveLength(1);
    await rows("select kwn_unsubscribe($1, 'checkin', $2)", [midQuarter, NOW.toISOString()]);
    const [c] = await rows<{ checkin_since: Date | null; radar_since: Date | null }>("select * from notice_choices where user_id = $1", [midQuarter]);
    expect(c.checkin_since).toBeNull();
    expect(c.radar_since).not.toBeNull();
    await expect(rows("select kwn_unsubscribe($1, 'renewal_late', $2)", [midQuarter, NOW.toISOString()])).rejects.toThrow(/kind/);
  });

  it("deleting the adult removes their choices and send ledger; no email is stored in either table", async () => {
    const u = await adult();
    await rows("select kwn_set_choices($1, true, true, $2)", [u, NOW.toISOString()]);
    await claim(u, "radar", `${u}:2031-W10`);
    await rows("delete from users where id = $1", [u]);
    expect(await rows("select 1 from notice_choices where user_id = $1", [u])).toHaveLength(0);
    expect(await rows("select 1 from notice_sends where user_id = $1", [u])).toHaveLength(0);
    const cols = await rows<{ column_name: string }>(`select column_name from information_schema.columns
      where table_name in ('notice_choices','notice_sends') and column_name ilike '%mail%'`);
    expect(cols).toHaveLength(0);
  });

  it("purchase confirmations: due for every unsent first payment, however old or refunded, with the wording the buyer ticked", async () => {
    const u = await adult(); const sub = await subscription(u, { status: "active", renewsInDays: 360 });
    const [{ intent_id }] = await rows<{ intent_id: string }>("select intent_id from billing_subscriptions where id = $1", [sub]);
    await rows("insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2, '2026-12-11')", [intent_id, at(-40.5)]);
    await rows("insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2, '2026-12-11.2')", [intent_id, at(-40.01)]);
    // A tick after the payment never counts for it.
    await rows("insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2, '2027-01-01')", [intent_id, at(-1)]);
    const pay = (renewal: boolean, paidDaysAgo: number, refunded = false) => rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id,
      subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end, refunded, refunded_at)
      values ($1, $2, $3, 7900, 'GBP', $4, $5, $6, $7, $8) returning invoice_id`,
      [pid("in"), sub, pid("pi"), renewal, at(-paidDaysAgo), at(360), refunded, refunded ? NOW.toISOString() : null]);
    const [first] = await pay(false, 40);
    await pay(true, 0.01);
    type Row = { user_id: string; key: string; refunded: boolean; start_wording: string | null; start_requested_at: Date | null;
      membership: string };
    const due = async (who = u) => mine(await rows<Row>("select * from kwn_due_confirmations($1)", [NOW.toISOString()]), who);
    const [row] = await due();
    expect(row.key).toBe(first.invoice_id);
    expect(row.start_wording).toBe("2026-12-11.2");
    expect(row.membership).toBe("renews");
    // The record states the membership's real standing: set to stop, still collecting, or over.
    for (const [patch, state] of [["cancel_at_period_end = true", "ending"], ["status = 'past_due'", "collecting"],
      ["status = 'canceled', ended_at = now()", "ended"]] as const) {
      await rows(`update billing_subscriptions set ${patch} where id = $1`, [sub]);
      expect((await due())[0].membership).toBe(state);
    }
    await rows("update billing_subscriptions set status = 'active', ended_at = null, cancel_at_period_end = false where id = $1", [sub]);
    expect(row.start_requested_at?.toISOString()).toBe(new Date(at(-40.01)).toISOString());
    expect(await due()).toHaveLength(1);
    const c = await claim(u, "purchase_confirmation", first.invoice_id);
    const accepted = pid("em");
    await rows("select kwn_finish($1, 'sent', $3, $2)", [c, NOW.toISOString(), accepted]);
    expect(await due()).toHaveLength(0);
    // Accepted is not delivered: the clock to cancel starts only with the provider's delivery event.
    expect((await rows<{ cancel_info_at: Date | null }>("select cancel_info_at from billing_payments where invoice_id = $1",
      [first.invoice_id]))[0].cancel_info_at).toBeNull();
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [accepted, NOW.toISOString()]);
    // Sending it notes when the cancellation details reached the buyer (Team 2's cancel_info_at).
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1",
      [first.invoice_id]))[0].cancel_info_at.toISOString()).toBe(NOW.toISOString());
    // Refunded before the email went: still owed, marked refunded, and no start request on file.
    const v = await adult(); const subV = await subscription(v, { status: "active", renewsInDays: 360 });
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end,
      refunded, refunded_at) values ($1, $2, $3, 7900, 'GBP', false, $4, $5, true, $4)`, [pid("in"), subV, pid("pi"), at(-1), at(360)]);
    expect((await due(v)).map((r) => [r.refunded, r.start_wording])).toEqual([[true, null]]);
  });

  it("access opens only once the confirmation is given: the email sent, or the buyer's saved copy (CCR reg 16(4)(b))", async () => {
    const win = async (who: string) => rows<{ access_starts: Date }>("select * from kws_access_window($1)", [who]);
    const waiting = async (who: string) => rows<{ invoice_id: string }>("select * from kwn_waiting_confirmation($1)", [who]);
    const paid = async (who: string, withRequest = true) => {
      const sub = await subscription(who, { status: "active", renewsInDays: 360, startsInDays: 0 });
      const [p] = await rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence,
        currency, renewal, paid_at, period_end) values ($1, $2, $3, 7900, 'GBP', false, $4, $5) returning invoice_id`,
        [pid("in"), sub, pid("pi"), NOW.toISOString(), at(360)]);
      if (withRequest) await rows(`insert into kws_start_requests(intent_id, requested_at, wording)
        select intent_id, $2, '2027-01-01.1' from billing_subscriptions where id = $1`, [sub, at(-0.001)]);
      return p.invoice_id;
    };
    const byEmail = await adult(); const inv1 = await paid(byEmail);
    expect(await win(byEmail)).toHaveLength(0);
    expect((await waiting(byEmail)).map((r) => r.invoice_id)).toEqual([inv1]);
    const c = await claim(byEmail, "purchase_confirmation", inv1);
    await rows("select kwn_finish($1, 'unknown', null, $2)", [c, NOW.toISOString()]);
    expect(await win(byEmail)).toHaveLength(0);
    const accepted = pid("em");
    await rows("select kwn_finish($1, 'sent', $3, $2)", [await claim(byEmail, "purchase_confirmation", inv1, at(0.01)), at(0.01), accepted]);
    // Accepted by the provider is not delivered: still closed, and the on-screen copy is still offered.
    expect(await win(byEmail)).toHaveLength(0);
    expect(await waiting(byEmail)).toHaveLength(1);
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [accepted, at(0.02)]);
    expect(await win(byEmail)).toHaveLength(1);
    expect(await waiting(byEmail)).toHaveLength(0);
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1", [inv1]))[0]
      .cancel_info_at.toISOString()).toBe(new Date(at(0.02)).toISOString());

    const bySaving = await adult(); const inv2 = await paid(bySaving);
    const other = await adult();
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [other, inv2, NOW.toISOString()]))[0].ok).toBe(false);
    expect(await win(bySaving)).toHaveLength(0);
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(true);
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(true);
    expect(await win(bySaving)).toHaveLength(1);
    expect((await rows<{ cancel_info_at: Date | null }>("select cancel_info_at from billing_payments where invoice_id = $1", [inv2]))[0]
      .cancel_info_at).not.toBeNull();
    // No start-straight-away request on file before the payment: nothing opens, even with the confirmation given.
    const noRequest = await adult(); const inv3 = await paid(noRequest, false);
    await rows("select kwn_confirmation_saved($1, $2, $3)", [noRequest, inv3, NOW.toISOString()]);
    expect(await win(noRequest)).toHaveLength(0);
    // The copy can be downloaded again at any time, refunded payments included.
    await rows("update billing_payments set refunded = true, refunded_at = $2 where invoice_id = $1", [inv2, at(1)]);
    const [copy] = await rows<{ invoice_id: string; refunded: boolean; cancel_info_at: Date }>("select * from kwn_purchase_copy($1, null)", [bySaving]);
    expect([copy.invoice_id, copy.refunded, copy.cancel_info_at !== null]).toEqual([inv2, true, true]);
    expect(await rows("select * from kwn_purchase_copy($1, $2)", [other, inv2])).toHaveLength(0);
    // A saved copy opens access, and the email is still sent.
    expect(mine(await rows<{ user_id: string }>("select * from kwn_due_confirmations($1)", [NOW.toISOString()]), bySaving)).toHaveLength(1);
    expect(await win(bySaving)).toHaveLength(0); // refunded above
  });

  it("a founder who paid on 11 Dec 2026 gets both reminders in Nov and Dec 2027, marked as made before the DMCC rules", async () => {
    const u = await adult();
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'price_madeup', 7900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [u, pid("cs_test")]);
    const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
      access_starts, current_period_end, status_at) values ($1, $2, $3, 'founding', 'trialing', '2026-12-11T15:30:00Z', '2027-12-11T15:30:00Z',
      '2026-12-11T15:30:00Z') returning id`, [u, intent.id, pid("sub")]);
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 7900, 'GBP', false, '2026-12-11T15:30:00Z', '2027-12-11T15:30:00Z')`, [pid("in"), sub.id, pid("pi")]);
    const dueAt = async (when: string) => mine(await rows<{ user_id: string; kind: string; contract_made: Date }>(
      "select * from kwn_due_renewals($1, 30, 7, 4)", [when]), u);
    // The daily run at 08:00 UK: the reminder goes on the promised UK day, not the day after.
    expect(await dueAt("2027-11-10T23:59:00Z")).toHaveLength(0);
    const early = await dueAt("2027-11-11T08:00:00Z");
    expect(early.map((r) => r.kind)).toEqual(["renewal_early"]);
    expect(early[0].contract_made.toISOString()).toBe("2026-12-11T15:30:00.000Z");
    expect((await dueAt("2027-12-04T08:00:00Z")).map((r) => r.kind)).toEqual(["renewal_late"]);
  });

  it("is service-only", async () => {
    expect(await rows(`select has_table_privilege('service_role','notice_missed_reminders','delete') as can_delete,
      has_column_privilege('service_role','notice_missed_reminders','last_safe_day','update') as can_rewrite,
      has_column_privilege('service_role','notice_missed_reminders','assessed_at','update') as can_assess`))
      .toEqual([{ can_delete: false, can_rewrite: false, can_assess: true }]);
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["notice_choices", "notice_missed_reminders", "notice_sends", "notice_deliveries", "notice_events_waiting", "notice_acknowledgements"]) {
        const [grant] = await rows<{ ok: boolean }>("select has_table_privilege($1, $2, 'select') as ok", [role, table]);
        expect(grant.ok).toBe(false);
      }
      for (const sig of ["kwn_monthly_required(timestamptz,timestamptz)", "kwn_reminder_windows(integer,integer,integer,boolean)",
        "kwn_unresolved_sends(timestamptz,integer)", "kwn_renewal_support(timestamptz,integer,boolean,integer,integer,integer)", "kwn_due_renewals(timestamptz,integer,integer,integer)", "kwn_due_confirmations(timestamptz)", "kwn_contract_made(uuid)",
        "kwn_record_ack(uuid,uuid,text,timestamptz,boolean,text,bigint)", "kwn_due_acks(timestamptz,text)",
        "kwn_waiting_confirmation(uuid)", "kwn_confirmation_saved(uuid,text,timestamptz)", "kwn_confirmation_given(text)",
        "kwn_purchase_copy(uuid,text)", "kwn_start_request(uuid,timestamptz)", "kwn_delivery_event(text,text,timestamptz)",
        "kwn_notice_done(text,text,timestamptz)"]) {
        const [fn] = await rows<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, sig]);
        expect(fn.ok).toBe(false);
      }
    }
  });

  it("records each action once, survives overlapping runs and retries, and erases the record with the adult", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 30 });
    const invoice = pid("in");
    await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      values ($1,$2,$3,$4,'GBP',true,$5,$6)`, [invoice, sub, pid("pi"), offer.standardMonthPence, at(-1), at(30)]);
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m) {
      sent.push(m);
      return { id: pid("em"), delivered: sent.length !== 1 }; // First delivery event never arrives.
    } };
    const options = { origin: "https://keepwise.example", now: new Date(), dryRun: false };
    const record = (action: string, adult = user, cancelledAt = 123) => db.rpc("kwn_record_ack", {
      adult, sub, action, ends_at: action === "cancel" ? at(30) : at(0), past_due: false,
      invoice: action === "refund" ? invoice : null, cancelled_at: action === "cancel" ? cancelledAt : null,
    });
    expect((await record("refund", await adult())).data).toEqual([]);
    for (const action of ["cancel", "end-now", "refund"]) {
      const { data, error } = await record(action);
      expect(error).toBeNull();
      expect(data).toHaveLength(1);
      expect((await record(action)).data).toEqual([]);
      const quick = { ...options, only: { acknowledgement: data[0].key } };
      await Promise.all([runNotices(db, sender, quick), runNotices(db, sender, quick)]);
      await runNotices(db, sender, { ...quick, now: new Date(Date.now() + 2 * DAY) });
    }
    expect(sent).toHaveLength(3);
    expect(new Set(sent.map(m => m.idempotencyKey)).size).toBe(3);
    expect(sent[2].text).toContain(gbpPence(offer.standardMonthPence));
    // A fresh cancellation after a resume in the same period is a distinct action.
    const { data: [again] } = await record("cancel", user, 456);
    const quick = { ...options, only: { acknowledgement: again.key } };
    let attempted = "";
    const failed = await runNotices(db, { name: "outbox", async send(m) {
      attempted = m.idempotencyKey;
      throw new Error("timeout");
    } }, quick);
    expect(failed.failed.acknowledgement).toBe(1);
    await rows("update notice_sends set claimed_at=now()-interval '10 minutes' where key=$1", [again.key]);
    await runNotices(db, sender, quick);
    expect(sent).toHaveLength(4);
    expect(sent[3].idempotencyKey).toBe(attempted);
    expect(await rows("select 1 from notice_acknowledgements where user_id=$1", [user])).toHaveLength(4);
    await rows("update billing_subscriptions set status='canceled', ended_at=now() where id=$1", [sub]);
    await rows("update billing_intents set paid_at=now() where user_id=$1", [user]);
    await rows("select kwe_erase_account(auth_subject, encode(digest(id::text, 'sha256'), 'hex')) from users where id=$1", [user]);
    expect(await rows("select 1 from notice_acknowledgements where user_id=$1", [user])).toHaveLength(0);
    expect(await rows("select 1 from notice_sends where user_id=$1", [user])).toHaveLength(0);
  });

  it("the job sends each due notice once through the stand-in, statutory notices first, with one-click unsubscribe on opt-ins", async () => {
    const jobNow = new Date("2032-07-01T08:00:00Z"); // its own window: start of 2032-Q3
    const jobAt = (days: number) => new Date(jobNow.getTime() + days * DAY).toISOString();
    const u = await adult();
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'price_madeup', 7900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [u, pid("cs_test")]);
    await rows(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status, access_starts, current_period_end,
      status_at) values ($1, $2, $3, 'founding', 'trialing', $4, $5, $4)`, [u, intent.id, pid("sub"), jobAt(-300), jobAt(6)]);
    await rows("select kwn_set_choices($1, true, false, $2)", [u, jobAt(-30)]);
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m) { sent.push(m); return { id: `msg_${sent.length}` }; } };
    const env = { NOTICES_TOKEN_SECRET: "x".repeat(40), NEXT_PUBLIC_LEGAL_NAME: "Fictional" };
    const options = { origin: "https://keepwise.example", now: jobNow, dryRun: false, env };
    const dry = await runNotices(db, sender, { ...options, dryRun: true });
    expect(dry.due.renewal_late).toBeGreaterThanOrEqual(1);
    expect(sent).toHaveLength(0);
    const report = await runNotices(db, sender, options);
    expect(report.sent.renewal_late).toBeGreaterThanOrEqual(1);
    const [{ email }] = await rows<{ email: string }>("select email from users where id = $1", [u]);
    const mineSent = sent.filter((m) => m.to === email);
    expect(mineSent.map((m) => m.subject)).toEqual([
      expect.stringMatching(/^Reminder: your KeepWise membership renews on 7 July 2032$/),
      "Time for your KeepWise family check-in",
    ]);
    expect(mineSent[0].headers).toBeUndefined();
    expect(mineSent[0].text).toContain("£99");
    expect(mineSent[1].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const again = await runNotices(db, sender, options);
    expect(again.sent.renewal_late + again.sent.checkin).toBe(0);
  });
});
