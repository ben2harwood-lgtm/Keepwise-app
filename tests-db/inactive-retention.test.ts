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
  const [intent] = await rows<{ id: string }>(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence,
    period_start, period_end, session_id) select id, auth_subject, 'system', 'price_madeup', 7900, $2::timestamptz,
    $2::timestamptz + interval '1 year', $3 from users where id = $1 returning id`, [user, starts, id("cs_test")]);
  const [sub] = await rows<{ id: string }>(`insert into billing_subscriptions(user_id, intent_id, provider_subscription, plan, status,
    access_starts, current_period_end, status_at) values ($1, $2, $3, 'founding', 'active', $4, $5, now()) returning id`,
    [user, intent.id, id("sub"), starts, ends]);
  await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
    values ($1, $2, $3, 7900, 'GBP', false, $4::timestamptz - interval '1 day', $5)`, [id("in"), sub.id, id("pi"), starts, ends]);
}
async function household(...users: string[]) {
  const [h] = await rows<{ id: string }>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id", [b64(12), b64(24 * 1024 + 16)]);
  for (const u of users) await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [h.id, u, b64(91)]);
}
const listed = async () => (await rows<{ user_id: string }>("select * from kws_lapsed_members($1::timestamptz, 500)", [AT])).map(r => r.user_id);
const erase = (subject: string) => stack.sql("select kws_erase_lapsed($1::uuid, $2, $3::timestamptz)", [subject, digest(), AT]);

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

  it("never lists a household member while a membership covers them, and does once it has ended", async () => {
    const payer = await adult(900, 1); const covered = await adult(900, 800);
    const endedPayer = await adult(1300, 1); const uncovered = await adult(1300, 800);
    const recentEnd = await adult(1300, 1); const graced = await adult(1300, 800);
    await member(payer.id, ago(30), new Date(Date.now() + 300 * 86400e3).toISOString());
    await member(endedPayer.id, ago(1200), ago(760));
    await member(recentEnd.id, ago(400), ago(35));
    await household(payer.id, covered.id); await household(endedPayer.id, uncovered.id); await household(recentEnd.id, graced.id);
    const list = await listed();
    expect(list).not.toContain(covered.id); expect(list).toContain(uncovered.id);
    // Household access ended 35 days ago: 24 months run from then, not from the old sign-in.
    expect(list).not.toContain(graced.id);
    for (const u of [payer.id, endedPayer.id, recentEnd.id]) expect(list).not.toContain(u); // the membership rule applies to them
    await expect(erase(covered.subject)).rejects.toThrow(/not_lapsed/);
  });

  it("leaves adults with any membership or payment of their own to the membership rule", async () => {
    const paidOneOff = await adult(900, 800);
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id, paid_at, payment_id)
      select id, auth_subject, 'system', 'price_madeup', 7900, now() - interval '800 days', now() - interval '435 days', $2,
        now() - interval '800 days', $3 from users where id = $1`, [paidOneOff.id, id("cs_test"), id("pi")]);
    const withPurchase = await adult(900, 800);
    await rows("insert into purchases(user_id, tier, status, purchased_at) values ($1, 'system', 'paid', now() - interval '800 days')", [withPurchase.id]);
    const abandoned = await adult(900, 800); // an unpaid checkout is not a membership
    await rows(`insert into billing_intents(user_id, auth_subject, tier, price_id, amount_pence, period_start, period_end, session_id)
      select id, auth_subject, 'system', 'price_madeup', 7900, now() - interval '800 days', now() - interval '435 days', $2
      from users where id = $1`, [abandoned.id, id("cs_test")]);
    const list = await listed();
    expect(list).not.toContain(paidOneOff.id); expect(list).not.toContain(withPurchase.id); expect(list).toContain(abandoned.id);
  });

  it("is service-only", async () => {
    for (const role of ["anon", "authenticated"]) {
      const [r] = await rows<{ ok: boolean }>("select has_function_privilege($1, 'kws_inactive_due(uuid,timestamptz)', 'execute') as ok", [role]);
      expect(r.ok).toBe(false);
    }
  });
});
