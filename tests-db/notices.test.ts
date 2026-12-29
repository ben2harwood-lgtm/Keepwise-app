/**
 * Team 12 database tests (`npm run test:db`): supabase/migrations/kwn_notices.sql on real PostgreSQL,
 * and the notices job end to end through the local stand-in. Made-up people only; nothing is emailed.
 */
import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS } from "../scripts/local-stack/config.mjs";
import { runNotices } from "../lib/notices/job";
import { ukQuarter, ukWeek } from "../lib/notices/periods";
import { followingRenewal } from "../lib/billing/subscription";
import { expectedPence, gbpPence, type Plan } from "../lib/pricing";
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
async function subscription(user: string, opts: { plan?: Plan; status?: string; renewsInDays: number; cancel?: boolean; startsInDays?: number }) {
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
    period_start, period_end, session_id) select $1, auth_subject, 'system', $3, 'price_madeup', $4, now(),
    ((now() at time zone 'Europe/London') + case when $3 = 'family-month' then interval '1 month' else interval '365 days' end) at time zone 'Europe/London', $2
    from users where id = $1 returning id`, [user, pid("cs_test"), opts.plan ?? "family-year", expectedPence(opts.plan ?? "family-year")]);
  const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, cancel_at_period_end, status_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $6) returning id`,
    [user, intent.id, pid("sub"), opts.plan ?? "family-year", opts.status ?? "trialing", at(opts.startsInDays ?? -400), at(opts.renewsInDays), opts.cancel ?? false]);
  return sub.id;
}
const dueRenewals = (now = NOW.toISOString()) =>
  rows<{ user_id: string; kind: string; key: string }>("select * from kwn_due_renewals($1)", [now]);
const mine = <T extends { user_id: string }>(list: T[], user: string) => list.filter((r) => r.user_id === user);
/** The time of the claim that holds send $1 now, for steps that aren't about two workers. */
const OWN_CLAIM = "(select claim from notice_sends where id = $1)";
/** Records a send as accepted by the provider and then delivered (the provider's event), as the job and webhook do. */
async function sendAndDeliver(send: string | null, at: string, deliveredAt = at) {
  const provider = pid("em");
  await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [send, at, provider]);
  await rows("select kwn_delivery_event($1, 'delivered', $2)", [provider, deliveredAt]);
  return provider;
}
const claim = async (user: string, kind: string, key: string, when = NOW.toISOString()) =>
  (await rows<{ id: string }>("select * from kwn_claim($1, $2, $3, $4, 15, 23)", [user, kind, key, when]))[0]?.id ?? null;

/** A member who chose both optional emails. */
async function optedIn() {
  const u = await adult(); await subscription(u, { renewsInDays: 200 });
  await rows("select kwn_set_choices($1, true, true, $2)", [u, at(-100)]);
  return u;
}

