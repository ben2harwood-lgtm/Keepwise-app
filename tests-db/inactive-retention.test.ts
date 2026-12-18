/**
 * KW-S2 retention for accounts with no membership of their own (`npm run test:db`): kws_inactive_retention.sql.
 * Free sign-ups and household members who never paid are deleted 24 months after their last sign-in, never while a
 * household membership covers them; adults with a membership of their own keep the membership rule.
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "inactive"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3995", reset: false });
});
afterAll(async () => { await stack?.stop(); });

async function rows<T = Record<string, unknown>>(sql: string, args: unknown[] = []): Promise<T[]> {
  const result = await stack.sql(sql, args);
  return (Array.isArray(result) ? result : result.rows) as T[];
}
const b64 = (n: number) => randomBytes(n).toString("base64");
const id = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "")}`;
const digest = () => createHash("sha256").update(randomUUID()).digest("hex");
const ago = (days: number) => new Date(Date.now() - days * 86400e3).toISOString();
const AT = new Date(Date.now() - 60e3).toISOString();

/** An adult with a real sign-in account, made `madeDaysAgo` ago and last signed in `signedInDaysAgo` ago (null: never). */
async function adult(madeDaysAgo: number, signedInDaysAgo: number | null) {
  const subject = randomUUID();
  await rows("insert into auth.users (id, email, created_at, last_sign_in_at) values ($1, $2, $3, $4)",
    [subject, `i-${subject}@example.test`, ago(madeDaysAgo), signedInDaysAgo === null ? null : ago(signedInDaysAgo)]);
  const [u] = await rows<{ id: string }>("insert into users (email, auth_subject, created_at) values ($1, $2, $3) returning id",
    [`i-${subject}@example.test`, subject, ago(madeDaysAgo)]);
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
async function household(...users: string[]) {
  const [h] = await rows<{ id: string }>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id", [b64(12), b64(24 * 1024 + 16)]);
  for (const u of users) await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [h.id, u, b64(91)]);
}
const listed = async () => (await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500)", [AT])).map(r => r.user_id);
const erase = (subject: string, proofs: unknown[] = []) =>
  stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz, $4::jsonb)", [subject, digest(), AT, JSON.stringify(proofs)]);
/** An ended auto-renewing membership of their own: paid, then cancelled `endedDaysAgo` days ago. */
async function endedMember(user: string, startedDaysAgo: number, endedDaysAgo: number) {
  await member(user, ago(startedDaysAgo), ago(endedDaysAgo));
  await rows("update billing_subscriptions set status = 'canceled', ended_at = $2 where user_id = $1", [user, ago(endedDaysAgo)]);
}

