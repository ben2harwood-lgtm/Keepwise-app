/**
 * KW-S2 household access (`npm run test:db`): supabase/migrations/kws_household_access.sql on real PostgreSQL.
 * An adult in a member's approved sync household gets that member's access window, and nothing else does.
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "household"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3996", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const b64 = (n: number) => randomBytes(n).toString("base64");
const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "")}`;
async function adult() {
  const subject = randomUUID();
  return (await rows<{ id: string }>("insert into users (email, auth_subject) values ($1, $2) returning id",
    [`h-${subject}@example.test`, subject]))[0].id;
}
/** A paid auto-renewing membership for this adult, open from `starts` until `ends` (refunded closes it; endedAt cuts it short). */
async function member(user: string, starts: string, ends: string, refunded = false, endedAt: string | null = null) {
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, plan, price_id, amount_pence,
    period_start, period_end, session_id) select id, auth_subject, 'system', 'family-year', 'price_madeup', 9900, $2::timestamptz, $2::timestamptz + interval '1 year', $3
    from users where id = $1 returning id`, [user, starts, id("cs_test")]);
  const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, ended_at, status_at) values ($1, $2, $3, 'family-year', $6, $4, $5, $7, now()) returning id`,
    [user, intent.id, id("sub"), starts, ends, endedAt ? "canceled" : "trialing", endedAt]);
  await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end,
    refunded, refunded_at) values ($1, $2, $3, 9900, 'GBP', false, $4::timestamptz - interval '1 day', $5, $6, case when $6 then now() end)`,
    [id("in"), sub.id, id("pi"), starts, ends, refunded]);
  // Team 12: the purchase confirmation was given, which opens access (kwn_confirmation.sql).
  await rows(`insert into notice_sends(user_id, kind, key, state, attempts, claimed_at, first_claimed_at, sent_at, provider_id)
  select s.user_id, 'purchase_confirmation_copy', p.invoice_id, 'sent', 1, now(), now(), now(), 'test'
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where not p.renewal and s.user_id is not null
  on conflict (kind, key) do nothing;
insert into kws_start_requests(intent_id, requested_at, wording)
  select s.intent_id, p.paid_at - interval '1 minute', case when (p.paid_at at time zone 'Europe/London')::date < date '2027-01-01' then '2026-12-11.2' else '2027-01-01.1' end
  from billing_payments p join billing_subscriptions s on s.id = p.subscription_id where not p.renewal and s.intent_id is not null
    and not exists (select 1 from kws_start_requests r where r.intent_id = s.intent_id and r.requested_at <= p.paid_at)`);
}
async function home() {
  return (await rows<{ id: string }>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id",
    [b64(12), b64(24 * 1024 + 16)]))[0].id;
}
async function device(household: string, user: string, status: "active" | "pending" = "active") {
  return (await rows<{ id: string }>(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, $4, case when $4 = 'active' then '{"v":1}'::jsonb end, case when $4 = 'active' then 1 end) returning id`,
    [household, user, b64(91), status]))[0].id;
}
const windowOf = async (user: string) =>
  (await rows<{ access_starts: Date; access_ends: Date }>("select * from kws_household_window($1)", [user]))
    .map(w => [w.access_starts.toISOString(), w.access_ends.toISOString()]);

