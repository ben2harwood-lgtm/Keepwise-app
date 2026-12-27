/**
 * KW-RECHECK database tests: supabase/migrations/kwn_yearly_recheck.sql on real PostgreSQL, and the notices job end to
 * end through the local stand-in with the dark flag on. Made-up people only; nothing is emailed (outbox stand-in).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

// The migration and the stand-in's function list follow the flag, read when the stack modules load.
vi.hoisted(() => { process.env.KEEPWISE_YEARLY_RECHECK = "1"; });

import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS } from "../scripts/local-stack/config.mjs";
import { runNotices } from "../lib/notices/job";
import { readRecheckEmail, saveRecheckEmail } from "../lib/recheck/email";
import type { EmailMessage, EmailSender } from "../lib/notices/provider";

let stack: Awaited<ReturnType<typeof startStack>>;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "yearly-recheck"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3996", reset: true });
});
/** The time of the claim that holds send $1 now. */
const OWN_CLAIM = "(select claimed_at from notice_sends where id = $1)";
afterAll(async () => { await stack?.stop(); delete process.env.KEEPWISE_YEARLY_RECHECK; });

let n = 0;
const run = randomUUID().slice(0, 8);
const pid = (prefix: string) => `${prefix}_made${run}x${++n}up`;
async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const DAY = 86_400_000;
/** A fixed "now" far from today, so other rows never fall in these windows. */
const NOW = new Date("2034-06-10T09:00:00Z");
const at = (days: number) => new Date(NOW.getTime() + days * DAY).toISOString();

async function adult(member = true) {
  const subject = randomUUID();
  const [user] = await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id", [`r-${subject}@example.test`, subject]);
  if (member) {
    const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
      period_start, period_end, session_id) select $1, auth_subject, 'system', 'family-year', 'price_madeup', 9900, now(), now() + interval '365 days', $2
      from users where id = $1 returning id`, [user.id, pid("cs_test")]);
    await rows(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status, access_starts, current_period_end,
      cancel_at_period_end, status_at) values ($1, $2, $3, 'family-year', 'active', $4, $5, false, $4)`,
      [user.id, intent.id, pid("sub"), at(-2000), at(2000)]);
  }
  return user.id;
}
const setRecheck = (user: string, on: boolean, when: string) => rows("select kwn_set_recheck($1, $2, $3)", [user, on, when]);
const due = async (user: string, when: string) =>
  (await rows<{ user_id: string; key: string }>("select * from kwn_due_recheck($1, 30)", [when])).filter((r) => r.user_id === user);
const choice = async (user: string) =>
  (await rows<{ checkin_since: string | null; radar_since: string | null; recheck_since: string | null }>(
    "select checkin_since, radar_since, recheck_since from notice_choices where user_id = $1", [user]))[0];
async function markSent(user: string, key: string, when: string) {
  const [c] = await rows<{ id: string }>("select * from kwn_claim($1, 'recheck', $2, $3, 15, 23)", [user, key, when]);
  await rows(`select kwn_finish($1, 'sent', $3, $2, ${OWN_CLAIM})`, [c.id, when, pid("em")]);
}

