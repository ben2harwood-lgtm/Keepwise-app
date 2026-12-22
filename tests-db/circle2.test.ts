// KW-CIRCLE2: Circle phase 2 in the real database (supabase/migrations/kw_circle.sql).
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { KEYS } from "../scripts/local-stack/config.mjs";
import type { startStack } from "../scripts/local-stack/stack.mjs";
import { preparePlan } from "../lib/circle/plan";
import { sendDrillReminders, stopCircleReminders } from "../lib/circle/reminders";
import { DEFAULT_DAILY_CAP, remainingBudget } from "../lib/notices/job";
import { SendFailed, type EmailSender } from "../lib/notices/provider";

let stack: Awaited<ReturnType<typeof startStack>>;
beforeAll(async () => {
  vi.stubEnv("CIRCLE_TEST_ADULTS", "adult@example.test");
  // The stand-in reads the Circle RPC allow-list at import time.
  const { startStack } = await import("../scripts/local-stack/stack.mjs");
  const pgPort = await new Promise<number>((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "circle2"), pgPort,
    apiPort: 0, appUrl: "http://localhost:3997", reset: true });
});
afterAll(async () => { vi.unstubAllEnvs(); await stack?.stop(); });

type View = Record<string, unknown> & { status: string };
const digest = () => randomBytes(32).toString("hex");
const ukToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
const ukDay = (days: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" })
  .format(new Date(Date.now() + days * 86_400_000));

async function adult(paying = false) {
  const subject = randomUUID();
  const email = subject + "@example.test";
  const { rows: [user] } = await stack.sql("insert into users(email,auth_subject) values ($1,$2) returning id", [email, subject]);
  if (paying) {
    // An open own window, including the confirmation and start request required by kws_subscription_window.
    await stack.sql(`with i as (
      insert into billing_intents(user_id,auth_subject,tier,plan,price_id,amount_pence,period_start,period_end,session_id,paid_at,payment_id)
      select id,auth_subject,'system','family-year','price_madeup',9900,now()-interval '20 days',
        now()-interval '20 days'+interval '1 year','cs_test_' || replace(id::text,'-',''),now()-interval '20 days','pi_' || replace(id::text,'-','')
      from users where id=$1 returning *
    ), s as (
      insert into billing_subscriptions(user_id,intent_id,provider_subscription,plan,status,access_starts,current_period_end,status_at)
      select user_id,id,'sub_' || replace(id::text,'-',''),plan,'active',period_start,period_end,now() from i returning *
    ), p as (
      insert into billing_payments(invoice_id,subscription_id,payment_id,amount_pence,currency,renewal,paid_at,period_end)
      select 'in_' || replace(s.id::text,'-',''),s.id,i.payment_id,9900,'GBP',false,i.paid_at,i.period_end from i,s returning *
    ), r as (
      insert into kws_start_requests(intent_id,requested_at,wording)
      select id,paid_at-interval '1 minute',case when (paid_at at time zone 'Europe/London')::date < date '2027-01-01'
        then '2026-12-11.2' else '2027-01-01.1' end from i
    ) insert into notice_sends(user_id,kind,key,state,attempts,claimed_at,first_claimed_at,sent_at,provider_id)
      select $1,'purchase_confirmation_copy',invoice_id,'sent',1,now(),now(),now(),'test' from p`, [user.id]);
  }
  return { id: user.id as string, subject, email };
}
// A natural expiry ends at the paid invoice boundary. Move both together to exercise grace.
async function expirePeriod(payer: string, ago = "1 hour") {
  await stack.sql(`with ended as (
    update billing_subscriptions set ended_at=now()-$2::interval,current_period_end=now()-$2::interval,status='canceled'
    where user_id=$1 returning id, ended_at
  ) update billing_payments p set period_end=e.ended_at from ended e where p.subscription_id=e.id`, [payer, ago]);
}
async function call(actor: string, action: string, args: Record<string, unknown> = {}): Promise<View> {
  return (await stack.sql("select kw_circle2($1,$2,$3) as result", [actor, action, args])).rows[0].result;
}
/** A payer with a Circle, plus adults who joined by their own consent, one per listed household. */
async function circle(households: number[] = [2]) {
  const payer = await adult(true);
  expect(await call(payer.id, "create")).toMatchObject({ status: "member", role: "payer", seat: 1, household: 1, adults: 1 });
  const members = [];
  for (const household of households) {
    const hash = digest(), who = await adult();
    const invited = await call(payer.id, "invite", { hash, household: String(household) });
    expect(invited.invited).toEqual(expect.any(Number));
    expect(await call(who.id, "accept", { hash })).toMatchObject({ status: "member", role: "adult", household });
    members.push({ ...who, seat: invited.invited as number });
  }
  return { payer, members };
}
const rowsFor = async (user: string) => (await stack.sql(`select
  (select count(*) from kw_circle2_members where member=$1)::int as members,
  (select count(*) from kw_circle2_drills where member=$1)::int as drills,
  (select count(*) from kw_circle2_checkins where member=$1)::int as checkins`, [user])).rows[0];

describe("Circle phase 2 database", () => {
  it("applies the migration twice without change (idempotent)", async () => {
    const before = (await stack.sql("select count(*)::int as n from pg_tables where tablename like 'kw_circle%'")).rows[0].n;
    await stack.sql(await readFile(path.join(process.cwd(), "supabase/migrations/kw_circle.sql"), "utf8"));
    expect((await stack.sql("select count(*)::int as n from pg_tables where tablename like 'kw_circle%'")).rows[0].n).toBe(before);
    expect(before).toBe(6);
  });

  it("lets only the server call the Circle functions and nobody read the tables directly", async () => {
    for (const role of ["anon", "authenticated", "service_role"]) {
      for (const fn of ["kw_circle2(uuid,text,jsonb)", "kw_circle2_due_reminders()", "kw_circle2_reminder_done(uuid,boolean)",
        "kw_circle2_reminder_claim(uuid)"]) {
        expect((await stack.sql("select has_function_privilege($1,$2,'execute') as ok", [role, fn])).rows[0].ok, `${role} ${fn}`)
          .toBe(role === "service_role");
      }
      for (const fn of ["kw_circle_purge_pairs()", "kw_circle2_purge()", "kw_circle2_view(uuid)", "kw_circle2_keys(jsonb,text[])", "kw_circle2_can_start(uuid)"]) {
        expect((await stack.sql("select has_function_privilege($1,$2,'execute') as ok", [role, fn])).rows[0].ok, `${role} ${fn}`).toBe(false);
      }
      for (const table of ["kw_circle2_groups", "kw_circle2_members", "kw_circle2_invites", "kw_circle2_drills", "kw_circle2_checkins"]) {
        expect((await stack.sql("select has_table_privilege($1,$2,'select,insert,update,delete') as ok", [role, table])).rows[0].ok,
          `${role} ${table}`).toBe(false);
      }
    }
  });

  it("only a current payer starts a Circle, once, and only an invited adult joins", async () => {
    const free = await adult(), payer = await adult(true);
    expect((await call(free.id, "create")).status).toBe("denied");
    expect((await call(payer.id, "create")).status).toBe("member");
    expect((await call(payer.id, "create")).status).toBe("denied");
    expect((await call(free.id, "invite", { hash: digest(), household: "2" })).status).toBe("denied");
    const hash = digest();
    await call(payer.id, "invite", { hash, household: "2" });
    expect((await call(payer.id, "accept", { hash })).status).toBe("denied");
    expect((await call(free.id, "accept", { hash: digest() })).status).toBe("denied");
    expect((await call(free.id, "accept", { hash })).status).toBe("member");
    expect((await call((await adult()).id, "accept", { hash })).status).toBe("denied");
  });

  it("tells the page who may start a Circle, by the same rule that refuses a one-off buyer", async () => {
    const free = await adult(), oneOff = await adult(), payer = await adult(true);
    await stack.sql("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', now() - interval '2 days')", [oneOff.id]);
    // Only an open own subscription window may start one: the view says so only then.
    expect(await call(free.id, "state")).toEqual({ status: "none" });
    expect(await call(oneOff.id, "state")).toEqual({ status: "none" });
    expect(await call(payer.id, "state")).toEqual({ status: "none", canStart: true });
    for (const who of [free, oneOff]) expect(await call(who.id, "create")).toEqual({ status: "denied", reason: "not-eligible" });
    expect((await call(payer.id, "create")).status).toBe("member");
    // Already in a Circle: no second one, and no offer.
    expect(await call(payer.id, "create")).toEqual({ status: "denied", reason: "not-eligible" });
    // A phase 1 participant with an open window is not offered one either.
    const owner = await adult(true), hash = digest();
    expect(await call(owner.id, "state")).toEqual({ status: "none", canStart: true });
    await stack.sql("select kw_circle($1,'invite',$2,$3)", [owner.id, hash, (await preparePlan(["callback"])).sealed]);
    expect(await call(owner.id, "state")).toEqual({ status: "none" });
    expect(await call(owner.id, "create")).toEqual({ status: "denied", reason: "not-eligible" });
  });

  it("enforces 4 households and 8 adults in the database, counting pending invitations", async () => {
    const { payer } = await circle([2, 3, 4, 1]);
    expect((await call(payer.id, "invite", { hash: digest(), household: "1" })).status).toBe("member");
    // A fifth household is refused even with seats free.
    expect((await call(payer.id, "invite", { hash: digest(), household: "5" })).status).toBe("denied");
    const view = await call(payer.id, "state");
    expect(view).toMatchObject({ adults: 5, households: 4 });
    expect((await call(payer.id, "invite", { hash: digest(), household: "2" })).status).toBe("member");
    expect((await call(payer.id, "state")).seats).toHaveLength(6);
    expect((await call(payer.id, "invite", { hash: digest(), household: "4" })).status).toBe("member");
    expect((await call(payer.id, "invite", { hash: digest(), household: "4" })).status).toBe("denied");
    // The trigger is a backstop even for a direct write that skips the function.
    const { rows: [g] } = await stack.sql("select id from kw_circle2_groups where payer=$1", [payer.id]);
    await expect(stack.sql("insert into kw_circle2_invites(hash,circle,seat,household,until) values ($1,$2,8,4,now()+interval '1 hour')",
      [digest(), g.id])).rejects.toThrow(/circle_(cap|seat)/);
    const other = await adult();
    await expect(stack.sql("update kw_circle2_members set seat=2 where member=$1", [payer.id])).rejects.toThrow();
    await expect(stack.sql("insert into kw_circle2_members(member,circle,seat,household) values ($1,$2,3,2)", [other.id, g.id]))
      .rejects.toThrow();
  });

  it("serialises two adults racing for one link", async () => {
    const payer = await adult(true), b = await adult(), c = await adult(), hash = digest();
    await call(payer.id, "create");
    await call(payer.id, "invite", { hash, household: "2" });
    const extra = await stack.connect();
    try {
      const both = await Promise.all([call(b.id, "accept", { hash }),
        extra.query("select kw_circle2($1,'accept',$2) as result", [c.id, { hash }])
          .then((r: { rows: { result: View }[] }) => r.rows[0].result)]);
      expect(both.map((r: View) => r.status).sort()).toEqual(["denied", "member"]);
      expect((await call(payer.id, "state")).adults).toBe(2);
    } finally { await extra.end(); }
  });

  it("shows each adult the shared plan, their own tasks, drills and check-ins, and only counts of others", async () => {
    const { payer, members: [a, b] } = await circle([2, 3]);
    expect((await call(payer.id, "plan", { shared: ["phrase", "callback"] })).shared).toEqual(["phrase", "callback"]);
    await call(payer.id, "tasks", { seat: String(a.seat), tasks: ["contacts"] });
    await call(payer.id, "tasks", { seat: String(b.seat), tasks: ["updates"] });
    await call(payer.id, "drill", { seat: String(a.seat), kind: "code-word", due: ukDay(3) });
    await call(a.id, "checkin", { name: "phone-updates" });
    await call(b.id, "checkin", { name: "bank-alerts" });
    await call(payer.id, "checkin", { name: "code-word" });

    const seenByA = await call(a.id, "state");
    expect(seenByA).toEqual({ status: "member", role: "adult", phase: "active", seat: a.seat, household: 2, adults: 3, households: 3,
      shared: ["phrase", "callback"], tasks: ["contacts"], reminders: false,
      drills: [{ kind: "code-word", due: ukDay(3) }], checkins: [{ name: "phone-updates", on: ukToday() }] });
    const textA = JSON.stringify(seenByA);
    for (const secret of [b.id, b.email, payer.id, payer.email, "bank-alerts", '"updates"']) expect(textA).not.toContain(secret);

    const seenByPayer = await call(payer.id, "state");
    expect(seenByPayer.checkins).toEqual([{ name: "code-word", on: ukToday() }]);
    expect(seenByPayer.seats).toEqual([
      { seat: a.seat, household: 2, state: "joined", tasks: ["contacts"] },
      { seat: b.seat, household: 3, state: "joined", tasks: ["updates"] }]);
    expect(seenByPayer.scheduled).toEqual([{ id: expect.any(String), seat: a.seat, kind: "code-word", due: ukDay(3) }]);
    const textPayer = JSON.stringify(seenByPayer);
    for (const secret of [a.id, a.email, b.id, b.email, "phone-updates", "bank-alerts"]) expect(textPayer).not.toContain(secret);
  });

  it("accepts only fixed keys and dates inside the paid period, never free text", async () => {
    const { payer, members: [a] } = await circle([2]);
    const seat = String(a.seat);
    for (const [action, args] of [
      ["plan", { shared: ["callback", "Call Gran on Sunday"] }], ["plan", { shared: ["callback", "callback"] }], ["plan", { shared: "callback" }],
      ["tasks", { seat, tasks: [{ text: "x" }] }], ["tasks", { tasks: ["callback"] }], ["tasks", { seat: "1", tasks: ["callback"] }],
      ["drill", { seat, kind: "visit", due: ukDay(2) }], ["drill", { seat, kind: "pause", due: ukDay(-1) }],
      ["drill", { seat, kind: "pause", due: ukDay(400) }], ["drill", { seat, kind: "pause", due: "2027-02-30" }],
      ["checkin", { name: "child-phone" }], ["invite", { hash: "short", household: "2" }], ["invite", { hash: digest(), household: "0" }],
      ["remove", { seat: "1" }], ["remove", { seat: "9" }], ["reminders", { on: "yes" }], ["unknown", {}],
    ] as const) {
      expect((await call(action === "checkin" || action === "reminders" ? a.id : payer.id, action, args)).status, `${action} ${JSON.stringify(args)}`)
        .toBe("denied");
    }
    expect((await call(a.id, "plan", { shared: ["callback"] })).status).toBe("denied");
    expect((await call(a.id, "drill", { self: "true", kind: "pause", due: ukDay(1) })).status).toBe("denied");
    expect((await call(payer.id, "drill", { self: "true", kind: "pause", due: ukDay(1) })).drills).toEqual([{ kind: "pause", due: ukDay(1) }]);
  });

  it("lets the payer remove an adult, deleting their tasks, drills and check-ins", async () => {
    const { payer, members: [a, b] } = await circle([2, 2]);
    await call(payer.id, "drill", { seat: String(a.seat), kind: "pause", due: ukDay(1) });
    await call(a.id, "checkin", { name: "code-word" });
    expect((await call(a.id, "remove", { seat: String(b.seat) })).status).toBe("denied");
    expect((await call(payer.id, "remove", { seat: String(a.seat) })).adults).toBe(2);
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    expect((await stack.sql("select id from users where id=$1", [a.id])).rows).toHaveLength(1);
    expect((await call(b.id, "state")).adults).toBe(2);
  });

  it("lets any adult leave at once with nothing recorded about who left or why (safeguarding exit)", async () => {
    const { payer, members: [a, b] } = await circle([2, 3]);
    await call(a.id, "checkin", { name: "code-word" });
    await call(a.id, "reminders", { on: true });
    expect(await call(a.id, "leave")).toEqual({ status: "none" });
    expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    const counts = { adults: 2, households: 2 };
    expect(await call(b.id, "state")).toMatchObject(counts);
    const seen = await call(payer.id, "state");
    expect(seen).toMatchObject(counts);
    expect(JSON.stringify(seen)).not.toMatch(/left|reason|removed/);
    // No table keeps a trace of the adult who left.
    const { rows } = await stack.sql(`select table_name, column_name from information_schema.columns
      where table_schema='public' and table_name like 'kw_circle2_%'`);
    for (const { table_name, column_name } of rows) {
      if (!/member|payer/.test(column_name)) continue;
      expect((await stack.sql(`select count(*)::int as n from ${table_name} where ${column_name}=$1`, [a.id])).rows[0].n).toBe(0);
    }
    expect((await call(a.id, "accept", { hash: digest() })).status).toBe("denied");
  });

  it("ends everything when the payer leaves, keeping every account", async () => {
    const { payer, members } = await circle([2, 3]);
    expect(await call(payer.id, "leave")).toEqual({ status: "none" });
    for (const who of members) expect(await call(who.id, "state")).toEqual({ status: "none" });
    for (const who of [payer, ...members]) expect((await stack.sql("select id from users where id=$1", [who.id])).rows).toHaveLength(1);
  });

  it("re-invites a lost phone or new login into the same seat and household, even at the cap", async () => {
    const { payer, members } = await circle([2, 2, 3, 3, 4, 4, 1]);
    const lost = members[2];
    expect((await call(payer.id, "invite", { hash: digest(), household: "1" })).status).toBe("denied");
    const hash = digest();
    const again = await call(payer.id, "reinvite", { seat: String(lost.seat), hash });
    expect(again.invited).toBe(lost.seat);
    expect(await call(lost.id, "state")).toEqual({ status: "none" });
    const fresh = await adult();
    expect(await call(fresh.id, "accept", { hash })).toMatchObject({ seat: lost.seat, household: 3, adults: 8 });
    expect((await call(payer.id, "reinvite", { seat: "8", hash: digest() })).invited).toBe(8);
    expect((await call(payer.id, "reinvite", { seat: "1", hash: digest() })).status).toBe("denied");
  });

  it("gives 14 days of read-only grace after the paid period ends, then deletes the Circle", async () => {
    const { payer, members: [a] } = await circle([2]);
    await call(a.id, "checkin", { name: "code-word" });
    await expirePeriod(payer.id);
    const grace = await call(a.id, "state");
    expect(grace).toMatchObject({ phase: "grace", closes: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), checkins: [{ name: "code-word" }] });
    expect((await call(a.id, "checkin", { name: "bank-alerts" })).status).toBe("denied");
    expect((await call(payer.id, "invite", { hash: digest(), household: "2" })).status).toBe("denied");
    expect((await call(payer.id, "drill", { seat: String(a.seat), kind: "pause", due: ukDay(1) })).status).toBe("denied");
    expect((await call(a.id, "reminders", { on: false })).phase).toBe("grace");
    await expirePeriod(payer.id, "15 days");
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect(await call(payer.id, "state")).toEqual({ status: "none" });
    expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
  });

  it("deletes everyone's plan immediately when the payer ends early without a refund", async () => {
    const { payer, members: [a] } = await circle();
    await call(payer.id, "plan", { shared: ["phrase"] });
    await call(a.id, "checkin", { name: "code-word" });
    await stack.sql("update billing_subscriptions set ended_at=now()-interval '1 hour',status='canceled' where user_id=$1", [payer.id]);
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect(await call(payer.id, "state")).toEqual({ status: "none" });
    expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    expect((await stack.sql("select id from kw_circle2_groups where payer=$1", [payer.id])).rows).toEqual([]);
  });

  it("ends at once on a refund", async () => {
    const { payer, members: [a] } = await circle([2]);
    await stack.sql(`update billing_payments set refunded=true,refunded_at=now()
      where subscription_id in (select id from billing_subscriptions where user_id=$1)`, [payer.id]);
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect((await stack.sql("select count(*)::int as n from kw_circle2_groups where payer=$1", [payer.id])).rows[0].n).toBe(0);
  });

  it.each([true, false])("deletes on a refunded renewal even inside the previous period's grace (renewal seen: %s)", async seen => {
    const { payer, members: [a] } = await circle();
    await call(a.id, "checkin", { name: "code-word" });
    await stack.sql(`update billing_payments set period_end=now()-interval '1 day'
      where subscription_id in (select id from billing_subscriptions where user_id=$1)`, [payer.id]);
    expect((await call(a.id, "state")).phase).toBe("grace");

    const { rows: [sub] } = await stack.sql("select provider_subscription from billing_subscriptions where user_id=$1", [payer.id]);
    const invoice = { version: 1, subscription: sub.provider_subscription, invoice: "in_" + digest(), paymentId: "pi_" + digest() };
    const paidAt = new Date(Date.now() - 86_400_000).toISOString();
    await stack.sql("select kws_apply_event($1,$2)", [{ ...invoice, id: "evt_" + digest(), kind: "invoice_paid",
      renewal: true, currency: "GBP", amountPence: 9900, paidAt, occurredAt: paidAt, periodEnd: ukDay(364) }, digest()]);
    if (seen) expect((await call(a.id, "state")).phase).toBe("active");
    await stack.sql("select kws_apply_event($1,$2)", [{ ...invoice, id: "evt_" + digest(), kind: "invoice_refunded",
      occurredAt: new Date().toISOString() }, digest()]);
    expect(await call(a.id, "state")).toEqual({ status: "none" });
    expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    expect((await stack.sql("select id from kw_circle2_groups where payer=$1", [payer.id])).rows).toEqual([]);
  });

  it.each(["payer", "adult"] as const)("cascades %s account erasure and keeps the other accounts", async role => {
    const { payer, members: [a, b] } = await circle([2, 3]);
    await call(a.id, "checkin", { name: "code-word" });
    await call(payer.id, "drill", { seat: String(a.seat), kind: "pause", due: ukDay(1) });
    const erased = role === "payer" ? payer : a;
    // Erasure waits for a live subscription to end; non-renewing cover still counts as current.
    if (role === "payer") {
      await stack.sql("update billing_subscriptions set status='canceled',ended_at=current_period_end where user_id=$1", [payer.id]);
      expect((await call(payer.id, "state")).phase).toBe("active");
    }
    await stack.sql("select kwe_erase_account($1,$2)", [erased.subject, digest()]);
    expect(await rowsFor(erased.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    if (role === "payer") {
      for (const who of [a, b]) expect(await call(who.id, "state")).toEqual({ status: "none" });
      expect(await rowsFor(a.id)).toEqual({ members: 0, drills: 0, checkins: 0 });
    } else {
      expect(await call(b.id, "state")).toMatchObject({ adults: 2 });
    }
    for (const who of role === "payer" ? [a, b] : [payer, b]) {
      expect((await stack.sql("select id from users where id=$1", [who.id])).rows).toHaveLength(1);
    }
  });

  it("keeps phase 1 pairs and phase 2 Circles apart", async () => {
    const owner = await adult(true), guest = await adult(), hash = digest();
    const sealed = (await preparePlan(["callback"])).sealed;
    await stack.sql("select kw_circle($1,'invite',$2,$3)", [owner.id, hash, sealed]);
    await stack.sql("select kw_circle($1,'accept',$2)", [guest.id, hash]);
    expect((await call(owner.id, "create")).status).toBe("denied");
    const { payer } = await circle([]);
    const invite = digest();
    await call(payer.id, "invite", { hash: invite, household: "2" });
    expect((await call(guest.id, "accept", { hash: invite })).status).toBe("denied");
    // Even if the owner renewed, the phase 1 pair expires at its original boundary.
    await stack.sql("update kw_circles set window_end=now() where payer=$1", [owner.id]);
    expect(await call(guest.id, "accept", { hash: invite })).toMatchObject({ status: "member", role: "adult" });
    expect((await stack.sql("select id from kw_circles where payer=$1", [owner.id])).rows).toEqual([]);
  });

  it("offers and creates a Circle after a phase 1 invitation expires without another phase 1 call", async () => {
    const owner = await adult(true);
    await stack.sql("select kw_circle($1,'invite',$2,$3)", [owner.id, digest(), (await preparePlan(["callback"])).sealed]);
    expect(await call(owner.id, "state")).toEqual({ status: "none" });
    await stack.sql("update kw_circles set invite_until=now() where payer=$1", [owner.id]);
    expect(await call(owner.id, "state")).toEqual({ status: "none", canStart: true });
    expect((await call(owner.id, "create")).role).toBe("payer");
    expect((await stack.sql("select id from kw_circles where payer=$1", [owner.id])).rows).toEqual([]);
  });

  it("sends drill reminders only to adults who opted in, once, and never during grace", async () => {
    const { payer, members: [a, b] } = await circle([2, 3]);
    for (const who of [a, b]) {
      await call(payer.id, "drill", { seat: String(who.seat), kind: "pause", due: ukToday() });
      await call(payer.id, "drill", { seat: String(who.seat), kind: "callback", due: ukDay(1) });
      await call(payer.id, "drill", { seat: String(who.seat), kind: "code-word", due: ukDay(5) });
    }
    const due = async () => (await stack.sql("select * from kw_circle2_due_reminders()")).rows as { drill: string; lease: string; member: string; email: string; due: string }[];
    expect(await due()).toEqual([]);
    await call(a.id, "reminders", { on: true });
    const first = await due();
    expect(first.map(r => r.email)).toEqual([a.email, a.email]);
    // The account reference signs that adult's one-click unsubscribe link, and switching off stops the next run.
    expect(first.map(r => r.member)).toEqual([a.id, a.id]);
    expect(await due()).toEqual([]);
    await stack.sql("select kw_circle2_reminder_done($1,true)", [first[0].lease]);
    await stack.sql("select kw_circle2_reminder_done($1,false)", [first[1].lease]);
    expect((await due()).map(r => r.drill)).toEqual([first[1].drill]);
    await call(a.id, "reminders", { on: false });
    await stack.sql("update kw_circle2_drills set reminder='none'");
    expect(await due()).toEqual([]);
    await call(b.id, "reminders", { on: true });
    await expirePeriod(payer.id);
    expect((await call(b.id, "state")).phase).toBe("grace");
    expect(await due()).toEqual([]);
  });

  it("skips every queued reminder for an adult who unsubscribes during a batch", async () => {
    vi.stubEnv("CIRCLE_PHASE2", "1");
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const { payer, members: [a, b] } = await circle([2, 3]);
    for (const who of [a, b]) await call(who.id, "reminders", { on: true });
    // Today's practice is processed first, after all three leases have been issued.
    await call(payer.id, "drill", { seat: String(a.seat), kind: "pause", due: ukToday() });
    for (const kind of ["callback", "pause"]) {
      await call(payer.id, "drill", { seat: String(b.seat), kind, due: ukDay(1) });
    }
    const recipients: string[] = [];
    const sender: EmailSender = { name: "outbox", async send(message) {
      recipients.push(message.to);
      if (message.to === a.email) await stopCircleReminders(db, b.id);
      return { id: randomUUID() };
    } };
    const report = await sendDrillReminders(db, sender, "http://localhost:3997", { env: { NOTICES_TOKEN_SECRET: "s".repeat(40) } });
    expect(report).toEqual({ due: 3, sent: 1, failed: 0 });
    expect(recipients).toEqual([a.email]);
    expect((await call(a.id, "state")).reminders).toBe(true);
    expect((await call(b.id, "state")).reminders).toBe(false);
    expect((await stack.sql("select id from notice_sends where user_id=$1 and kind='circle_drill'", [b.id])).rows).toEqual([]);
  });

  it("recovers abandoned batch and ledger claims without letting a stale worker finish the replacement", async () => {
    const { payer } = await circle([]);
    await call(payer.id, "drill", { self: "true", kind: "pause", due: ukToday() });
    await call(payer.id, "reminders", { on: true });
    const due = async () => (await stack.sql("select * from kw_circle2_due_reminders() where member=$1", [payer.id])).rows;
    const claim = async (lease: string) => (await stack.sql("select kw_circle2_reminder_claim($1) as id", [lease])).rows[0].id;
    const expire = () => stack.sql("update kw_circle2_drills set reminder_claimed_at=now()-interval '16 minutes' where member=$1", [payer.id]);
    const [first] = await due();
    expect(await due()).toEqual([]);
    await expire();
    // A slow batch may resume after expiry but before another run takes the row.
    expect(await claim(first.lease)).toBeNull();
    await stack.sql("select kw_circle2_reminder_done($1,true)", [first.lease]);
    const [second] = await due();
    expect(second.lease).not.toBe(first.lease);
    expect(second.reminder_id).toBe(first.reminder_id);
    expect(await claim(first.lease)).toBeNull();
    await stack.sql("select kw_circle2_reminder_done($1,true)", [first.lease]);
    const send = await claim(second.lease);
    expect(send).toEqual(expect.any(String));
    expect(await due()).toEqual([]);
    await expire();
    const [third] = await due();
    expect(third.reminder_id).toBe(first.reminder_id);
    expect(await claim(third.lease)).toBe(send);
    await stack.sql("select kwn_finish($1,'sent',$2,now())", [send, randomUUID()]);
    // Crash after ledger success but before releasing the drill must not generate another send.
    await expire();
    const [fourth] = await due();
    expect(await claim(fourth.lease)).toBeNull();
    await call(payer.id, "leave");
  });

  it("sends once per UK date for the same practice through the local service and counts both deliveries", async () => {
    vi.stubEnv("CIRCLE_PHASE2", "1");
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const { payer } = await circle([]);
    await call(payer.id, "drill", { self: "true", kind: "pause", due: ukDay(1) });
    await call(payer.id, "reminders", { on: true });
    const keys: string[] = [];
    const sender: EmailSender = { name: "outbox", async send(message) {
      keys.push(message.idempotencyKey);
      return { id: randomUUID() };
    } };
    const run = () => sendDrillReminders(db, sender, "http://localhost:3997", { env: { NOTICES_TOKEN_SECRET: "s".repeat(40) } });
    expect(await run()).toEqual({ due: 1, sent: 1, failed: 0 });
    expect(await run()).toEqual({ due: 0, sent: 0, failed: 0 });
    // Advance the fixture a UK calendar day without waiting or changing the database clock.
    await stack.sql("update kw_circle2_drills set due=due-1, reminder_on=reminder_on-1 where member=$1", [payer.id]);
    expect(await run()).toEqual({ due: 1, sent: 1, failed: 0 });
    expect(await run()).toEqual({ due: 0, sent: 0, failed: 0 });
    expect(new Set(keys).size).toBe(2);
    const { rows } = await stack.sql(`select n.key from notice_sends n join notice_deliveries d on d.send_id=n.id
      where n.kind='circle_drill' and n.user_id=$1 and n.state='sent'`, [payer.id]);
    expect(rows.map((row: { key: string }) => row.key).sort()).toEqual(keys.map(k => k.replace("drill-", "drill:")).sort());
  });

  it("counts each reminder send in the notices' delivery ledger, so later runs that day see it under the cap", async () => {
    vi.stubEnv("CIRCLE_PHASE2", "1");
    const env = { NOTICES_TOKEN_SECRET: "s".repeat(40) };
    // The service calls, run straight on the database (the same functions the hosted client calls).
    const db = {
      rpc: async (name: string, args: Record<string, unknown> = {}) => {
        const keys = Object.keys(args);
        try {
          const { rows } = await stack.sql(`select * from ${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`, keys.map(k => args[k]));
          const scalar = rows.length === 1 && Object.keys(rows[0]).length === 1 && name in rows[0];
          return { data: scalar ? rows[0][name] : rows, error: null };
        } catch (error) { return { data: null, error }; }
      },
      from: (table: string) => ({ select: () => ({ gte: async (column: string, value: string) => ({ error: null,
        count: (await stack.sql(`select count(*)::int as n from ${table} where ${column} >= $1`, [value])).rows[0].n }) }) }),
    } as never;
    const resend = { name: "resend" } as EmailSender;
    const ledger = async (member: string) => (await stack.sql(`select n.state, n.attempts, n.kind,
        (select count(*)::int from notice_deliveries d where d.send_id = n.id) as accepted
      from notice_sends n where n.user_id = $1 and n.kind = 'circle_drill' order by n.key`, [member])).rows;

    const { payer, members: [a, b] } = await circle([2, 3]);
    await call(payer.id, "drill", { seat: String(a.seat), kind: "pause", due: ukToday() });
    await call(payer.id, "drill", { seat: String(b.seat), kind: "pause", due: ukDay(1) });
    for (const who of [a, b]) await call(who.id, "reminders", { on: true });
    const before = await remainingBudget(db, resend, { now: new Date() });

    let n = 0;
    const sender: EmailSender = { name: "outbox", async send(message) {
      n++;
      // The first reminder goes; the second is refused by the provider (it certainly did not go).
      if (message.to === b.email && n === 2) throw new SendFailed("status_422", false);
      return { id: `em_circle_${randomUUID().replace(/-/g, "")}`, delivered: message.to === a.email };
    } };
    const order = (await stack.sql("select member from kw_circle2_drills where member = any($1) order by due, id", [[a.id, b.id]])).rows;
    expect(order.map((r: { member: string }) => r.member)).toEqual([a.id, b.id]);
    expect(await sendDrillReminders(db, sender, "http://localhost:3997", { env, limit: 5 })).toEqual({ due: 2, sent: 1, failed: 1 });
    expect(await ledger(a.id)).toEqual([{ state: "sent", attempts: 1, kind: "circle_drill", accepted: 1 }]);
    expect(await ledger(b.id)).toEqual([{ state: "failed", attempts: 1, kind: "circle_drill", accepted: 0 }]);
    // A later run that day (a confirmation retry) now has one send fewer under the Resend cap.
    expect(await remainingBudget(db, resend, { now: new Date() })).toBe(Math.max(0, before - 1));
    expect(before).toBeLessThanOrEqual(DEFAULT_DAILY_CAP);

    // The refused one was released, goes on the next run under the same ledger row, and is counted too.
    expect(await sendDrillReminders(db, sender, "http://localhost:3997", { env, limit: 5 })).toEqual({ due: 1, sent: 1, failed: 0 });
    expect(await ledger(b.id)).toEqual([{ state: "sent", attempts: 2, kind: "circle_drill", accepted: 1 }]);
    expect(await remainingBudget(db, resend, { now: new Date() })).toBe(Math.max(0, before - 2));
    // Nothing is sent twice, and no ledger row holds an email address or a practice name.
    expect(await sendDrillReminders(db, sender, "http://localhost:3997", { env, limit: 5 })).toEqual({ due: 0, sent: 0, failed: 0 });
    expect(n).toBe(3);
    const keys = (await stack.sql("select key from notice_sends where kind = 'circle_drill' and user_id = any($1)", [[a.id, b.id]])).rows;
    for (const { key } of keys) expect(key).toMatch(/^circle-drill:[0-9a-f-]{36}$/);
    // Erasure removes the adult's ledger rows with the account, as for every notice.
    await stack.sql("select kwe_erase_account($1,$2)", [a.subject, digest()]);
    expect(await ledger(a.id)).toEqual([]);
  });
});