describe("kws_household_window", () => {
  it("an approved adult in a member's household gets the member's window; nobody else does", async () => {
    const payer = await adult(); const joiner = await adult(); const pending = await adult(); const outsider = await adult();
    await member(payer, "2027-01-18T00:00:00Z", "2028-01-18T00:00:00Z");
    const h = await home();
    await device(h, payer); await device(h, joiner); await device(h, pending, "pending");
    expect(await windowOf(joiner)).toEqual([["2027-01-18T00:00:00.000Z", "2028-01-18T00:00:00.000Z"]]);
    expect(await windowOf(pending)).toEqual([]); // a join request opens nothing until a device approves it
    expect(await windowOf(outsider)).toEqual([]);
    expect(await windowOf(payer)).toEqual([]); // the payer's own window comes from kws_access_window, never from itself
    // The payer's browser leaving closes it at once.
    await rows("delete from sync_devices where user_id = $1", [payer]);
    expect(await windowOf(joiner)).toEqual([]);
  });

  it("takes the latest window among several members, and a refunded membership shares nothing", async () => {
    const a = await adult(); const b = await adult(); const c = await adult(); const joiner = await adult();
    await member(a, "2027-01-18T00:00:00Z", "2028-01-18T00:00:00Z");
    await member(b, "2027-03-01T00:00:00Z", "2028-03-01T00:00:00Z");
    await member(c, "2027-01-18T00:00:00Z", "2029-01-18T00:00:00Z", true);
    const h = await home();
    for (const u of [a, b, c, joiner]) await device(h, u);
    expect(await windowOf(joiner)).toEqual([["2027-03-01T00:00:00.000Z", "2028-03-01T00:00:00.000Z"]]);
  });

  it("a household window is not passed on through a second household (no chains)", async () => {
    const payer = await adult(); const bridge = await adult(); const far = await adult();
    await member(payer, "2027-01-18T00:00:00Z", "2028-01-18T00:00:00Z");
    const one = await home(); const two = await home();
    await device(one, payer); await device(one, bridge); await device(two, bridge); await device(two, far);
    expect(await windowOf(bridge)).toHaveLength(1);
    expect(await windowOf(far)).toEqual([]);
  });

  it("is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_household_window(uuid)', 'execute') as ok", [role]);
      expect(r.ok).toBe(false);
    }
    const [svc] = await rows<{ ok: boolean }>("select has_function_privilege('service_role', 'kws_household_window(uuid)', 'execute') as ok");
    expect(svc.ok).toBe(true);
  });

  it("an open window wins over a later one that has not started yet", async () => {
    const founding = await adult(); const current = await adult(); const joiner = await adult();
    const later = new Date(Date.now() + 40 * 86400e3).toISOString(); const laterEnd = new Date(Date.now() + 400 * 86400e3).toISOString();
    const begun = new Date(Date.now() - 10 * 86400e3).toISOString(); const end = new Date(Date.now() + 300 * 86400e3).toISOString();
    await member(founding, later, laterEnd); await member(current, begun, end);
    const h = await home();
    for (const u of [founding, current, joiner]) await device(h, u);
    expect(await windowOf(joiner)).toEqual([[new Date(begun).toISOString(), new Date(end).toISOString()]]);
  });

  it("an ended membership shares only its ended window, and erasing a co-member or removing one of two browsers is handled", async () => {
    const payer = await adult(); const joiner = await adult(); const other = await adult();
    await member(payer, "2025-01-18T00:00:00Z", "2026-01-18T00:00:00Z", false, "2025-06-01T00:00:00Z");
    const h = await home();
    await device(h, payer); const first = await device(h, joiner); await device(h, joiner); await device(h, other);
    expect(await windowOf(joiner)).toEqual([["2025-01-18T00:00:00.000Z", "2025-06-01T00:00:00.000Z"]]);
    await rows("delete from sync_devices where id = $1", [first]); // one of the joiner's two browsers goes
    expect(await windowOf(joiner)).toHaveLength(1);
    // Erasing an adult with no membership (the real erasure path) removes only their browsers.
    const [{ auth_subject }] = await rows<{ auth_subject: string }>("select auth_subject from users where id = $1", [other]);
    await rows("select kwe_erase_account($1::uuid, $2, '[]'::jsonb)", [auth_subject, createHash("sha256").update(randomUUID()).digest("hex")]);
    expect(await rows("select 1 from sync_devices where user_id = $1", [other])).toEqual([]);
    expect(await windowOf(joiner)).toHaveLength(1);
    expect(await rows("select * from kws_household_window(null)")).toEqual([]);
  });

  it("runs for the service role through the data API and is refused to anon", async () => {
    const payer = await adult(); const joiner = await adult();
    await member(payer, "2027-01-18T00:00:00Z", "2028-01-18T00:00:00Z");
    const h = await home(); await device(h, payer); await device(h, joiner);
    const call = (key: string) => fetch(`${stack.env.SUPABASE_URL}/rest/v1/rpc/kws_household_window`, { method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ adult: joiner }) });
    const ok = await call(stack.env.SUPABASE_SERVICE_ROLE_KEY);
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual([{ access_starts: expect.stringContaining("2027-01-18"), access_ends: expect.stringContaining("2028-01-18") }]);
    expect((await call(stack.env.SUPABASE_ANON_KEY)).status).not.toBe(200);
  });
});