describe("kwn_yearly_recheck", () => {
  it("is off by default; on keeps the first opt-in time; off clears it; the other choices are untouched", async () => {
    const u = await adult();
    await rows("select kwn_set_choices($1, true, false, $2)", [u, at(-10)]);
    expect((await choice(u)).recheck_since).toBeNull();
    await setRecheck(u, true, at(-5));
    await setRecheck(u, true, at(-1));
    expect(new Date((await choice(u)).recheck_since!).toISOString()).toBe(at(-5));
    expect((await choice(u)).checkin_since).not.toBeNull();
    await setRecheck(u, false, at(0));
    expect(await choice(u)).toMatchObject({ recheck_since: null, radar_since: null });
    expect((await choice(u)).checkin_since).not.toBeNull();
    await expect(setRecheck(randomUUID(), true, at(0))).rejects.toThrow(/no_adult/);
  });

  it("no email without consent, and none in the first year", async () => {
    const never = await adult();
    expect(await due(never, at(800))).toEqual([]);
    const u = await adult();
    await setRecheck(u, true, "2033-06-10T09:00:00Z");
    expect(await due(u, "2034-06-09T09:00:00Z")).toEqual([]);
    // The UK anniversary, whatever the hour.
    expect(await due(u, "2034-06-09T23:30:00Z")).toEqual([{ user_id: u, email: expect.any(String), key: `${u}:20330610:y1` }]);
  });

  it("is due once per anniversary, never twice in 30 days, and again the next year", async () => {
    const u = await adult();
    await setRecheck(u, true, "2033-06-10T09:00:00Z");
    const [first] = await due(u, NOW.toISOString());
    expect(first.key).toBe(`${u}:20330610:y1`);
    await markSent(u, first.key, NOW.toISOString());
    expect(await due(u, at(1))).toEqual([]);
    expect(await due(u, at(200))).toEqual([]);
    const [second] = await due(u, "2035-06-10T09:00:00Z");
    expect(second.key).toBe(`${u}:20330610:y2`);
  });

  it("never sends two within the window, even for different years after a long gap", async () => {
    const u = await adult();
    await setRecheck(u, true, "2032-06-20T09:00:00Z");
    // Year 1 was not sent until now. Year 2's anniversary falls inside the 30 days after it, so it waits.
    const [late] = await due(u, NOW.toISOString());
    expect(late.key).toBe(`${u}:20320620:y1`);
    await markSent(u, late.key, NOW.toISOString());
    expect(await due(u, at(15))).toEqual([]); // 2034-06-25: year 2 anniversary passed, but inside the window
    expect((await due(u, at(30)))[0].key).toBe(`${u}:20320620:y2`);
  });

  it("29 February opt-ins come on 28 February in other years (UK calendar)", async () => {
    const u = await adult();
    await setRecheck(u, true, "2032-02-29T12:00:00Z");
    expect(await due(u, "2033-02-27T12:00:00Z")).toEqual([]);
    expect((await due(u, "2033-02-28T12:00:00Z"))[0].key).toBe(`${u}:20320229:y1`);
  });

  it("only while the membership is open", async () => {
    const lapsed = await adult(false);
    await setRecheck(lapsed, true, "2033-01-01T09:00:00Z");
    expect(await due(lapsed, NOW.toISOString())).toEqual([]);
  });

  it("one-click unsubscribe stops it; opting in again starts a new series a year later", async () => {
    const u = await adult();
    await setRecheck(u, true, "2033-01-01T09:00:00Z");
    const [listed] = await due(u, NOW.toISOString());
    // A run that listed it before the unsubscribe can't send it after, even once the emails are on again.
    const late = () => rows("select * from kwn_claim($1, 'recheck', $2, $3, 15, 23)", [u, listed.key, NOW.toISOString()]);
    await rows("select kwn_unsubscribe($1, 'recheck', $2)", [u, NOW.toISOString()]);
    expect(await late()).toEqual([]);
    expect(await due(u, NOW.toISOString())).toEqual([]);
    await setRecheck(u, true, NOW.toISOString());
    expect(await late()).toEqual([]);
    expect(await due(u, at(364))).toEqual([]);
    expect((await due(u, at(365)))[0].key).toBe(`${u}:20340610:y1`);
    await expect(rows("select kwn_unsubscribe($1, 'marketing', $2)", [u, NOW.toISOString()])).rejects.toThrow(/kind/);
  });

  it("counts as an opt-in email in the ledger: at most 5 tries, not retried like a notice the law requires", async () => {
    const u = await adult();
    const key = `${u}:20330101:y1`;
    await setRecheck(u, true, "2033-01-01T09:00:00Z");
    await rows("select kwn_set_choices($1, true, false, $2)", [u, at(-100)]);
    let when = NOW.getTime();
    for (let i = 0; i < 5; i += 1) {
      const [c] = await rows<{ id: string; attempt: number }>("select * from kwn_claim($1, 'recheck', $2, $3, 15, 23)", [u, key, new Date(when).toISOString()]);
      expect(c?.attempt).toBe(i + 1);
      await rows(`select kwn_finish($1, 'failed', null, $2, ${OWN_CLAIM})`, [c.id, new Date(when).toISOString()]);
      when += 7 * 3_600_000;
    }
    expect(await rows("select * from kwn_claim($1, 'recheck', $2, $3, 15, 23)", [u, key, new Date(when).toISOString()])).toEqual([]);
    // The check-in is unchanged by this migration.
    const [c] = await rows<{ attempt: number }>("select * from kwn_claim($1, 'checkin', $2, $3, 15, 23)", [u, `${u}:2034-Q2`, NOW.toISOString()]);
    expect(c.attempt).toBe(1);
  });

  it("stores no email address, and goes with the account", async () => {
    const u = await adult();
    await setRecheck(u, true, at(-400));
    await markSent(u, (await due(u, at(-10)))[0].key, at(-10));
    const cols = await rows<{ column_name: string }>("select column_name from information_schema.columns where table_name = 'notice_choices'");
    expect(cols.map((c) => c.column_name)).not.toContain("email");
    // An account goes only once its membership is over.
    await rows("update billing_subscriptions set status = 'canceled', ended_at = now() where user_id = $1", [u]);
    await rows("update billing_intents set paid_at = now() where user_id = $1", [u]);
    await rows("select kwe_erase_account(auth_subject, encode(digest(id::text, 'sha256'), 'hex')) from users where id=$1", [u]);
    expect(await rows("select 1 from notice_choices where user_id = $1", [u])).toEqual([]);
    expect(await rows("select 1 from notice_sends where user_id = $1", [u])).toEqual([]);
  });

  it("only the service role can call the new functions", async () => {
    for (const sig of ["kwn_set_recheck(uuid,boolean,timestamptz)", "kwn_due_recheck(timestamptz,integer)"]) {
      for (const role of ["anon", "authenticated"]) {
        const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, sig]);
        expect(r.ok, `${role} ${sig}`).toBe(false);
      }
      const [s] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', $1, 'execute') as ok", [sig]);
      expect(s.ok).toBe(true);
    }
  });
});