describe("kwn_notices", () => {
  it("yearly renewals: early reminder from 30 days, second from 7 days, none further out, cancelled or ended, and a payment outstanding changes nothing", async () => {
    const early = await adult(); await subscription(early, { renewsInDays: 20 });
    const late = await adult(); await subscription(late, { renewsInDays: 5, status: "active", plan: "family-year" });
    const far = await adult(); await subscription(far, { renewsInDays: 40 });
    const cancelled = await adult(); await subscription(cancelled, { renewsInDays: 5, cancel: true });
    const ended = await adult(); await subscription(ended, { renewsInDays: 5, status: "canceled" });
    const pastDue = await adult(); await subscription(pastDue, { renewsInDays: 5, status: "past_due" });
    // Neither Stripe's cancellation nor its end has reached us yet, but they have asked to cancel.
    const asked = await adult(); const askedSub = await subscription(asked, { renewsInDays: 5, status: "active" });
    const ask = (resumed: string | null) => rows(`insert into notice_acknowledgements(key, user_id, action, ends_at, past_due, subscription_id, channel, notified_at, recorded_at, resumed_at)
      values ($1, $2, 'cancel', $3, false, $4, 'account', $5, $5, $6)`, [pid("ack"), asked, at(5), askedSub, at(-1), resumed]);
    await ask(at(-0.5));
    expect(mine(await dueRenewals(), asked).map((r) => r.kind)).toEqual(["renewal_late"]);
    await ask(null);
    const unpaid = await adult(); await subscription(unpaid, { renewsInDays: 5, status: "unpaid" });
    const due = await dueRenewals();
    expect(mine(due, early).map((r) => r.kind)).toEqual(["renewal_early"]);
    for (const u of [pastDue, unpaid]) expect(mine(due, u).map((r) => r.kind)).toEqual(["renewal_late"]);
    expect(mine(due, late).map((r) => r.kind)).toEqual(["renewal_late"]);
    for (const u of [far, cancelled, ended, asked]) expect(mine(due, u)).toHaveLength(0);
  });

  const claimOf = async (send: string) => (await rows<{ claim: string }>("select claim from notice_sends where id = $1", [send]))[0].claim;

  it("a send is finished only by the claim that took it, never by a slower earlier worker (A02 J01-10)", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 10 });
    const [d] = mine(await dueRenewals(), u);
    const take = async (when: string) => { const id = (await claim(u, d.kind, d.key, when))!; return { id, claim: await claimOf(id) }; };
    const finish = async (outcome: string, provider: string | null, when: string, claimed: string | null) =>
      (await rows<{ ok: boolean }>("select kwn_finish($1, $2, $3, $4, $5) as ok", [first.id, outcome, provider, when, claimed]))[0].ok;
    const row = async () => (await rows<{ state: string; provider_id: string }>("select state, provider_id from notice_sends where id = $1", [first.id]))[0];
    const first = await take(NOW.toISOString());
    // The first worker stalls past its lease; a second takes the same send again.
    const second = await take(at(0.03));
    expect(second.id).toBe(first.id);
    expect(await finish("failed", null, at(0.031), first.claim)).toBe(false);
    // The first worker's email did go: its receipt is kept apart, and the newer claim stays as it was (R69 J01-7).
    const late = pid("em");
    expect(await finish("sent", late, at(0.0315), first.claim)).toBe(false);
    expect(await rows("select state, provider_id, sent_at, claimed_at from notice_sends where id = $1", [first.id]))
      .toEqual([{ state: "claimed", provider_id: null, sent_at: null, claimed_at: new Date(at(0.03)) }]);
    expect(await rows("select send_id from notice_late_receipts where provider_id = $1", [late])).toEqual([{ send_id: first.id }]);
    expect(await rows("select 1 from notice_deliveries where provider_id = $1", [late])).toHaveLength(0);
    const accepted = pid("em");
    expect(await finish("sent", accepted, at(0.032), second.claim)).toBe(true);
    expect(await row()).toEqual({ state: "sent", provider_id: accepted });
    // Once finished, neither claim can finish it again.
    for (const { claim: old } of [first, second]) expect(await finish("unknown", null, at(0.033), old)).toBe(false);
    expect(await row()).toEqual({ state: "sent", provider_id: accepted });
    // The same receipt told twice is not a late one, and a claim that isn't named is refused.
    expect(await finish("sent", accepted, at(0.034), second.claim)).toBe(true);
    expect(await finish("sent", accepted, at(0.034), null)).toBe(false);
    expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [accepted])).toHaveLength(0);
  });

  it("lists a late receipt until its notice arrives, and clears it after 30 days (R69 J01-7)", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 10 });
    const [d] = mine(await dueRenewals(), u);
    const send = await claim(u, d.kind, d.key); const late = pid("em"); const same = pid("em");
    const first = await claimOf(send!); await claim(u, d.kind, d.key, at(0.03)); const second = await claimOf(send!);
    for (const id of [late, same]) await rows("select kwn_finish($1, 'sent', $2, $3, $4)", [send, id, at(0.031), first]);
    const listed = async (when: string) => (await rows<{ kind: string; key: string; provider_id: string }>("select kind, key, provider_id from kwn_late_receipts($1)", [when]))
      .filter((r) => r.key === d.key);
    expect((await listed(at(1))).map((r) => r.provider_id).sort()).toEqual([late, same].sort());
    // The provider answered the newer try with the first email's id: it is now an ordinary receipt.
    await rows("select kwn_finish($1, 'sent', $2, $3, $4)", [send, same, at(0.032), second]);
    expect(await listed(at(1))).toEqual([{ kind: d.kind, key: d.key, provider_id: late }]);
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [same, at(0.04)]);
    expect(await listed(at(1))).toEqual([]);
    expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [late])).toHaveLength(1);
    await listed(at(30.1));
    expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [late])).toHaveLength(0);
  });

  it("a delivery event that lands while its receipt is being recorded is never lost (Astra Q11 J01-7)", async () => {
    const blocked = (what: string) => vi.waitFor(async () => expect(await rows(
      "select 1 from pg_stat_activity where wait_event_type='Lock' and query like $1 and pid <> pg_backend_pid()", [`%${what}%`])).toHaveLength(1));
    const deliveredAt = async (send: string) => (await rows<{ delivered_at: Date | null }>("select delivered_at from notice_sends where id = $1", [send]))[0].delivered_at;
    for (const first of ["receipt", "event"]) {
      const u = await adult(); await subscription(u, { renewsInDays: 10 });
      const [d] = mine(await dueRenewals(), u);
      const send = (await claim(u, d.kind, d.key))!; const mail = pid("em");
      const [one, two] = [await stack.connect(), await stack.connect()];
      const finish = ["select kwn_finish($1, 'sent', $2, $3, $4) as ok", [send, mail, at(0.001), await claimOf(send)]] as const;
      const event = ["select kwn_delivery_event($1, 'delivered', $2) as ok", [mail, at(0.002)]] as const;
      const [open, waits] = first === "receipt" ? [finish, event] : [event, finish];
      try {
        await one.query("begin"); await one.query(...open);
        const second = two.query(...waits);
        await blocked(first === "receipt" ? "kwn_delivery_event" : "kwn_finish");
        await one.query("commit");
        expect((await second).rows).toEqual([{ ok: true }]);
      } finally { await one.end(); await two.end(); }
      expect((await deliveredAt(send))?.toISOString(), first).toBe(at(0.002));
      expect(await rows("select 1 from notice_events_waiting where provider_id = $1", [mail])).toHaveLength(0);
      // The first answer was lost, so the same worker tells it again: recorded, not a late receipt (J01-6).
      expect(await rows(finish[0], [...finish[1]])).toEqual([{ ok: true }]);
      expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [mail])).toHaveLength(0);
    }
  });

  it("leaves no way to finish a send without its claim (R69 J01-6)", async () => {
    expect(await rows("select pg_get_function_identity_arguments(oid) as args from pg_proc where proname = 'kwn_finish'"))
      .toEqual([{ args: "send uuid, outcome text, provider text, at timestamp with time zone, claimed uuid" }]);
    for (const fn of ["kwn_finish(uuid,text,text,timestamptz,uuid)", "kwn_late_receipts(timestamptz)"]) {
      for (const [role, ok] of [["anon", false], ["authenticated", false], ["service_role", true]] as const) {
        expect(await rows("select has_function_privilege($1, $2, 'execute') as ok", [role, fn])).toEqual([{ ok }]);
      }
    }
  });

  it("changes reminder exactly where the wording says: 30 to 8 days before, then the last 7", async () => {
    const kinds: Record<number, string[]> = {};
    for (const days of [31, 30, 8, 7, 1]) {
      const u = await adult(); await subscription(u, { renewsInDays: days });
      kinds[days] = mine(await dueRenewals(), u).map((r) => r.kind);
    }
    expect(kinds).toEqual({ 31: [], 30: ["renewal_early"], 8: ["renewal_early"], 7: ["renewal_late"], 1: ["renewal_late"] });
  });

  it("claims a send once; a sent notice is no longer due; a failed or stale claim can be retried", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 10 });
    const [d] = mine(await dueRenewals(), u);
    const first = await claim(u, d.kind, d.key);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(await claim(u, d.kind, d.key)).toBeNull();
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, NOW.toISOString()]);
    // Not straight away: the first retry waits 5 minutes.
    expect(await claim(u, d.kind, d.key, new Date(NOW.getTime() + 60_000).toISOString())).toBeNull();
    const retry = await claim(u, d.kind, d.key, at(0.01));
    expect(retry).toBe(first);
    // Still claimed after the lease: a crashed run's claim may be taken again.
    expect(await claim(u, d.kind, d.key, at(0.03))).toBe(first);
    const accepted = pid("em");
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [first, NOW.toISOString(), accepted]);
    expect(mine(await dueRenewals(), u)).toHaveLength(0);
    expect(await claim(u, d.kind, d.key, at(0.5))).toBeNull();
    // Delivered: never again.
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [accepted, at(0.001)]);
    expect(mine(await dueRenewals(at(1.01)), u)).toHaveLength(0);
    expect(await claim(u, d.kind, d.key, at(1.01))).toBeNull();
    expect(await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM}) as ok`, [first, NOW.toISOString(), pid("em")])).toEqual([{ ok: false }]);
  });

  it("keeps an undelivered reminder visible to support through retries and the switch to the late window", async () => {
    const u = await adult(); await subscription(u, { renewsInDays: 10 });
    const [d] = mine(await dueRenewals(), u);
    const support = async (when: string) => (await rows<{ count: number }>(
      "select coalesce(sum(unresolved), 0)::int as count from kwn_renewal_support($1, 15) where kind = 'renewal_early'", [when]))[0].count;
    const baseline = await support(at(0));
    const id = await claim(u, d.kind, d.key);
    const first = pid("em");
    await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM})`, [id, first, at(0)]);
    expect(await support(at(0.99))).toBe(baseline);
    expect(await support(at(1))).toBe(baseline + 1);
    expect(mine(await dueRenewals(at(1)), u)).toHaveLength(1);
    expect(await claim(u, d.kind, d.key, at(1))).toBe(id);
    const retry = pid("em");
    await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM})`, [id, retry, at(1)]);
    expect(await support(at(1))).toBe(baseline + 1);
    await rows("select kwn_delivery_event($1, 'bounced', $2)", [retry, at(1.01)]);
    expect(mine(await dueRenewals(at(1.02)), u)).toHaveLength(1);
    expect(await claim(u, d.kind, d.key, at(2))).toBe(id);
    const last = pid("em");
    await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM})`, [id, last, at(2)]);
    expect(mine(await dueRenewals(at(3)), u).map(r => r.kind)).toEqual(["renewal_late"]);
    expect(await support(at(3))).toBe(baseline + 1);
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [last, at(3.01)]);
    expect(await support(at(3.01))).toBe(baseline);
  });

  it("an unknown outcome or a crashed run is retried only within 23 hours of the first attempt, and taints later retries", async () => {
    const u = await optedIn(); const key = `test:${pid("k")}`;
    const first = await claim(u, "checkin", key);
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [first, NOW.toISOString()]);
    expect(await claim(u, "checkin", key, at(0.5))).toBe(first);
    // The provider then refused: still inside the window, because an earlier attempt may have gone.
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, at(0.5)]);
    expect(await claim(u, "checkin", key, at(1.5))).toBeNull();
    expect((await rows<{ state: string; ambiguous: boolean }>("select state, ambiguous from notice_sends where id = $1", [first]))[0])
      .toEqual({ state: "failed", ambiguous: true });
    // A crashed run's claim: retried after the lease, but not after the window.
    const crashed = await claim(u, "radar", key);
    expect(await claim(u, "radar", key, at(1))).toBeNull();
    expect(crashed).not.toBeNull();
    // A plain refusal with no unknown attempt before it may be retried any time.
    const refused = await claim(u, "renewal_late", key);
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [refused, NOW.toISOString()]);
    expect(await claim(u, "renewal_late", key, at(3))).toBe(refused);
    await expect(rows(`select kwn_finish($1, 'maybe', null, $2, ${OWN_CLAIM})`, [refused, NOW.toISOString()])).rejects.toThrow(/outcome/);
  });

  it("an optional email is dropped if its reader unsubscribed, or their membership ended, after the list was read", async () => {
    const due = async (kind: string, u: string) => mine(await rows<{ user_id: string; key: string }>(
      "select * from kwn_due_optin($1, $2, $3, 'P1')", [NOW.toISOString(), kind, at(-30)]), u);
    for (const kind of ["checkin", "radar"]) {
      const other = kind === "checkin" ? "radar" : "checkin";
      const u = await optedIn();
      const [listed] = await due(kind, u);
      expect(listed.key).toBe(`${u}:P1`);
      await rows("select kwn_unsubscribe($1, $2, $3)", [u, kind, NOW.toISOString()]);
      expect(await claim(u, kind, listed.key)).toBeNull();
      expect(await rows("select 1 from notice_sends where user_id = $1", [u])).toHaveLength(0);
      // The other choice and the notices the law requires still go.
      expect(await claim(u, other, `${u}:P1`)).not.toBeNull();
      expect(await claim(u, "acknowledgement", `${u}:R1`)).not.toBeNull();
      // A retry is checked again too.
      const later = await optedIn(); const first = await claim(later, kind, `${later}:P1`);
      await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, NOW.toISOString()]);
      await rows("select kwn_unsubscribe($1, $2, $3)", [later, kind, at(0.1)]);
      expect(await claim(later, kind, `${later}:P1`, at(0.5))).toBeNull();
      const ended = await optedIn(); expect(await due(kind, ended)).toHaveLength(1);
      await rows("update billing_subscriptions set status = 'canceled', ended_at = $2 where user_id = $1", [ended, NOW.toISOString()]);
      expect(await claim(ended, kind, `${ended}:P1`)).toBeNull();
    }
    const never = await adult();
    expect(await claim(never, "checkin", `${never}:P1`)).toBeNull();
    expect(await claim(never, "acknowledgement", `${never}:R1`)).not.toBeNull();
  });

  it("an adult who turned an email off and on again after its period began waits for the next one (Astra roll-80 Q04 J01-8)", async () => {
    const starts = async (key: string) => (await rows<{ s: Date | null }>("select kwn_period_start($1) as s", [`u:${key}`]))[0].s;
    // The same moments as lib/notices/periods.ts, across summer time and a week that belongs to the next year.
    for (const day of ["2027-01-01T12:00:00Z", "2027-04-01T12:00:00Z", "2027-07-15T12:00:00Z", "2026-12-31T12:00:00Z", "2030-12-31T12:00:00Z", "2027-03-29T12:00:00Z"])
      for (const period of [ukQuarter(new Date(day)), ukWeek(new Date(day))]) expect(await starts(period.key), period.key).toEqual(period.start);
    expect(await starts("P1")).toBeNull();
    for (const [kind, { key, start }] of [["checkin", ukQuarter(NOW)], ["radar", ukWeek(NOW)]] as const) {
      const u = await optedIn(); const since = (when: Date) => rows(`update notice_choices set ${kind}_since = $2 where user_id = $1`, [u, when]);
      await since(new Date(start.getTime() + 60_000)); expect(await claim(u, kind, `${u}:${key}`)).toBeNull();
      await since(start); expect(await claim(u, kind, `${u}:${key}`)).toMatch(/-/);
    }
  });

  it("a claim waits for a deletion or an unsubscribe under way, without a deadlock, and then sends nothing", async () => {
    const waiting = () => vi.waitFor(async () => expect(await rows(
      "select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%kwn_claim%' and pid <> pg_backend_pid()")).toHaveLength(1));
    for (const steps of [["select 1 from users where id=$1 for update", "delete from notice_choices where user_id=$1"],
      ["select kwn_unsubscribe($1, 'checkin', now())"]]) {
      const u = await optedIn();
      const [other, sender] = [await stack.connect(), await stack.connect()];
      try {
        await other.query("begin");
        await other.query(steps[0], [u]);
        const claiming = sender.query("select * from kwn_claim($1, 'checkin', $2, $3, 15, 23)", [u, `${u}:P1`, NOW.toISOString()])
          .then((r: { rowCount: number }) => r.rowCount, (error: Error) => error.message);
        await waiting();
        if (steps[1]) await other.query(steps[1], [u]);
        await other.query("commit");
        expect(await claiming).toBe(0);
      } finally { await other.end(); await sender.end(); }
    }
  });

  it("a delivery event that arrives while the send is being recorded is never lost, whichever is first (Astra roll-43 Q06 J01-1)", async () => {
    for (const eventFirst of [true, false]) {
      const u = await adult(); const mail = `em_${pid("race")}`; const when = NOW.toISOString();
      const [taken] = await rows<{ id: string; claim: string }>("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, null, null)", [u, `${u}:race`, when]);
      const [one, two] = [await stack.connect(), await stack.connect()];
      const record = (c: typeof one) => c.query("select kwn_finish($1, 'sent', $2, $3, $4)", [taken.id, mail, when, taken.claim]);
      const event = (c: typeof one) => c.query("select kwn_delivery_event($1, 'delivered', $2)", [mail, when]);
      try {
        await one.query("begin");
        await (eventFirst ? event : record)(one);
        const second = (eventFirst ? record : event)(two);
        await vi.waitFor(async () => expect(await rows("select 1 from pg_stat_activity where wait_event = 'advisory' and pid <> pg_backend_pid()")).toHaveLength(1));
        await one.query("commit"); await second;
      } finally { await one.end(); await two.end(); }
      expect(await rows("select delivered_at is not null as delivered from notice_sends where id = $1", [taken.id])).toEqual([{ delivered: true }]);
      expect(await rows("select 1 from notice_events_waiting where provider_id = $1", [mail])).toHaveLength(0);
    }
  });

  it("a claim keeps its own id however many tries there have been (Astra roll-43 Q06 J01-5)", async () => {
    const u = await adult(); const key = `${u}:many`; const mins = (m: number) => new Date(NOW.getTime() + m * 60_000).toISOString();
    const take = async (m: number) => (await rows<{ id: string; claim: string }>("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, null, null)", [u, key, mins(m)]))[0];
    const first = await take(0);
    await rows("update notice_sends set attempts = 1000 where id = $1", [first.id]);
    const second = await take(500); const third = await take(1000);
    expect(new Set([first.claim, second.claim, third.claim]).size).toBe(3);
    for (const old of [first.claim, second.claim, null]) {
      expect(await rows("select kwn_finish($1, 'failed', null, $2, $3) as ok", [first.id, mins(1001), old])).toEqual([{ ok: false }]);
      expect(await rows("select kwn_reword($1, $2, $3, 90, $4) as got", [first.id, old, mins(1001), "a".repeat(64)])).toEqual([{ got: "lost" }]);
    }
    expect(await rows("select kwn_finish($1, 'failed', null, $2, $3) as ok", [first.id, mins(1001), third.claim])).toEqual([{ ok: true }]);
  });

  it("waits longer between each retry, so a burst of runs during an outage can't use up the tries", async () => {
    const u = await adult(); const key = `test:${pid("k")}`;
    const mins = (m: number) => new Date(NOW.getTime() + m * 60_000).toISOString();
    const first = await claim(u, "acknowledgement", key, mins(0));
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, mins(0)]);
    for (const m of [1, 2, 3, 4]) expect(await claim(u, "acknowledgement", key, mins(m))).toBeNull();
    expect(await claim(u, "acknowledgement", key, mins(5))).toBe(first);
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, mins(5)]);
    expect(await claim(u, "acknowledgement", key, mins(14))).toBeNull();
    expect(await claim(u, "acknowledgement", key, mins(15))).toBe(first);
    expect((await rows<{ attempts: number }>("select attempts from notice_sends where id = $1", [first]))[0].attempts).toBe(3);
  });
  it("a purchase confirmation keeps trying past the 23-hour window and never runs out of tries: a second copy does no harm, a missing one does", async () => {
    const u = await adult(); const key = `in_${pid("x")}`;
    const first = await claim(u, "purchase_confirmation", key);
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [first, NOW.toISOString()]);
    expect(await claim(u, "purchase_confirmation", key, at(1.5))).toBe(first);
    for (let i = 2; i < 40; i++) {
      await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, at(i)]);
      expect(await claim(u, "purchase_confirmation", key, at(i + 1))).toBe(first);
    }
    // Pauses top out at 6 hours.
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, at(40)]);
    expect(await claim(u, "purchase_confirmation", key, at(41))).toBe(first);
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [first, at(41)]);
    expect(await claim(u, "purchase_confirmation", key, at(41.2))).toBeNull();
    expect(await claim(u, "purchase_confirmation", key, at(41.26))).toBe(first);
  });
  it("a retry keeps the email's words while an earlier try may have gone, and starts afresh when nothing went", async () => {
    const u = await adult(); const key = `${randomUUID()}:20310309T090000`;
    const basis = async (when: string, k = key, kind = "acknowledgement") =>
      (await rows<{ basis_at: Date | null }>("select * from kwn_claim($1, $2, $3, $4, 15, 23)",
        [u, kind, k, when]))[0]?.basis_at?.toISOString() ?? null;
    const id = async (k = key) => (await rows<{ id: string }>("select id from notice_sends where key = $1", [k]))[0].id;
    expect(await basis(NOW.toISOString())).toBe(NOW.toISOString());
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(), NOW.toISOString()]);
    expect(await basis(at(0.5))).toBe(NOW.toISOString());
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(), at(0.5)]);
    // Past the provider's window: a renewal reminder is still retried (the law requires it), with new words and a new key.
    expect(await basis(at(1.5))).toBe(new Date(at(1.5)).toISOString());
    // That new key's own window: an unknown outcome at 1.5 days keeps the 1.5-day basis for the next 23 hours.
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(), at(1.5)]);
    expect(await basis(at(1.75))).toBe(new Date(at(1.5)).toISOString());
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(), at(1.75)]);
    expect(await basis(at(2.6))).toBe(new Date(at(2.6)).toISOString());
    // A definite refusal of a send that never went at all starts afresh too.
    const key2 = `${randomUUID()}:20310309T090000`;
    expect(await basis(NOW.toISOString(), key2)).toBe(NOW.toISOString());
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [await id(key2), NOW.toISOString()]);
    expect(await basis(at(0.5), key2)).toBe(new Date(at(0.5)).toISOString());
    // A purchase confirmation and a renewal notice count a deadline from the UK day they go. A retry that day keeps the words
    // and the key, so the provider can't send it twice. On a later day it starts afresh.
    for (const [kind, k] of [["purchase_confirmation", `in_${pid("b")}`], ["cooling_off", `${await subscription(u, { renewsInDays: 300 })}:20310309T090000`]]) {
      expect(await basis(NOW.toISOString(), k, kind)).toBe(NOW.toISOString());
      await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(k), NOW.toISOString()]);
      expect(await basis(at(0.5), k, kind)).toBe(NOW.toISOString());
      await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [await id(k), at(0.5)]);
      expect(await basis(at(0.8), k, kind)).toBe(new Date(at(0.8)).toISOString());
    }
  });
  it("an opt-in email stops retrying after 5 attempts; a renewal reminder never stops", async () => {
    const u = await optedIn(); const key = `${u}:${pid("k")}`; const rkey = `${randomUUID()}:20310320T090000`;
    for (let i = 0; i < 5; i++) {
      for (const [kind, k] of [["checkin", key], ["acknowledgement", rkey]]) {
        const c = await claim(u, kind, k, at(i * 0.5));
        expect(c).not.toBeNull();
        await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [c, at(i * 0.5)]);
      }
    }
    expect(await claim(u, "checkin", key, at(10))).toBeNull();
    expect(await claim(u, "acknowledgement", rkey, at(10))).not.toBeNull();
  });

  /** A monthly member whose contract was made at `made`, moved to the renewal at `renews`. */
  async function monthlyFrom(made: string) {
    const u = await adult(); const sub = await subscription(u, { plan: "family-month", status: "active", renewsInDays: 3 });
    const renewsAt = (renews: string) => rows(`update billing_subscriptions set access_starts = $2, contract_made = $2, current_period_end = $3
      where id = $1`, [sub, made, renews]);
    const kinds = async (when: string) => mine(await dueRenewals(when), u).map((r) => r.kind);
    return { u, sub, renewsAt, kinds };
  }
  const before = (iso: string, days: number) => new Date(Date.parse(iso) - days * DAY).toISOString();
  const monthly = (made: string, n: number) => followingRenewal(new Date(Date.UTC(new Date(made).getUTCFullYear(),
    new Date(made).getUTCMonth() + n - 1, 1)), true, new Date(made)).toISOString();

  it.each([
    ["the guidance example", "2027-06-01T10:00:00Z", ["2027-12-01", "2028-06-01", "2028-12-01"]],
    ["the last day of January", "2027-01-31T12:00:00Z", ["2027-07-31", "2028-01-31", "2028-07-31"]],
    // Late in the UTC evening, a summer renewal falls on the next UK day and so just outside the six months.
    ["the last minute of January", "2027-01-31T23:59:58Z", ["2027-06-30", "2027-12-31", "2028-05-31"]],
    ["a winter evening", "2027-01-08T23:30:00Z", ["2027-06-08", "2027-12-08", "2028-05-08"]],
    ["a leap day", "2028-02-29T09:00:00Z", ["2028-08-29", "2029-02-28", "2029-08-29"]],
    ["just after a UK summer midnight", "2027-06-30T23:30:00Z", ["2027-12-30", "2028-05-30", "2028-11-30"]],
    ["the last day of August", "2027-08-31T12:00:00Z", ["2028-02-29", "2028-08-31", "2029-02-28"]],
  ])("monthly plans: a reminder before the last renewal in each six months and no other (%s)", async (_name, made, expected) => {
    const m = await monthlyFrom(made);
    const reminded: string[] = [];
    for (let n = 1; n <= 18; n++) {
      const renews = monthly(made, n);
      await m.renewsAt(renews);
      expect(await m.kinds(before(renews, 9))).toEqual([]);
      const [d] = mine(await dueRenewals(before(renews, 5)), m.u);
      if (!d) continue;
      expect(d.kind).toBe("renewal_monthly");
      await sendAndDeliver(await claim(m.u, d.kind, d.key, before(renews, 5)), before(renews, 5));
      expect(await m.kinds(before(renews, 2))).toEqual([]);
      reminded.push(renews.slice(0, 10));
    }
    expect(reminded).toEqual(expected);
  });

  it("monthly plans: a missed sixth-payment reminder goes before the next payment instead, once, then back to every sixth", async () => {
    const made = "2027-06-01T10:00:00Z"; const m = await monthlyFrom(made);
    // Sent for 1 December but bounced, so never delivered.
    await m.renewsAt("2027-12-01T10:00:00Z");
    const [first] = mine(await dueRenewals("2027-11-26T08:00:00Z"), m.u);
    const lost = await claim(m.u, first.kind, first.key, "2027-11-26T08:00:00Z"); const mail = pid("em");
    await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM})`, [lost, mail, "2027-11-26T08:00:00Z"]);
    await rows("select kwn_delivery_event($1, 'bounced', $2)", [mail, "2027-11-26T08:01:00Z"]);
    expect(await m.kinds("2027-11-27T08:00:00Z")).toEqual(["renewal_monthly"]);
    await m.renewsAt("2028-01-01T10:00:00Z");
    const [late] = mine(await dueRenewals("2027-12-27T08:00:00Z"), m.u);
    expect(late.kind).toBe("renewal_monthly");
    await sendAndDeliver(await claim(m.u, late.kind, late.key, "2027-12-27T08:00:00Z"), "2027-12-27T08:00:00Z");
    await m.renewsAt("2028-02-01T10:00:00Z");
    expect(await m.kinds("2028-01-28T08:00:00Z")).toEqual([]);
    await m.renewsAt("2028-06-01T10:00:00Z");
    expect(await m.kinds("2028-05-28T08:00:00Z")).toEqual(["renewal_monthly"]);
  });

  it("never sends a renewal email to someone who cancelled, renewed or was refunded after the list was read (H08 J01-3)", async () => {
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 20 });
    const [due] = mine(await dueRenewals(), u);
    const wanted = async (kind = due.kind, key = due.key) => (await rows("select kwn_still_wanted($1,$2,$3,$4) as ok", [u, kind, key, NOW.toISOString()]))[0].ok;
    const taken = async () => (await rows("select * from kwn_claim($1,$2,$3,$4,15,23)", [u, due.kind, due.key, NOW.toISOString()])).length;
    expect(await wanted()).toBe(true);
    await rows("update billing_subscriptions set cancel_at_period_end = true where id = $1", [sub]);
    expect([await wanted(), await taken()]).toEqual([false, 0]);
    await rows("update billing_subscriptions set cancel_at_period_end = false, current_period_end = $2 where id = $1", [sub, at(385)]);
    expect([await wanted(), await taken()]).toEqual([false, 0]);
    await rows("update billing_subscriptions set current_period_end = $2 where id = $1", [sub, at(20)]);
    expect([await wanted("renewal_monthly"), await wanted()]).toEqual([false, true]);
    await sendAndDeliver(await claim(u, due.kind, due.key), NOW.toISOString());
    // The notice of the 14 days: owed until that renewal's own payment has gone back.
    const paid = (to: string, renewal: boolean) => rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1,$2,$3,9900,'GBP',$4,$5,$6)`, [pid("in"), sub, pid("pi"), renewal, at(renewal ? 0 : -365), to]);
    await paid(at(0), false); await paid(at(365), true);
    await rows("update billing_subscriptions set current_period_end = $2 where id = $1", [sub, at(365)]);
    const [{ key }] = await rows<{ key: string }>("select kwn_renewal_key($1, $2) as key", [sub, at(0)]);
    expect(await wanted("cooling_off", key)).toBe(true);
    await rows("update billing_payments set refunded = true, refunded_at = now() where subscription_id = $1 and renewal", [sub]);
    expect(await wanted("cooling_off", key)).toBe(false);
  });

  it("monthly plans: cancelling stops the reminder and resuming before the renewal brings it back", async () => {
    const m = await monthlyFrom("2027-06-01T10:00:00Z"); await m.renewsAt("2027-12-01T10:00:00Z");
    await rows("update billing_subscriptions set cancel_at_period_end = true where id = $1", [m.sub]);
    expect(await m.kinds("2027-11-26T08:00:00Z")).toEqual([]);
    await rows("update billing_subscriptions set cancel_at_period_end = false where id = $1", [m.sub]);
    expect(await m.kinds("2027-11-28T08:00:00Z")).toEqual(["renewal_monthly"]);
  });

  it("keeps a record of a renewal that came round without its reminders, until support has been told", async () => {
    const paid = (sub: string, from: string, to: string, renewal = false) => rows(`insert into billing_payments(invoice_id, subscription_id,
      payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1,$2,$3,$4,'GBP',$5,$6,$7)`,
      [pid("in"), sub, pid("pi"), 9900, renewal, from, to]);
    const missed = async (when: string, sub: string) => (await rows<{ kind: string; key: string }>("select * from kwn_note_missed($1, 400)", [when]))
      .filter((r) => r.key.startsWith(sub)).map((r) => r.kind);
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 20 });
    const renews = at(20); await paid(sub, at(-345), renews);
    // The early reminder arrived. The second never did.
    const [early] = mine(await dueRenewals(), u);
    await sendAndDeliver(await claim(u, early.kind, early.key), NOW.toISOString());
    expect(await missed(at(19), sub)).toEqual([]);
    await rows("update billing_subscriptions set current_period_end = $2 where id = $1", [sub, at(385)]);
    expect(await missed(at(21), sub)).toEqual(["renewal_late"]);
    // Told or not, it is reported every day until support settles it: the alert itself can bounce (H08 J01-2).
    expect(await missed(at(22), sub)).toEqual(["renewal_late"]);
    const key = `renewal_late ${early.key}`;
    expect(await rows("select kwn_missed_alerted($1, $2) as n", [at(22), [key]])).toEqual([{ n: 1 }]);
    expect(await missed(at(23), sub)).toEqual(["renewal_late"]);
    expect(await rows("select kwn_settle_missed('renewal_late', $1, 'no_breach', 'case-0', null, $2) as ok", [early.key, at(23)])).toEqual([{ ok: true }]);
    expect(await missed(at(24), sub)).toEqual([]);
    expect(await rows("select kwn_missed_alerted($1, $2) as n", [at(24), [key]])).toEqual([{ n: 0 }]);
    expect(await rows("select kind from notice_missed where subscription_id = $1", [sub])).toEqual([{ kind: "renewal_late" }]);
    // Renewals before an upgrade to Plus are judged as the monthly plan they were on, never as yearly ones.
    const up = await monthlyFrom("2030-01-10T10:00:00Z"); await up.renewsAt("2031-03-15T10:00:00Z");
    await paid(up.sub, "2030-01-10T10:00:00Z", "2030-02-10T10:00:00Z");
    await paid(up.sub, "2030-02-10T10:00:00Z", "2030-03-10T10:00:00Z", true);
    await paid(up.sub, "2030-03-10T10:00:00Z", "2030-04-10T10:00:00Z", true);
    const [{ intent_id: intent }] = await rows("select intent_id from billing_subscriptions where id = $1", [up.sub]);
    const [request] = await rows("insert into kws_start_requests(intent_id, requested_at, wording) values ($1, $2, '2027-01-01.1') returning id", [intent, "2030-03-14T10:00:00Z"]);
    const [family] = await rows("select invoice_id from billing_payments where subscription_id = $1 order by paid_at desc limit 1", [up.sub]);
    await paid(up.sub, "2030-03-15T10:00:00Z", "2031-03-15T10:00:00Z", true);
    const [plus] = await rows("select invoice_id from billing_payments where subscription_id = $1 order by paid_at desc limit 1", [up.sub]);
    await rows(`update billing_subscriptions set family_plan = 'family-month', plan = 'plus-year', family_invoice = $2, upgrade_invoice = $3,
      upgrade_request_id = $4, upgrade_day = '2030-03-15', upgrade_price = 'price_plus', upgrade_due = 19350 where id = $1`,
      [up.sub, family.invoice_id, plus.invoice_id, request.id]);
    expect(await missed("2030-04-11T10:00:00Z", up.sub)).toEqual([]);
    // One that came two days before was too late for the days we give members. It is recorded with the day it came and how
    // long the member can cancel for, and a person settles it.
    const slow = await adult(); const slowSub = await subscription(slow, { renewsInDays: 20 }); await paid(slowSub, at(-345), renews);
    for (const [kind, when] of [["renewal_early", NOW.toISOString()], ["renewal_late", at(18)]]) await sendAndDeliver(await claim(slow, kind, `${slowSub}:${early.key.split(":")[1]}`, when), when);
    await rows("update billing_subscriptions set current_period_end = $2 where id = $1", [slowSub, at(385)]);
    expect(await missed(at(21), slowSub)).toEqual(["renewal_late"]);
    const slowKey = `${slowSub}:${early.key.split(":")[1]}`;
    const record = async () => (await rows("select arrived_at, cancel_until::text, asked_at, outcome, case_reference from notice_missed where subscription_id = $1", [slowSub]))[0];
    expect(await record()).toEqual({ arrived_at: new Date(at(18)), cancel_until: "2032-03-30", asked_at: null, outcome: null, case_reference: null });
    const settle = (result: string, asked: string | null) => rows("select kwn_settle_missed('renewal_late', $1, $2, 'case-1', $3, $4) as ok", [slowKey, result, asked, at(30)]);
    await expect(settle("cancelled", null)).rejects.toThrow(/notice_missed_settled/);
    expect(await settle("cancelled", at(25))).toEqual([{ ok: true }]);
    expect(await record()).toMatchObject({ asked_at: new Date(at(25)), outcome: "cancelled", case_reference: "case-1" });
    // Monthly: only the sixth payment counts.
    const m = await monthlyFrom("2030-10-01T10:00:00Z"); await m.renewsAt("2031-03-01T10:00:00Z");
    await paid(m.sub, "2030-10-01T10:00:00Z", "2031-02-01T10:00:00Z");
    expect(await missed("2031-02-02T10:00:00Z", m.sub)).toEqual([]);
    await m.renewsAt("2031-05-01T10:00:00Z");
    await paid(m.sub, "2031-03-01T10:00:00Z", "2031-04-01T10:00:00Z", true);
    expect(await missed("2031-04-02T10:00:00Z", m.sub)).toEqual(["renewal_monthly"]);
  });

  it("renewal notice: due from the renewal date whether or not the payment has gone through, until it is sent", async () => {
    type Row = { user_id: string; key: string; renewed_at: Date; invoice_id: string | null; amount_pence: number | null;
      paid_at: Date | null; cancel_info_at: Date | null };
    const due = async (who: string, when = NOW.toISOString()) =>
      mine(await rows<Row>("select * from kwn_due_cooling_off($1, 400)", [when]), who);
    const pay = (sub: string, renewal: boolean, paidAt: string, periodEnd: string, refunded = false) => rows<{ invoice_id: string }>(
      `insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end,
      refunded, refunded_at) values ($1, $2, $3, $4, 'GBP', $5, $6, $7, $8, $9) returning invoice_id`,
      [pid("in"), sub, pid("pi"), 9900, renewal, paidAt, periodEnd, refunded, refunded ? paidAt : null]);
    const keyFor = (sub: string, renewedAt: string) => `${sub}:${renewedAt.slice(0, 19).replace(/[-:]/g, "")}`;

    // The card charge has not gone through yet: the member is still liable from the renewal date, so the notice is due.
    const unpaid = await adult(); const subU = await subscription(unpaid, { status: "past_due", renewsInDays: 364 });
    await pay(subU, false, at(-366), at(-1));
    const [u1] = await due(unpaid);
    expect(u1.key).toBe(keyFor(subU, at(-1)));
    expect(u1.paid_at).toBeNull();
    expect(u1.invoice_id).toBeNull();
    // Sent, then the payment lands: the payment takes the notice's send time as when the cancellation details arrived.
    const mail = await sendAndDeliver(await claim(unpaid, "cooling_off", u1.key, at(-1)), at(-1), NOW.toISOString());
    await rows("select kwn_delivery_event($1,'sent',$2)", [mail, at(-1)]);
    expect(await due(unpaid)).toHaveLength(0);
    const [late] = await pay(subU, true, at(0.5), at(364));
    expect((await rows<{ cancel_info_at: Date }>("select cancel_info_at from billing_payments where invoice_id = $1",
      [late.invoice_id]))[0].cancel_info_at.toISOString()).toBe(NOW.toISOString());

    const [dates] = await rows("select * from kwn_payment_dates where invoice_id = $1", [late.invoice_id]);
    expect(dates).toMatchObject({ renewed_at: new Date(at(-1)), paid_at: new Date(at(0.5)), dispatched_at: new Date(at(-1)), cancel_info_at: NOW });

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

  it("after a month nobody paid, each notice and payment still goes with its own renewal", async () => {
    type Row = { user_id: string; key: string; period_end: Date; invoice_id: string | null };
    const [start, r1, r2, r3] = ["2031-01-10T09:00:00.000Z", "2031-02-10T09:00:00.000Z", "2031-03-10T09:00:00.000Z", "2031-04-10T09:00:00.000Z"];
    const u = await adult(); const sub = await subscription(u, { plan: "family-month", status: "active", renewsInDays: 0 });
    const move = (to: string, when: string, status: string) => rows(
      "update billing_subscriptions set access_starts = $2, contract_made = $2, current_period_end = $3, status = $4, status_at = $5 where id = $1", [sub, start, to, status, when]);
    const pay = (renewal: boolean, paidAt: string, periodEnd: string) => rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id,
      subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1,$2,$3,1100,'GBP',$4,$5,$6) returning invoice_id`,
      [pid("in"), sub, pid("pi"), renewal, paidAt, periodEnd]);
    const key = (r: string) => `${sub}:${r.slice(0, 19).replace(/[-:]/g, "")}`;
    const due = async (when: string) => mine(await rows<Row>("select * from kwn_due_cooling_off($1, 400)", [when]), u);
    await pay(false, start, r1); await move(r1, start, "active");
    await move(r2, "2031-02-10T09:00:05Z", "past_due");
    await move(r3, "2031-03-10T09:00:05Z", "past_due");
    // Both renewals are owed a notice. Before, the second had none.
    const later = "2031-03-12T10:00:00.000Z";
    expect((await due(later)).map((r) => [r.key, r.invoice_id, r.period_end.toISOString()])).toEqual([[key(r1), null, r2], [key(r2), null, r3]]);
    await sendAndDeliver(await claim(u, "cooling_off", key(r1), later), later);
    // March is paid. It takes March's notice, not February's.
    const [march] = await pay(true, "2031-03-13T10:00:00Z", r3);
    const info = async () => (await rows<{ cancel_info_at: Date | null }>("select cancel_info_at from billing_payments where invoice_id = $1", [march.invoice_id]))[0].cancel_info_at;
    expect(await info()).toBeNull();
    expect((await rows<{ renewed_at: Date }>("select renewed_at from kwn_payment_dates where invoice_id = $1", [march.invoice_id]))[0].renewed_at.toISOString()).toBe(r2);
    expect((await due("2031-03-13T12:00:00Z")).map((r) => [r.key, r.invoice_id])).toEqual([[key(r2), march.invoice_id]]);
    await sendAndDeliver(await claim(u, "cooling_off", key(r2), "2031-03-13T12:00:00.000Z"), "2031-03-13T12:00:00.000Z");
    expect((await info())?.toISOString()).toBe("2031-03-13T12:00:00.000Z");
    // A message Stripe made before a renewal, and that we handled after it, still counts one.
    const late = await adult(); const lateSub = await subscription(late, { startsInDays: -3000, renewsInDays: 20, status: "past_due" });
    const over = new Date(Date.now() - DAY).toISOString(); const before = new Date(Date.now() - 2 * DAY).toISOString();
    const set = (end: string, invoice: string | null) => rows("update billing_subscriptions set current_period_end=$2, status_at=$3, upgrade_invoice=$4 where id=$1", [lateSub, end, before, invoice]);
    const count = async () => (await rows("select 1 from notice_renewals where subscription_id=$1", [lateSub])).length;
    await rows("delete from notice_renewals where subscription_id=$1", [lateSub]);
    await set(over, null); expect(await count()).toBe(0);
    await set(new Date(Date.now() + 29 * DAY).toISOString(), null); expect(await count()).toBe(1);
    // Erasing the membership takes its renewals too. An upgrade moves the end while the old period is still running: not a renewal.
    await move("2032-03-20T09:00:00Z", "2031-03-20T09:00:00Z", "active");
    expect((await rows("select 1 from notice_renewals where subscription_id = $1", [sub]))).toHaveLength(2);
  });

  it("a reminder compares with the renewal before it, paid or not, and never with a first purchase", async () => {
    type Row = { user_id: string; price_pence: number; previous_renewed_at: Date | null; previous_pence: number | null };
    const u = await adult(); const sub = await subscription(u, { plan: "family-year", status: "active", renewsInDays: 5 });
    const last = async () => { const [d] = mine(await rows<Row>("select * from kwn_due_renewals($1)", [NOW.toISOString()]), u); return [d.price_pence, d.previous_renewed_at?.toISOString() ?? null, d.previous_pence]; };
    const pay = (renewal: boolean, pence: number, paidAt: string, periodEnd: string) => rows(`insert into billing_payments(invoice_id, subscription_id,
      payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1,$2,$3,$4,'GBP',$5,$6,$7)`, [pid("in"), sub, pid("pi"), pence, renewal, paidAt, periodEnd]);
    await pay(false, 7900, at(-1090), at(-725));
    expect(await last()).toEqual([9900, null, null]);
    await pay(true, 8900, at(-725), at(-360));
    expect(await last()).toEqual([9900, at(-725), 8900]);
    // The year after went unpaid. It was still owed, so it is the one before, with no payment to read the price from.
    await rows("insert into notice_renewals(subscription_id, renewed_at) values ($1, $2)", [sub, at(-360)]);
    expect(await last()).toEqual([9900, at(-360), null]);
  });

  it("puts back renewals nobody paid for where the billing day proves them, and names the gaps it can't", async () => {
    const paid = (sub: string, renewal: boolean, paidAt: string, periodEnd: string) => rows(`insert into billing_payments(invoice_id, subscription_id,
      payment_id, amount_pence, currency, renewal, paid_at, period_end) values ($1,$2,$3,1100,'GBP',$4,$5,$6)`, [pid("in"), sub, pid("pi"), renewal, paidAt, periodEnd]);
    // Paid to 28 February and again from 30 April. March and April were never paid, or recorded.
    const m = await monthlyFrom("2030-01-31T10:00:00Z"); await m.renewsAt("2030-05-31T10:00:00Z");
    await paid(m.sub, false, "2030-01-31T10:00:00Z", "2030-02-28T10:00:00Z"); await paid(m.sub, true, "2030-04-30T11:00:00Z", "2030-05-31T10:00:00Z");
    // A yearly one that fits, and one whose edges don't.
    const year = await subscription(await adult(), { renewsInDays: 300 }); const odd = await subscription(await adult(), { renewsInDays: 300 });
    for (const [sub, end] of [[year, "2032-01-04T10:00:00Z"], [odd, "2032-03-09T10:00:00Z"]]) {
      await paid(sub, false, "2028-01-05T10:00:00Z", "2029-01-04T10:00:00Z");
      await rows("update billing_subscriptions set current_period_end = $2 where id = $1", [sub, end]);
    }
    const ours = (list: { subscription_id: string }[]) => list.filter((g) => [m.sub, year, odd].includes(g.subscription_id));
    const gap = [{ subscription_id: odd, gap_from: new Date("2029-01-04T10:00:00Z"), gap_to: new Date("2032-03-09T10:00:00Z") }];
    for (let i = 0; i < 2; i++) expect(ours(await rows("select * from kwn_rebuild_renewals()"))).toEqual(gap);
    const kept = async (sub: string) => (await rows<{ renewed_at: Date }>("select renewed_at from notice_renewals where subscription_id = $1 order by 1", [sub])).map((r) => r.renewed_at.toISOString().slice(0, 10));
    expect([await kept(m.sub), await kept(year), await kept(odd)]).toEqual([["2030-03-31", "2030-04-30"], ["2030-01-04", "2031-01-04"], []]);
    // The later payment now goes with April's renewal, not February's.
    expect((await rows<{ renewed_at: Date }>("select renewed_at from kwn_payment_dates where subscription_id = $1 and renewal", [m.sub]))[0].renewed_at.toISOString()).toBe("2030-04-30T10:00:00.000Z");
  });

  it("keeps what a person found about the cancellation information apart from the day it was sent, and the day a membership ended", async () => {
    const u = await adult(); const sub = await subscription(u, { status: "active", renewsInDays: 300 }); const invoice = pid("in");
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', false, '2026-01-10T10:00:00Z', '2027-01-10T10:00:00Z')`, [invoice, sub, pid("pi")]);
    await rows("update billing_subscriptions set access_starts = '2026-01-10T10:00:00Z', contract_made = '2026-01-10T10:00:00Z' where id = $1", [sub]);
    const note = (met: boolean, corrected: string | null) => rows("select kwn_note_info_duty($1, $2, $3) as ok", [invoice, met, corrected]);
    const copy = async () => (await rows("select * from kwn_purchase_copy($1, null)", [u]))[0];
    expect(await copy()).toMatchObject({ info_duty_met: null, info_corrected_at: null });
    expect(await note(false, "2026-01-12T10:00:00Z")).toEqual([{ ok: true }]);
    expect(await copy()).toMatchObject({ info_duty_met: false, info_corrected_at: new Date("2026-01-12T10:00:00Z"), dispatched_at: null });
    await expect(note(true, "2026-01-12T10:00:00Z")).rejects.toThrow(/invalid/);
    expect(await note(false, "2026-01-09T10:00:00Z")).toEqual([{ ok: false }]);
    // Refunded, and Stripe has not told us it ended: the day it was given back, never the end of the period.
    await rows("update billing_payments set refunded = true, refunded_at = '2026-01-20T10:00:00Z' where invoice_id = $1", [invoice]);
    expect((await copy()).membership_until).toEqual(new Date("2026-01-20T10:00:00Z"));
    await rows("update billing_subscriptions set ended_at = '2026-01-18T10:00:00Z', status = 'canceled' where id = $1", [sub]);
    expect((await copy()).membership_until).toEqual(new Date("2026-01-18T10:00:00Z"));
  });

  it("a membership Stripe calls unpaid has still renewed, so its notice is owed", async () => {
    const u = await adult(); const sub = await subscription(u, { status: "unpaid", renewsInDays: 364 });
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', false, $4, $5)`, [pid("in"), sub, pid("pi"), at(-366), at(-1)]);
    const [d] = mine(await rows<{ user_id: string; paid_at: Date | null }>("select * from kwn_due_cooling_off($1, 400)", [NOW.toISOString()]), u);
    expect(d.paid_at).toBeNull();
  });

  it("the email about a declined payment is due once, only while Stripe says it is past due", async () => {
    const list = async (u: string, when = NOW.toISOString()) => mine(await rows<{ user_id: string; key: string }>("select * from kwn_due_payment_failed($1)", [when]), u);
    const member = async (status: string) => {
      const u = await adult(); const sub = await subscription(u, { status, renewsInDays: 364 });
      await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
        values ($1, $2, $3, 9900, 'GBP', false, $4, $5)`, [pid("in"), sub, pid("pi"), at(-366), at(-1)]);
      return { u, sub };
    };
    for (const status of ["active", "unpaid", "canceled"]) expect(await list((await member(status)).u)).toHaveLength(0);
    const { u, sub } = await member("past_due");
    const [d] = await list(u);
    expect(await list(u, at(15))).toHaveLength(0);
    await sendAndDeliver(await claim(u, "payment_failed", d.key), NOW.toISOString());
    expect(await list(u)).toHaveLength(0);
    const other = await member("past_due");
    expect(await list(other.u)).toHaveLength(1);
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', true, $4, $5)`, [pid("in"), other.sub, pid("pi"), NOW.toISOString(), at(364)]);
    expect(await list(other.u)).toHaveLength(0);
    expect(sub).toBeTruthy();
  });

  it("a slow run can't finish a send another run has since taken, but its accepted email is kept", async () => {
    const u = await adult(); const key = `${randomUUID()}:20310309T090000`;
    const take = async (when: string) => (await rows<{ id: string; claim: string; basis_at: Date }>("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, null, null)", [u, key, when]))[0];
    const finish = async (id: string, outcome: string, provider: string | null, claimed: string) =>
      (await rows<{ ok: boolean }>("select kwn_finish($1, $2, $3, $4, $5) as ok", [id, outcome, provider, at(0.03), claimed]))[0].ok;
    const state = async () => (await rows<{ state: string }>("select state from notice_sends where key = $1", [key]))[0].state;
    const slow = await take(NOW.toISOString()); const next = await take(at(0.02));
    expect([next.id, next.basis_at.toISOString()]).toEqual([slow.id, NOW.toISOString()]);
    expect(next.claim).not.toBe(slow.claim);
    expect(await finish(slow.id, "failed", null, slow.claim)).toBe(false);
    expect(await state()).toBe("claimed");
    const mail = pid("em");
    expect(await finish(slow.id, "sent", mail, slow.claim)).toBe(false);
    expect(await state()).toBe("claimed");
    // Kept as a late receipt, so its place in the day counts.
    expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [mail])).toHaveLength(1);
    expect((await rows<{ capped: boolean }>("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, 1, null)", [u, `${randomUUID()}:x`, at(0.04)]))[0].capped).toBe(true);
    expect(await finish(next.id, "sent", mail, next.claim)).toBe(true);
    expect(await state()).toBe("sent");
  });

  it("two runs at once can't go over the day's limit", async () => {
    // The local database is kept between runs.
    await rows("delete from notice_sends where claimed_at >= '2040-01-01'"); await rows("delete from notice_places where day >= '2040-01-01'"); const day = "2040-01-01T10:00:00.000Z"; const people = await Promise.all([1, 2, 3, 4, 5, 6].map(() => adult()));
    const clients = await Promise.all(people.map(() => stack.connect()));
    try {
      const got = await Promise.all(people.map((u, i) => clients[i].query("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, 2, null)", [u, `${randomUUID()}:x`, day])));
      expect(got.filter((r: { rows: { id: string | null }[] }) => r.rows[0].id)).toHaveLength(2);
      expect(got.filter((r: { rows: { capped: boolean }[] }) => r.rows[0].capped)).toHaveLength(4);
      // The next day has its own places.
      expect(await rows("select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, 2, null)", [people[0], `${randomUUID()}:x`, new Date(Date.parse(day) + DAY).toISOString()])).toMatchObject([{ capped: false }]);
    } finally { await Promise.all(clients.map((c: { end: () => Promise<void> }) => c.end())); }
  });

  it("a full day still lets a send that holds a place be tried again, and says which ones those are", async () => {
    await rows("delete from notice_sends where claimed_at >= '2040-01-01'"); await rows("delete from notice_places where day >= '2040-01-01'");
    const day = Date.UTC(2041, 0, 1, 10); const when = (mins: number) => new Date(day + mins * 60_000).toISOString();
    const u = await adult(); const key = `${randomUUID()}:x`;
    const take = async (k: string, mins: number) => (await rows<{ id: string | null; claim: string; capped: boolean }>(
      "select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, 1, null)", [u, k, when(mins)]))[0];
    const first = await take(key, 0);
    await rows("select kwn_finish($1, 'unknown', null, $2, $3)", [first.id, when(0), first.claim]);
    const ready = async (mins: number) => rows("select * from kwn_retry_keys($1, 15, 23)", [when(mins)]);
    expect(await ready(4)).toEqual([]);
    expect(await ready(6)).toEqual([{ kind: "acknowledgement", key }]);
    expect(await take(`${randomUUID()}:x`, 6)).toMatchObject({ id: null, capped: true });
    expect(await take(key, 6)).toMatchObject({ id: first.id, capped: false });
  });

  describe("the day's places at the provider (Astra roll-43 Q06 J01-7, Q03 J01-12)", () => {
    // Each test has a day of its own, with no other sends on it.
    const DAYS: Record<string, number> = { refuse: Date.UTC(2042, 0, 1, 10), midnight: Date.UTC(2043, 0, 1, 23, 50), words: Date.UTC(2044, 0, 1, 10), support: Date.UTC(2045, 0, 1, 10) };
    const day = async (name: string) => { const from = DAYS[name];
      const range = [new Date(from - DAY), new Date(from + 2 * DAY)];
      await rows("delete from notice_places where day between $1::date and $2::date", range); await rows("delete from notice_sends where claimed_at between $1 and $2", range);
      const when = (mins: number) => new Date(from + mins * 60_000).toISOString();
      const take = async (u: string, key: string, mins: number, cap: number | null = 1, words: string | null = null) => (await rows<{ id: string | null; claim: string; capped: boolean; placed: boolean }>(
        "select * from kwn_claim($1, 'acknowledgement', $2, $3, 15, 23, $4, $5)", [u, key, when(mins), cap, words]))[0];
      const finish = (c: { id: string | null; claim: string }, outcome: string, mins: number, provider: string | null = null) =>
        rows("select kwn_finish($1, $2, $3, $4, $5)", [c.id, outcome, provider, when(mins), c.claim]);
      const used = async (mins = 0) => (await rows<{ n: number }>("select count(*)::int as n from notice_places where day = ($1::timestamptz at time zone 'UTC')::date", [when(mins)]))[0].n;
      return { when, take, finish, used };
    };
    it("a refusal gives its place back, but not when an earlier try of the same request may have gone", async () => {
      const d = await day("refuse"); const u = await adult(); const [a, b] = [`${randomUUID()}:a`, `${randomUUID()}:b`];
      const first = await d.take(u, a, 0); expect(first.placed).toBe(true);
      expect(await d.take(u, b, 1)).toMatchObject({ id: null, capped: true });
      // The refused claim left nothing behind.
      expect(await rows("select 1 from notice_sends where key = $1", [b])).toHaveLength(0);
      await d.finish(first, "failed", 1); expect(await d.used()).toBe(0);
      const other = await d.take(u, b, 2); await d.finish(other, "unknown", 3);
      const again = await d.take(u, b, 9); expect(again).toMatchObject({ id: other.id, placed: false });
      await d.finish(again, "failed", 10); expect(await d.used()).toBe(1);
      expect(await d.take(u, a, 30)).toMatchObject({ capped: true });
    });
    it("a retry after midnight takes a place in the new day too", async () => {
      const d = await day("midnight"); const u = await adult(); const key = `${randomUUID()}:a`;
      await d.finish(await d.take(u, key, 0), "unknown", 1);
      expect(await d.take(u, key, 20)).toMatchObject({ placed: true });
      expect([await d.used(0), await d.used(20)]).toEqual([1, 1]);
    });
    it("new words take a place of their own, and never go over the limit", async () => {
      const d = await day("words"); const u = await adult(); const key = `${randomUUID()}:a`;
      await d.finish(await d.take(u, key, 0, 2), "unknown", 1);
      const again = await d.take(u, key, 7, 2); expect(again.placed).toBe(false);
      const reword = async (mins: number, cap: number) => (await rows<{ ok: string }>("select kwn_reword($1, $2, $3, $4, $5) as ok", [again.id, again.claim, d.when(mins), cap, "a".repeat(64)]))[0].ok;
      expect(await reword(7, 1)).toBe("capped"); expect(await d.used()).toBe(1);
      expect(await reword(7, 2)).toBe("moved"); expect(await d.used()).toBe(2);
      // The new request was refused. The first may still have gone.
      await d.finish(again, "failed", 8); expect(await d.used()).toBe(1);
    });
    it("support's own emails have only a few places, and never take a member's (Astra roll-80 Q04 J01-3)", async () => {
      const d = await day("support"); const u = await adult();
      const ask = async (request: string) => (await rows<{ ok: boolean }>("select kwn_support_place($1, $2, 2) as ok", [request, d.when(0)]))[0].ok;
      expect([await ask("a"), await ask("a"), await ask("b"), await ask("c")]).toEqual([true, true, true, false]);
      const mine = await d.take(u, `${randomUUID()}:a`, 1, 1); expect(mine).toMatchObject({ capped: false });
      expect(await rows("select kwn_reword($1, $2, $3, 2, $4) as ok", [mine.id, mine.claim, d.when(2), "a".repeat(64)])).toEqual([{ ok: "moved" }]);
      expect(await d.take(u, `${randomUUID()}:b`, 3, 2)).toMatchObject({ capped: true });
    });
  });

  it("only the listed kinds are ever treated as required, and an optional one is dropped once it's no longer wanted (Astra roll-43 Q06 J01-4)", async () => {
    const all = (await rows<{ def: string }>("select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'notice_sends_kind_check'"))[0].def.match(/'[a-z_]+'/g)!.map((k) => k.slice(1, -1));
    const required = (await rows<{ kind: string }>("select k as kind from unnest($1::text[]) k where kwn_required(k)", [all])).map((r) => r.kind).sort();
    expect(required).toEqual(["acknowledgement", "cooling_off", "gift_confirmation", "purchase_confirmation", "renewal_early", "renewal_late", "renewal_monthly"]);
    const u = await adult(); const renewed = at(-1); const sub = await subscription(u, { status: "past_due", renewsInDays: -1 });
    await rows("update billing_subscriptions set current_period_end = $2, status_at = $3 where id = $1", [sub, at(364), NOW.toISOString()]);
    const list = () => rows<{ user_id: string; key: string }>("select * from kwn_due_payment_failed($1)", [NOW.toISOString()]);
    const [row] = mine(await list(), u); expect(row.key).toContain(sub); expect(renewed).toBeTruthy();
    // Paid between the list and the claim.
    await rows("update billing_subscriptions set status = 'active' where id = $1", [sub]);
    expect(await claim(u, "payment_failed", row.key)).toBeNull();
    await rows("update billing_subscriptions set status = 'past_due' where id = $1", [sub]);
    expect(await claim(u, "payment_failed", row.key)).toMatch(/-/);
    // Not a choice anyone can have made here: the yearly file hasn't been applied.
    expect(await claim(u, "recheck", `${u}:y1`)).toBeNull();
  });

  it("a gift cancelled after the list was read gets no email about its code (Astra roll-43 Q06 J01-4)", async () => {
    const u = await adult();
    const [i] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select $1, auth_subject, 'gift', 'price_gift', 9900, now(), now() + interval '365 days', $2, $3, $4 from users where id = $1 returning id`, [u, pid("cs_test"), at(-0.01), pid("pi")]);
    await rows("insert into kws_gifts(intent_id, payment_until, refund_until) values ($1, $2, $2) on conflict do nothing", [i.id, at(15)]);
    await rows("update kws_gifts set refund_requested_at = $2 where intent_id = $1", [i.id, at(-0.005)]);
    expect(await claim(u, "gift_confirmation", i.id)).toBeNull();
    await rows("update kws_gifts set refund_requested_at = null where intent_id = $1", [i.id]);
    expect(await claim(u, "gift_confirmation", i.id)).toMatch(/-/);
  });

  it("records an accepted email from the provider's own event when the run could not (Astra roll-44 Q02 J01-5)", async () => {
    const ms = Date.parse(NOW.toISOString()); const accepted = (send: string, basis: number, mail: string) =>
      rows<{ ok: boolean }>("select kwn_accepted($1, $2, $3, $4) as ok", [send, basis, mail, at(0.01)]);
    for (const outcome of ["never written", "unknown"]) {
      const u = await adult(); const key = `${randomUUID()}:a`; const send = (await claim(u, "acknowledgement", key))!; const mail = pid("em");
      if (outcome === "unknown") await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [send, NOW.toISOString()]);
      expect(await accepted(send, ms, mail)).toEqual([{ ok: true }]);
      await rows("select kwn_delivery_event($1, 'delivered', $2)", [mail, at(0.01)]);
      const row = () => rows("select state, provider_id, delivered_at from notice_sends where id = $1", [send]);
      expect(await row()).toEqual([{ state: "sent", provider_id: mail, delivered_at: new Date(at(0.01)) }]);
      // Told again, or by the run itself afterwards, it changes nothing.
      expect(await accepted(send, ms, mail)).toEqual([{ ok: true }]);
      expect(await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM}) as ok`, [send, mail, at(0.02)])).toEqual([{ ok: true }]);
      expect(await row()).toMatchObject([{ state: "sent", provider_id: mail }]);
    }
    // An older request than the one the send is on now did go too. It and what became of it are recorded, and the newer one is
    // left as it is (Astra roll-80 Q04 J01-1). One for a send that has gone is nothing.
    const u = await adult(); const send = (await claim(u, "acknowledgement", `${randomUUID()}:a`))!; const old = pid("em");
    const now = () => rows("select state, provider_id, basis_at, delivered_at from notice_sends where id = $1", [send]);
    await rows("insert into notice_late_receipts(provider_id, send_id, accepted_at) values ($1, $2, $3)", [old, send, NOW.toISOString()]);
    await rows("select kwn_delivery_event($1, 'sent', $2)", [old, at(0.009)]);
    expect(await accepted(send, ms - 1000, old)).toEqual([{ ok: true }]);
    expect(await now()).toEqual([{ state: "claimed", provider_id: null, basis_at: NOW, delivered_at: null }]);
    await rows("select kwn_delivery_event($1, 'delivered', $2)", [old, at(0.01)]);
    expect(await now()).toEqual([{ state: "claimed", provider_id: null, basis_at: NOW, delivered_at: new Date(at(0.01)) }]);
    expect(await rows("select send_id, basis_at, dispatched_at, delivered_at from notice_deliveries where provider_id = $1", [old]))
      .toEqual([{ send_id: send, basis_at: new Date(ms - 1000), dispatched_at: new Date(at(0.009)), delivered_at: new Date(at(0.01)) }]);
    expect(await rows("select 1 from notice_late_receipts where provider_id = $1", [old])).toEqual([]);
    expect(await rows("select 1 from notice_events_waiting where provider_id = $1", [old])).toEqual([]);
    // One that bounced never fails the newer request.
    const other = (await claim(u, "acknowledgement", `${randomUUID()}:a`))!; const bounced = pid("em");
    await accepted(other, ms - 1000, bounced); await rows("select kwn_delivery_event($1, 'bounced', $2)", [bounced, at(0.01)]);
    expect(await rows("select state from notice_sends where id = $1", [other])).toEqual([{ state: "claimed" }]);
    expect(await accepted(randomUUID(), ms, pid("em"))).toEqual([{ ok: false }]);
  });

  it("says which sends can't be taken yet, by the same rule as the claim", async () => {
    const u = await adult(); const [fresh, trying, refused] = ["a", "b", "c"].map((k) => `${randomUUID()}:${k}`);
    await claim(u, "acknowledgement", trying);
    await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [await claim(u, "acknowledgement", refused), NOW.toISOString()]);
    const notReady = async (when: string) => (await rows<{ key: string }>("select key from kwn_not_ready($1, $2, $3, 15, 23)",
      [Array(3).fill("acknowledgement"), [fresh, trying, refused], when])).map((r) => r.key).sort();
    expect(await notReady(at(0.001))).toEqual([trying, refused].sort());
    expect(await notReady(at(0.005))).toEqual([trying]);
    expect(await notReady(at(0.02))).toEqual([]);
  });

  it("keeps a fingerprint of the words each key was used for, and moves both together", async () => {
    const u = await adult(); const key = `${await subscription(u, { renewsInDays: 300 })}:20310309T090000`; const [a, b] = ["a".repeat(64), "b".repeat(64)];
    const take = async (when: string, words: string) => (await rows<{ id: string; claim: string; basis_at: Date; words: string }>(
      "select * from kwn_claim($1, 'cooling_off', $2, $3, 15, 23, null, $4)", [u, key, when, words]))[0];
    const first = await take(NOW.toISOString(), a);
    expect(first).toMatchObject({ basis_at: NOW, words: a });
    await rows("select kwn_finish($1, 'unknown', null, $2, $3)", [first.id, NOW.toISOString(), first.claim]);
    const again = await take(at(0.1), b);
    expect(again).toMatchObject({ basis_at: NOW, words: a });
    const reword = async (claimed: string) => (await rows<{ ok: string }>("select kwn_reword($1, $2, $3, null, $4) as ok", [first.id, claimed, at(0.1), b]))[0].ok;
    expect(await reword(first.claim)).toBe("lost");
    expect(await reword(again.claim)).toBe("moved");
    await rows("select kwn_finish($1, 'unknown', null, $2, $3)", [first.id, at(0.1), again.claim]);
    expect(await take(at(0.2), a)).toMatchObject({ basis_at: new Date(at(0.1)), words: b });
    await expect(rows("update notice_sends set words = 'Dear parent' where id = $1", [first.id])).rejects.toThrow(/words/);
  });

  it("a refund record knows the day the membership ended and whether later payments go back too", async () => {
    // Requests are dated now, so this one uses real days.
    const day = (days: number) => new Date(asked.getTime() + days * DAY).toISOString(); const asked = new Date();
    const u = await adult(); const sub = await subscription(u, { renewsInDays: 30, plan: "family-month" });
    const pay = (paidAt: string, end: string) => rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id,
      amount_pence, currency, renewal, paid_at, period_end) values ($1,$2,$3,1100,'GBP',true,$4,$5) returning invoice_id`, [pid("in"), sub, pid("pi"), paidAt, end]);
    const [first] = await pay(day(-1), day(29));
    const [ack] = await rows<{ key: string }>("select key from kwn_request_cancellation($1, $2, 'refund', 'account', $3, $4, null, true)", [u, sub, asked.toISOString(), first.invoice_id]);
    const facts = async () => (await rows("select ended_on, upgrade, family_end, family_kept, later_payments from kwn_due_acks($1, $2)", [asked.toISOString(), ack.key]))[0];
    expect(await facts()).toEqual({ ended_on: asked, upgrade: false, family_end: null, family_kept: null, later_payments: false });
    await pay(day(-0.4), day(60));
    // Already over when they asked: the earlier day is the one that counts.
    await rows("update billing_subscriptions set ended_at = $2 where id = $1", [sub, day(-0.5)]);
    expect(await facts()).toMatchObject({ ended_on: new Date(day(-0.5)), later_payments: true });
  });

  it("a bounced required notice is sent again; an accepted one with no delivery in 24 hours is too", async () => {
    const u = await adult(); const sub = await subscription(u, { status: "active", renewsInDays: 360 });
    const [p] = await rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence,
      currency, renewal, paid_at, period_end) values ($1, $2, $3, 9900, 'GBP', false, $4, $5) returning invoice_id`,
      [pid("in"), sub, pid("pi"), at(-0.5), at(360)]);
    const due = async (when = NOW.toISOString()) =>
      mine(await rows<{ user_id: string; key: string }>("select * from kwn_due_confirmations($1)", [when]), u);
    const first = pid("em");
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [await claim(u, "purchase_confirmation", p.invoice_id), NOW.toISOString(), first]);
    expect(await due()).toHaveLength(0);
    const dispatch = async () => (await rows<{ dispatched_at: Date | null }>(
      "select dispatched_at from kwn_payment_dates where invoice_id=$1", [p.invoice_id]))[0].dispatched_at;
    expect(await dispatch()).toBeNull();
    await rows("select kwn_delivery_event($1,'sent',$2)", [first, NOW.toISOString()]);
    expect(await dispatch()).toEqual(NOW);
    // Bounced: due again, and claimable after the usual pause.
    expect((await rows<{ ok: boolean }>("select kwn_delivery_event($1, 'bounced', $2) as ok", [first, at(0.001)]))[0].ok).toBe(true);
    expect(await due(at(0.002))).toHaveLength(1);
    expect(await dispatch()).toBeNull();
    const second = pid("em");
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [await claim(u, "purchase_confirmation", p.invoice_id, at(0.01)), at(0.01), second]);
    // A dispatch on a different UK day cannot prove a correctly dated correction.
    await rows("select kwn_delivery_event($1,'sent',$2)", [second, at(1.01)]);
    expect(await dispatch()).toBeNull();
    // Accepted, then no delivery for 24 hours: due again and claimable.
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
      currency, renewal, paid_at, period_end) values ($1, $2, $3, 9900, 'GBP', false, $4, $5) returning invoice_id`,
      [pid("in"), subV, pid("pi"), at(-0.5), at(360)]);
    const fast = pid("em"); const c = await claim(v, "purchase_confirmation", q.invoice_id);
    expect((await rows<{ ok: boolean }>("select kwn_delivery_event($1, 'delivered', $2) as ok", [fast, at(0.0001)]))[0].ok).toBe(false);
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [c, at(0.0002), fast]);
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
    expect(await claim(u, "acknowledgement", `${u}:R1`)).not.toBeNull();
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
      values ($1, $2, $3, 9900, 'GBP', $4, $5, $6, $7, $8) returning invoice_id`,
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
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [c, NOW.toISOString(), accepted]);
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
      refunded, refunded_at) values ($1, $2, $3, 9900, 'GBP', false, $4, $5, true, $4)`, [pid("in"), subV, pid("pi"), at(-1), at(360)]);
    expect((await due(v)).map((r) => [r.refunded, r.start_wording])).toEqual([[true, null]]);
  });

  it("access opens only once the confirmation is given: the email sent, or the buyer's saved copy (CCR reg 16(4)(b))", async () => {
    const win = async (who: string) => rows<{ access_starts: Date }>("select * from kws_access_window($1)", [who]);
    const waiting = async (who: string) => rows<{ invoice_id: string }>("select * from kwn_waiting_confirmation($1)", [who]);
    const paid = async (who: string, withRequest = true) => {
      const sub = await subscription(who, { status: "active", renewsInDays: 360, startsInDays: 0 });
      const [p] = await rows<{ invoice_id: string }>(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence,
        currency, renewal, paid_at, period_end) values ($1, $2, $3, 9900, 'GBP', false, $4, $5) returning invoice_id`,
        [pid("in"), sub, pid("pi"), NOW.toISOString(), at(360)]);
      if (withRequest) await rows(`insert into kws_start_requests(intent_id, requested_at, wording)
        select intent_id, $2, '2027-01-01.1' from billing_subscriptions where id = $1`, [sub, at(-0.001)]);
      return p.invoice_id;
    };
    const byEmail = await adult(); const inv1 = await paid(byEmail);
    expect(await win(byEmail)).toHaveLength(0);
    expect((await waiting(byEmail)).map((r) => r.invoice_id)).toEqual([inv1]);
    const c = await claim(byEmail, "purchase_confirmation", inv1);
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [c, NOW.toISOString()]);
    expect(await win(byEmail)).toHaveLength(0);
    const accepted = pid("em");
    await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [await claim(byEmail, "purchase_confirmation", inv1, at(0.01)), at(0.01), accepted]);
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
    // Saying it is saved counts only after a download, and a download alone opens nothing: it can break off.
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(false);
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_downloaded($1, $2, $3) as ok", [other, inv2, NOW.toISOString()]))[0].ok).toBe(false);
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_downloaded($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(true);
    expect(await win(bySaving)).toHaveLength(0);
    expect(await waiting(bySaving)).toHaveLength(1);
    expect((await rows<{ cancel_info_at: Date | null }>("select cancel_info_at from billing_payments where invoice_id = $1", [inv2]))[0].cancel_info_at).toBeNull();
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(true);
    expect((await rows<{ ok: boolean }>("select kwn_confirmation_saved($1, $2, $3) as ok", [bySaving, inv2, NOW.toISOString()]))[0].ok).toBe(true);
    expect(await win(bySaving)).toHaveLength(1);
    expect((await rows<{ cancel_info_at: Date | null }>("select cancel_info_at from billing_payments where invoice_id = $1", [inv2]))[0]
      .cancel_info_at).not.toBeNull();
    // No start-straight-away request on file before the payment: nothing opens, even with the confirmation given.
    const noRequest = await adult(); const inv3 = await paid(noRequest, false);
    await rows("select kwn_confirmation_downloaded($1, $2, $3)", [noRequest, inv3, NOW.toISOString()]);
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

  it("a Family member who paid on 11 Dec 2026 gets both reminders in Nov and Dec 2027, marked as made before the DMCC rules", async () => {
    const u = await adult();
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [u, pid("cs_test")]);
    const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
      access_starts, current_period_end, status_at) values ($1, $2, $3, 'family-year', 'trialing', '2026-12-11T15:30:00Z', '2027-12-11T15:30:00Z',
      '2026-12-11T15:30:00Z') returning id`, [u, intent.id, pid("sub")]);
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', false, '2026-12-11T15:30:00Z', '2027-12-11T15:30:00Z')`, [pid("in"), sub.id, pid("pi")]);
    const dueAt = async (when: string) => mine(await rows<{ user_id: string; kind: string; contract_made: Date }>(
      "select * from kwn_due_renewals($1)", [when]), u);
    // The daily run at 08:00 UK: the reminder goes on the promised UK day, not the day after.
    expect(await dueAt("2027-11-10T23:59:00Z")).toHaveLength(0);
    const early = await dueAt("2027-11-11T08:00:00Z");
    expect(early.map((r) => r.kind)).toEqual(["renewal_early"]);
    expect(early[0].contract_made.toISOString()).toBe("2026-12-11T15:30:00.000Z");
    expect((await dueAt("2027-12-04T08:00:00Z")).map((r) => r.kind)).toEqual(["renewal_late"]);
  });

  it("keeps formation and the matching start request through delayed capture, dispatch and delivery", async () => {
    const user = await adult();
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [user, pid("cs_test")]);
    const order = "2026-12-31T23:59:58.000Z"; const provider = pid("sub");
    const bind = (made: string) => rows<{ id: string }>(`select * from kws_bind_subscription($1,$2,'family-year',
      '2027-01-01 00:05Z','2028-01-01 00:05Z','2027-01-01 00:06Z',$3)`, [intent.id, provider, made]);
    const [{ id }] = await bind(order);
    expect((await bind(order))[0].id).toBe(id);
    await expect(bind("2027-01-01T00:00:00Z")).rejects.toThrow(/conflict/);
    await rows(`insert into kws_start_requests(intent_id, requested_at, wording) values
      ($1,'2026-12-31 23:58Z','2026-12-11.2'), ($1,'2027-01-01 00:01Z','2027-01-01.1')`, [intent.id]);
    const invoice = pid("in");
    await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
      values ($1, $2, $3, 9900, 'GBP', false, '2027-01-01 00:05Z', '2028-01-01 00:05Z')`, [invoice, id, pid("pi")]);
    const copy = async () => (await rows<{ contract_made: Date; start_wording: string; dispatched_at: Date | null; cancel_info_at: Date | null }>(
      "select * from kwn_purchase_copy($1,null)", [user]))[0];
    expect(await copy()).toMatchObject({ contract_made: new Date(order), start_wording: "2026-12-11.2" });
    const when = "2027-12-31T23:40:00Z"; const mail = pid("em");
    const send = await claim(user, "purchase_confirmation", invoice, when);
    await rows("select kwn_delivery_event($1,'sent',$2)", [mail, when]);
    await rows(`select kwn_finish($1, 'sent', $2, $3, ${OWN_CLAIM})`, [send, mail, when]);
    expect(await copy()).toMatchObject({ dispatched_at: new Date(when), cancel_info_at: null });
    expect(await rows("select * from kws_access_window($1)", [user])).toHaveLength(0);
    const arrived = "2028-01-01T00:02:00Z";
    await rows("select kwn_delivery_event($1,'delivered',$2)", [mail, arrived]);
    expect(await copy()).toMatchObject({ dispatched_at: new Date(when), cancel_info_at: new Date(arrived) });
    expect(await rows("select * from kws_access_window($1)", [user])).toHaveLength(1);
  });

  it("is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const table of ["kwn_payment_dates", "notice_choices", "notice_sends", "notice_deliveries", "notice_events_waiting", "notice_late_receipts", "notice_acknowledgements", "notice_missed", "notice_renewals"]) {
        const [grant] = await rows<{ ok: boolean }>("select has_table_privilege($1, $2, 'select') as ok", [role, table]);
        expect(grant.ok).toBe(false);
      }
      for (const sig of ["kwn_dispatch(text,text)", "kws_bind_subscription(uuid,text,text,timestamptz,timestamptz,timestamptz,timestamptz)", "kwn_renewal_support(timestamptz,integer)", "kwn_due_renewals(timestamptz)", "kwn_reminder_days(text,timestamptz)", "kwn_monthly_renewal(timestamptz,integer)", "kwn_missed_right_ends(timestamptz)", "kwn_rebuild_renewals()", "kwn_note_info_duty(text,boolean,timestamptz)", "kwn_settle_missed(text,text,text,text,timestamptz,timestamptz)", "kwn_membership_until(uuid,timestamptz)", "kwn_note_missed(timestamptz,integer)", "kwn_missed_alerted(timestamptz,text[])", "kwn_renewal_number(timestamptz,timestamptz)",
        "kwn_renewal_key(uuid,timestamptz)", "kwn_monthly_reminder_needed(uuid,timestamptz)", "kwn_due_confirmations(timestamptz)", "kwn_contract_made(uuid)",
        "kwn_request_cancellation(uuid,uuid,text,text,timestamptz,text,text,boolean)", "kwn_cancellation_work(timestamptz)",
        "kwn_complete_cancellation(text,timestamptz,boolean)", "kwn_resume(uuid,uuid,uuid)",
        "kwn_claim_renewal(uuid,uuid,text)", "kwn_release_renewal(uuid,uuid)",
        "kwn_record_ack(uuid,uuid,text,timestamptz,boolean,text,bigint)", "kwn_due_acks(timestamptz,text,text)", "kwn_note_outcome(text,boolean)",
        "kwn_waiting_confirmation(uuid)", "kwn_confirmation_saved(uuid,text,timestamptz)", "kwn_confirmation_given(text)", "kwn_confirmation_downloaded(uuid,text,timestamptz)", "kwn_due_payment_failed(timestamptz)",
        "kwn_last_reminder_renewal(timestamptz,timestamptz)", "kwn_period_edges(uuid)", "kwn_claim(uuid,text,text,timestamptz,integer,integer,integer,text)", "kwn_reword(uuid,uuid,timestamptz,integer,text)", "kwn_retry_keys(timestamptz,integer,integer)", "kwn_finish(uuid,text,text,timestamptz,uuid)",
        "kwn_purchase_copy(uuid,text)", "kwn_start_request(uuid,timestamptz)", "kwn_delivery_event(text,text,timestamptz)",
        "kwn_notice_done(text,text,timestamptz)"]) {
        const [fn] = await rows<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, sig]);
        expect(fn.ok).toBe(false);
      }
    }
  });

  it("queues before billing, deduplicates retries and monitors delivery independently of completion", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 30 });
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const sent = new Date(Date.now() - DAY).toISOString();
    const args = { adult: user, sub, kind: "cancel", channel: "post", sent_at: sent, evidence: "case-123", invoice: null, allow_new: true };
    const record = (changes = {}) => db.rpc("kwn_request_cancellation", { ...args, ...changes });
    for (const changes of [{ adult: await adult() }, { evidence: null }, { channel: "sms" },
      { sent_at: new Date(Date.now() + DAY).toISOString() }, { kind: "refund", invoice: "in_elsewhere" }])
      expect((await record(changes)).data).toEqual([]);
    const { data, error } = await record();
    expect(error).toBeNull();
    const key = data[0].key;
    expect(new Date(data[0].notified_at).toISOString()).toBe(sent);
    expect((await record({ sent_at: new Date().toISOString() })).data).toEqual(data);
    const due = () => db.rpc("kwn_due_acks", { at: new Date().toISOString(), only_key: key });
    expect((await due()).data).toHaveLength(1);
    const work = async () => (await db.rpc("kwn_cancellation_work", { at: new Date(Date.now() + DAY).toISOString() }))
      .data.find((r: { key: string }) => r.key === key);
    expect(await work()).toMatchObject({ channel: "post", billing_pending: true });
    expect((await db.rpc("kwn_resume", { adult: user, sub, claim_id: randomUUID() })).data).toBe(false);
    const id = await claim(user, "acknowledgement", key, sent);
    await rows(`select kwn_finish($1, 'unknown', null, $2, ${OWN_CLAIM})`, [id, sent]);
    expect(await work()).toMatchObject({ ack_state: "unknown" });
    expect((await due()).data).toHaveLength(1);
    expect((await db.rpc("kwn_complete_cancellation", { request_key: key, live_end: at(29), unpaid: true })).data).toBe(true);
    expect(await work()).toMatchObject({ billing_pending: false, ack_state: "unknown" });
    expect((await due()).data[0].past_due).toBe(false); // never rewrite a possibly sent email
    await sendAndDeliver(await claim(user, "acknowledgement", key, new Date().toISOString()), new Date().toISOString());
    expect(await work()).toMatchObject({ check_end: true, ack_state: "delivered" });
    await rows("update notice_acknowledgements set check_end=false where key=$1", [key]);
    expect(await work()).toBeUndefined();
    expect((await db.rpc("kwn_resume", { adult: user, sub, claim_id: randomUUID() })).data).toBe(true);
    expect((await record({ channel: "email", evidence: "case-124", sent_at: new Date().toISOString() })).data[0].key).not.toBe(key);
    await rows("delete from notice_acknowledgements where user_id=$1", [user]);
  });

  it("serialises renewal changes and rejects stale work even after a new cancellation", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 30 });
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const record = async () => (await db.rpc("kwn_request_cancellation", { adult: user, sub, kind: "cancel",
      channel: "account", sent_at: new Date().toISOString(), evidence: null, invoice: null, allow_new: true })).data[0].key;
    const acquire = (request_key: string, claim_id: string) => db.rpc("kwn_claim_renewal", { sub, request_key, claim_id });
    const release = (claim_id: string) => db.rpc("kwn_release_renewal", { sub, claim_id });
    const resume = (claim_id: string) => db.rpc("kwn_resume", { adult: user, sub, claim_id });
    const key = await record();
    const first = randomUUID(), undo = randomUUID(), next = randomUUID();
    expect((await acquire(key, first)).data).toBe(true);
    expect((await db.rpc("kwn_complete_cancellation", { request_key: key, live_end: at(30), unpaid: false })).data).toBe(true);
    expect((await resume(undo)).data).toBe(false);
    expect((await release(first)).data).toBe(true);
    expect((await resume(undo)).data).toBe(true);
    const newKey = await record();
    expect(newKey).not.toBe(key);
    expect((await release(first)).data).toBe(false);
    expect(await acquire(newKey, next)).toMatchObject({ data: null, error: null });
    expect((await release(undo)).data).toBe(true);
    expect((await acquire(key, first)).data).toBe(false);
    expect((await acquire(newKey, next)).data).toBe(true);
    await rows("update billing_subscriptions set renewal_claimed_at=now()-interval '1 hour' where id=$1", [sub]);
    expect((await acquire(newKey, first)).data).toBe(true);
    expect((await release(next)).data).toBe(false);
    expect((await release(first)).data).toBe(true);
    // A withdrawn request must stay out of recovery even without a completion timestamp.
    await rows("update notice_acknowledgements set resumed_at=now() where key=$1", [newKey]);
    expect((await acquire(newKey, next)).data).toBe(false);
    await rows("delete from notice_acknowledgements where user_id=$1", [user]);
  });

  it("keeps the original period end and flags a renewal even when no acknowledgement was attempted", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 1, status: "active" });
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const { data } = await db.rpc("kwn_request_cancellation", { adult: user, sub, kind: "cancel", channel: "account",
      sent_at: new Date().toISOString(), evidence: null, invoice: null, allow_new: true });
    const key = data[0].key;
    await rows("update billing_subscriptions set current_period_end=$2 where id=$1", [sub, at(366)]);
    expect(await rows("select 1 from notice_sends where key=$1", [key])).toEqual([]);
    expect((await db.rpc("kwn_complete_cancellation", { request_key: key, live_end: at(366), unpaid: false })).data).toBe(true);
    const { data: due } = await db.rpc("kwn_due_acks", { at: at(2), only_key: key });
    expect(new Date(due[0].ends_at).toISOString()).toBe(at(1));
    const { data: work } = await db.rpc("kwn_cancellation_work", { at: at(2) });
    expect(work).toContainEqual(expect.objectContaining({ key, check_end: true, billing_pending: false, ack_state: "queued" }));
    await rows("delete from notice_acknowledgements where user_id=$1", [user]);
  });

  it("uses sending evidence for a late-read renewal stop and keeps the refund job after email delivery", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 30 });
    const invoice = pid("in");
    const sent = new Date(Date.now() - 3 * DAY).toISOString();
    const end = new Date(Date.now() - DAY).toISOString();
    await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      values ($1,$2,$3,7900,'GBP',false,now()-interval '10 days',$4)`, [invoice, sub, pid("pi"), end]);
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const args = { adult: user, sub, channel: "email", sent_at: sent, allow_new: true };
    const { data: stop } = await db.rpc("kwn_request_cancellation", { ...args, kind: "cancel", evidence: "case-a", invoice: null });
    const { data: notice } = await db.rpc("kwn_due_acks", { at: new Date().toISOString(), only_key: stop[0].key });
    expect(new Date(notice[0].ends_at).toISOString()).toBe(end);
    const refund = { ...args, invoice, kind: "refund", evidence: "case-b" };
    expect((await db.rpc("kwn_request_cancellation", { ...refund, allow_new: false })).data).toEqual([]);
    const { data } = await db.rpc("kwn_request_cancellation", refund);
    const key = data[0].key;
    expect((await db.rpc("kwn_request_cancellation", { ...refund, sent_at: new Date().toISOString(), allow_new: false })).data).toEqual(data);
    const { data: due } = await db.rpc("kwn_due_acks", { at: new Date().toISOString(), only_key: key });
    expect(new Date(due[0].ends_at).toISOString()).toBe(sent);
    expect(due[0].amount_pence).toBe(7900);
    const now = new Date().toISOString();
    await sendAndDeliver(await claim(user, "acknowledgement", key, now), now);
    const { data: outstanding } = await db.rpc("kwn_cancellation_work", { at: now });
    expect(outstanding).toContainEqual(expect.objectContaining({ key, billing_pending: true, ack_state: "delivered" }));
    expect(outstanding).toContainEqual(expect.objectContaining({ key: stop[0].key, check_end: true }));
    await rows("delete from notice_acknowledgements where user_id=$1", [user]);
  });

  it("records each action once, survives overlapping runs and retries, and erases the record with the adult", async () => {
    const user = await adult();
    const sub = await subscription(user, { renewsInDays: 30, plan: "family-month" });
    const invoice = pid("in");
    await rows(`insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      values ($1,$2,$3,$4,'GBP',true,$5,$6)`, [invoice, sub, pid("pi"), expectedPence("family-month"), at(-1), at(30)]);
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
    expect(sent[2].text).toContain(gbpPence(expectedPence("family-month")));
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
    vi.useFakeTimers({ now: jobNow, toFake: ["Date"] }); onTestFinished(() => { vi.useRealTimers(); }); // Claims read the clock.
    const jobAt = (days: number) => new Date(jobNow.getTime() + days * DAY).toISOString();
    const u = await adult();
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '1 year', $2
      from users where id = $1 returning id`, [u, pid("cs_test")]);
    await rows(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status, access_starts, current_period_end,
      status_at) values ($1, $2, $3, 'family-year', 'trialing', $4, $5, $4)`, [u, intent.id, pid("sub"), jobAt(-300), jobAt(6)]);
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