describe("retention for accounts with no membership of their own", () => {
  it("lists a free account 24 months after its last sign-in, not before, and re-checks a sign-in under lock", async () => {
    const idle = await adult(900, 740);      // last sign-in about 24.3 months ago
    const recent = await adult(900, 700);    // about 23 months ago
    const neverSignedIn = await adult(740, null);
    const fresh = await adult(10, null);
    const list = await listed();
    expect(list).toEqual(expect.arrayContaining([idle.id, neverSignedIn.id]));
    for (const u of [recent.id, fresh.id]) expect(list).not.toContain(u);
    // Signs in again after listing: the locked re-check refuses.
    await rows("update auth.users set last_sign_in_at = now() where id = $1", [neverSignedIn.subject]);
    await expect(erase(neverSignedIn.subject)).rejects.toThrow(/not_lapsed/);
    await expect(erase(recent.subject)).rejects.toThrow(/not_lapsed/);
    await erase(idle.subject);
    expect(await rows("select 1 from users where id = $1", [idle.id])).toEqual([]);
  });

  it("never lists a household member while a membership covers them; after it ends, 24 months run from the last sign-in", async () => {
    const payer = await adult(900, 1); const covered = await adult(900, 800);
    const endedPayer = await adult(1300, 1); const uncovered = await adult(1300, 800);
    const recentEnd = await adult(1300, 1); const user = await adult(1300, 40);
    await member(payer.id, ago(30), new Date(Date.now() + 300 * 86400e3).toISOString());
    await member(endedPayer.id, ago(1200), ago(760));
    await member(recentEnd.id, ago(400), ago(35));
    await household(payer.id, covered.id); await household(endedPayer.id, uncovered.id); await household(recentEnd.id, user.id);
    const list = await listed();
    expect(list).not.toContain(covered.id); expect(list).toContain(uncovered.id);
    // Used the household membership (signed in 40 days ago): kept 24 months from that sign-in.
    expect(list).not.toContain(user.id);
    for (const u of [payer.id, endedPayer.id, recentEnd.id]) expect(list).not.toContain(u); // they signed in yesterday
    await expect(erase(covered.subject)).rejects.toThrow(/not_lapsed/);
    // Removed from a paying household: the cover they had is remembered, so they are kept for 24 months from removal.
    await rows("delete from sync_devices where user_id = $1", [covered.id]);
    expect(await listed()).not.toContain(covered.id);
  });

  it("leaves adults with any membership or payment of their own to the membership rule", async () => {
    const paidOneOff = await adult(900, 800);
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select id, auth_subject, 'system', 'price_madeup', 9900, now() - interval '800 days', now() - interval '435 days', $2,
        now() - interval '800 days', $3 from users where id = $1`, [paidOneOff.id, id("cs_test"), id("pi")]);
    const withPurchase = await adult(900, 800);
    await rows("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', now() - interval '800 days')", [withPurchase.id]);
    const abandoned = await adult(900, 800); // an unpaid checkout is not a membership
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id)
      select id, auth_subject, 'system', 'price_madeup', 9900, now() - interval '800 days', now() - interval '435 days', $2
      from users where id = $1`, [abandoned.id, id("cs_test")]);
    const list = await listed();
    expect(list).not.toContain(paidOneOff.id); expect(list).not.toContain(withPurchase.id); expect(list).toContain(abandoned.id);
    // Erasure needs the server's proof that the abandoned checkout ended; without it the account is held, with it erased.
    await expect(erase(abandoned.subject)).rejects.toThrow(/payment_in_progress/);
    const [intent] = await rows<{ id: string; session_id: string }>("select id, session_id from billing_intents where user_id = $1", [abandoned.id]);
    await expect(erase(abandoned.subject, [{ intent: intent.id, provider_session: "cs_test_wrong" }])).rejects.toThrow(/payment_in_progress/);
    await erase(abandoned.subject, [{ intent: intent.id, provider_session: intent.session_id }]);
    expect(await rows("select 1 from users where id = $1", [abandoned.id])).toEqual([]);
    // The payment record itself is kept, without the adult.
    expect(await rows<{ user_id: string | null }>("select user_id from billing_intents where id = $1", [intent.id])).toEqual([{ user_id: null }]);
  });

  it("keeps a former payer while a partner's household membership covers them, then 24 months from their last sign-in", async () => {
    // Paid in year 1, ended about 25 months ago, has not signed in for 26 months; the partner's membership covers them.
    const former = await adult(1300, 800); const partner = await adult(1300, 1);
    await endedMember(former.id, 1130, 765);
    await member(partner.id, ago(30), new Date(Date.now() + 300 * 86400e3).toISOString());
    await household(former.id, partner.id);
    expect(await listed()).not.toContain(former.id);
    await expect(erase(former.subject)).rejects.toThrow(/not_lapsed/);
    // Cover ended (the partner's membership ended 40 days ago) but they used it, signing in 40 days ago: not yet due.
    const formerB = await adult(1300, 40); const partnerB = await adult(1300, 1);
    await endedMember(formerB.id, 1130, 765); await endedMember(partnerB.id, 400, 40);
    await household(formerB.id, partnerB.id);
    const [{ due }] = await rows<{ due: Date }>("select kws_account_due($1, $2::timestamptz) as due", [formerB.id, AT]);
    expect(new Date(due).getTime()).toBeGreaterThan(Date.now() + 600 * 86400e3);
    expect(await listed()).not.toContain(formerB.id);
    // With no household and no sign-in since, the former payer is due on their own membership's anniversary as before;
    // one who signed in since is kept 24 months from that sign-in.
    const alone = await adult(1300, 770); await endedMember(alone.id, 1130, 765);
    const back = await adult(1300, 5); await endedMember(back.id, 1130, 765);
    const list = await listed();
    expect(list).toContain(alone.id); expect(list).not.toContain(back.id);
  });

  it("works each anniversary out on its own, so a leap day never brings the date forward", async () => {
    const u = await adult(10, 5);
    await rows("update users set created_at = '2024-02-28T23:00:00Z' where id = $1", [u.id]);
    await rows("update auth.users set created_at = '2024-02-28T23:00:00Z', last_sign_in_at = '2024-02-29T01:00:00Z' where id = $1", [u.subject]);
    const [{ due }] = await rows<{ due: Date }>("select kws_seen_due($1) as due", [u.id]);
    expect(new Date(due).toISOString()).toBe("2026-02-28T23:00:00.000Z");
  });

  it("is service-only", async () => {
    for (const fn of ["kws_seen_due(uuid)", "kws_inactive_due(uuid,timestamptz)", "kws_account_due(uuid,timestamptz)"]) for (const role of ["anon", "authenticated"]) {
      const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, $2, 'execute') as ok", [role, fn]);
      expect(r.ok).toBe(false);
    }
  });

  it("lists and erases for the service role through the data API, and refuses anon", async () => {
    const idle = await adult(900, 760);
    const call = (fn: string, key: string, body: unknown) => fetch(`${stack.env.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) });
    const listing = { at: AT, max_rows: 500 };
    expect((await call("kws_lapsed_members", stack.env.SUPABASE_ANON_KEY, listing)).status).not.toBe(200);
    const ok = await call("kws_lapsed_members", stack.env.SUPABASE_SERVICE_ROLE_KEY, listing);
    expect(ok.status).toBe(200);
    expect((await ok.json() as { user_id: string }[]).map(r => r.user_id)).toContain(idle.id);
    const eraseBody = { subject: idle.subject, receipt_hash: digest(), at: AT, terminal_proofs: [] };
    expect((await call("kws_erase_lapsed", stack.env.SUPABASE_ANON_KEY, eraseBody)).status).not.toBe(200);
    expect(await rows("select 1 from users where id = $1", [idle.id])).toHaveLength(1);
    const erased = await call("kws_erase_lapsed", stack.env.SUPABASE_SERVICE_ROLE_KEY, eraseBody);
    expect(erased.status).toBeLessThan(300);
    expect(await rows("select 1 from users where id = $1", [idle.id])).toEqual([]);
  });
});