describe("yearly re-check job, end to end through the stand-in", () => {
  it("saves the choice, then the job sends one email with one-click unsubscribe; nothing with the flag off", async () => {
    const db = createClient(stack.apiUrl, KEYS.service, { auth: { persistSession: false } });
    const u = await adult();
    expect(await readRecheckEmail(db, u)).toBe(false);
    await saveRecheckEmail(db, u, true, new Date("2033-06-01T09:00:00Z"));
    expect(await readRecheckEmail(db, u)).toBe(true);
    const sent: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", async send(m) { sent.push(m); return { id: pid("em") }; } };
    const env = { NODE_ENV: "test", KEEPWISE_YEARLY_RECHECK: "1", NOTICES_TOKEN_SECRET: "s".repeat(40) };
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(NOW);
    try {
      const off = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env: { ...env, KEEPWISE_YEARLY_RECHECK: "0" } });
      expect(off.due.recheck).toBe(0);
      expect(sent.filter((m) => m.subject === "Time for your KeepWise yearly re-check")).toHaveLength(0);
      const report = await runNotices(db, sender, { origin: "https://keepwise.uk", now: NOW, dryRun: false, env });
      const mine = sent.filter((m) => m.subject === "Time for your KeepWise yearly re-check");
      expect(report.sent.recheck).toBeGreaterThanOrEqual(1);
      expect(mine.some((m) => m.headers?.["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click")).toBe(true);
      const again = await runNotices(db, sender, { origin: "https://keepwise.uk", now: new Date(NOW.getTime() + DAY), dryRun: false, env });
      expect(again.sent.recheck).toBe(0);
      const ledger = await rows("select 1 from notice_sends where user_id = $1 and kind = 'recheck' and state = 'sent'", [u]);
      expect(ledger).toHaveLength(1);
    } finally { vi.useRealTimers(); }
  });
});
