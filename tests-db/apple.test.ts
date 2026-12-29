/** Apple in-app subscriptions (`npm run test:db`): supabase/migrations/kwa_apple.sql on real PostgreSQL, with kwa_r85_fixes.sql. Made-up people and purchases only. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomBytes, randomUUID } from "node:crypto";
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
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "apple"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3991", reset: true });
});
afterAll(async () => { await stack?.stop(); });

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const rows = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await stack.sql(sql, args)).rows as T[];
const value = async <T>(sql: string, args: unknown[] = []) => Object.values((await rows(sql, args))[0] ?? {})[0] as T;
let n = 0;
const number = () => `2000000${Date.now()}${++n}`;

async function adult(signedInDays = 0) {
  const subject = randomUUID();
  await rows("insert into auth.users(id, email, created_at, last_sign_in_at) values ($1, $2, $3, $3)", [subject, `a-${subject}@example.test`, at(signedInDays)]);
  const id = await value<string>("insert into users(email, auth_subject, created_at) values ($1, $2, $3) returning id", [`a-${subject}@example.test`, subject, at(signedInDays)]);
  return { id, subject };
}
const b64 = (bytes: number) => randomBytes(bytes).toString("base64");
async function household(...people: string[]) {
  const home = await value<string>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id", [b64(12), b64(24 * 1024 + 16)]);
  for (const person of people) await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [home, person, b64(91)]);
}
interface Report { original: string; token?: string | null; from?: number; to?: number; payment?: string; signed?: string; [key: string]: unknown }
const report = ({ original, token = null, from = -5, to = 25, payment = number(), signed = at(0), ...more }: Report) => ({
  original, token, environment: "Production", own_only: false, plan: "family-month", status: to > 0 ? "active" : "expired", auto_renew: to > 0,
  grace_until: null, signed_at: signed, ...more,
  transactions: more.transactions ?? [{ id: payment, token, purchased_at: at(from), expires_at: at(to), price_milli: 11000, currency: "GBP",
    signed_at: signed, revoked_at: more.revoked ?? null, replaced: false }],
});
const apply = (r: Report) => value<{ outcome: string; access?: string; until?: string }>("select kwa_apply($1)", [report(r)]);
const open = async (id: string) => (await rows<{ open: boolean; via_apple: boolean }>(
  "select access_starts <= now() and access_ends > now() as open, via_apple from kws_access_window($1)", [id]))[0];
const start = (id: string, sharing = true, signIn: number | null = null) => value<string | null>("select kwa_start($1, 'uk.keepwise.family.monthly', $2, $3)", [id, sharing, signIn]);
const buyOnWeb = (subject: string) => rows<{ id: string }>("select (kws_create_intent($1, 'family-month', 'price_madeup', 1100, null)).id", [subject]);
/** A paid web subscription, running unless told otherwise. */
async function web(person: { id: string; subject: string }, more: { ended?: number; stopping?: boolean } = {}) {
  const [intent] = await buyOnWeb(person.subject); const tag = randomUUID().replace(/-/g, "");
  await rows("select kw005_bind_session($1, $2)", [intent.id, `cs_test_${tag}`]);
  const sub = await value<string>(`insert into billing_subscriptions(user_id, auth_subject, intent_id, provider_subscription, plan, status, access_starts,
    current_period_end, status_at, contract_made, ended_at, cancel_at_period_end) values ($1, $2, $3, $4, 'family-month', $5, $6, $7, now(), $6, $8, $9) returning id`,
    [person.id, person.subject, intent.id, `sub_${tag}`, more.ended === undefined ? "active" : "canceled", at(-40), at(more.ended ?? 20),
      more.ended === undefined ? null : at(more.ended), more.stopping ?? false]);
  await rows(`insert into billing_payments(invoice_id, subscription_id, payment_id, amount_pence, currency, renewal, paid_at, period_end)
    values ($1, $2, $3, 1100, 'GBP', false, $4, $5)`, [`in_${tag}`, sub, `pi_${tag}`, at(-40), at(more.ended ?? 20)]);
  await rows("update billing_intents set paid_at = $2, payment_id = $3 where id = $1", [intent.id, at(-40), `pi_${tag}`]);
}
const alerts = (kind: string) => rows<{ key: string }>("select key from kwa_alerts where kind = $1", [kind]);

describe("what Apple has been paid for", () => {
  it("opens the pages to the end of the paid time, and a renewal carries on", async () => {
    const a = await adult(); const original = number();
    expect(await apply({ original, token: a.id, from: -20, to: 10 })).toMatchObject({ outcome: "recorded", access: "open" });
    expect(await open(a.id)).toEqual({ open: true, via_apple: true });
    const renewed = await apply({ original, token: a.id, from: 10, to: 40, signed: at(0) });
    expect(Date.parse(renewed.until!)).toBeGreaterThan(Date.now() + 39 * DAY);
    expect(await value("select count(*)::int from kwa_transactions t join kwa_subscriptions s on s.id = t.subscription_id where s.user_id = $1", [a.id])).toBe(2);
  });
  it("closes them when it ends, is refunded or is waiting for a payment, and keeps Apple's grace time", async () => {
    const a = await adult(); const original = number(); const payment = number();
    await apply({ original, token: a.id, payment, from: -31, to: -1, status: "retry" });
    expect((await open(a.id)).open).toBe(false);
    await apply({ original, token: a.id, payment, from: -31, to: -1, status: "grace", grace_until: at(5) });
    expect((await open(a.id)).open).toBe(true);
    await apply({ original, token: a.id, from: -1, to: 29, payment: `${payment}9` });
    expect((await open(a.id)).open).toBe(true);
    expect(await apply({ original, token: a.id, from: -1, to: 29, payment: `${payment}9`, status: "revoked", auto_renew: false, revoked: at(0) }))
      .toMatchObject({ outcome: "recorded", access: "ended" });
    expect((await open(a.id)).open).toBe(false);
  });
  it("never lets an older report undo a newer one, and deals with each message once", async () => {
    const a = await adult(); const original = number(); const payment = number(); const id = randomUUID();
    await apply({ original, token: a.id, payment, status: "revoked", auto_renew: false, revoked: at(-0.1), signed: at(-0.01), notification: { id, kind: "REFUND", subtype: null } });
    await apply({ original, token: a.id, payment, signed: at(-1) });
    expect((await open(a.id))?.open ?? false).toBe(false);
    expect(await apply({ original, token: a.id, payment, notification: { id, kind: "REFUND", subtype: null } })).toEqual({ outcome: "repeat" });
    expect((await open(a.id))?.open ?? false).toBe(false);
  });
  it("counts a change of plan once, so a refund of the new one doesn't leave the old one open", async () => {
    const a = await adult(); const original = number(); const next = number();
    await apply({ original, token: a.id, from: -5, to: 25 });
    await apply({ original, token: a.id, payment: next, from: 0, to: 365, plan: "plus-year", signed: at(0) });
    await apply({ original, token: a.id, payment: next, from: 0, to: 365, plan: "plus-year", status: "revoked", auto_renew: false, revoked: at(0) });
    expect((await open(a.id))?.open ?? false).toBe(false);
  });
  it("counts it once in whichever order the two payments are reported", async () => {
    const a = await adult(); const original = number(); const next = { original, token: a.id, payment: number(), from: 0, to: 365, plan: "plus-year" };
    await apply({ ...next, signed: at(-0.01) });
    await apply({ original, token: a.id, from: -5, to: 25, signed: at(-0.02) }); // The older payment, late.
    await apply({ ...next, status: "revoked", auto_renew: false, revoked: at(0) });
    expect((await open(a.id))?.open ?? false).toBe(false);
  });
  it("refuses a report from the future or from the other environment", async () => {
    const a = await adult(); const original = number();
    await expect(apply({ original, token: a.id, signed: at(1) })).rejects.toThrow("apple_report");
    await apply({ original, token: a.id });
    await expect(apply({ original, token: a.id, environment: "Sandbox" })).rejects.toThrow("apple_report");
  });
});

describe("asking whether an adult could buy, without starting", () => {
  it("gives the start route's own answer and holds nothing", async () => {
    const may = (id: string) => value<string | null>("select kwa_billing_source($1, true)", [id]);
    const holds = (id: string) => value<number>("select count(*)::int from kwa_reservations where user_id = $1", [id]);
    const free = await adult(), payer = await adult(), late = await adult(), onWeb = await adult(), back = await adult();
    await apply({ original: number(), token: payer.id });
    await apply({ original: number(), token: late.id, from: -31, to: -1, status: "retry" });
    await web(onWeb);
    await web(back, { ended: -5 });
    for (const [person, why] of [[free, null], [payer, "apple"], [late, "apple"], [onWeb, "stripe"], [back, null]] as const) {
      expect(await may(person.id)).toBe(why);
      expect(await holds(person.id)).toBe(0);
      expect(await start(person.id)).toBe(why);
    }
    for (const [role, allowed] of [["service_role", true], ["anon", false], ["authenticated", false]] as const)
      expect(await value("select has_function_privilege($1, 'kwa_billing_source(uuid,boolean)', 'execute')", [role]), role).toBe(allowed);
  });
});

describe("whose it is", () => {
  it("belongs to the account Apple names, whoever sends it", async () => {
    const [a, b] = [await adult(), await adult()]; const original = number();
    expect(await apply({ original, token: a.id, claimer: b.id, restore: true, fresh: true })).toEqual({ outcome: "other_account" });
    expect((await open(a.id)).open).toBe(true); expect(await open(b.id)).toBeUndefined();
    expect(await apply({ original, token: a.id, claimer: a.id })).toMatchObject({ outcome: "recorded" });
  });
  it("bought with no account, is never given to whoever sends it, and support is told once", async () => {
    const [a, b] = [await adult(), await adult()]; const original = number(); const payment = number(); const before = (await alerts("no_account")).length;
    expect(await apply({ original, payment })).toMatchObject({ outcome: "unclaimed" });
    for (const person of [a, b]) expect(await apply({ original, payment, claimer: person.id, restore: true, fresh: true })).toEqual({ outcome: "needs_support" });
    expect(await open(a.id)).toBeUndefined(); expect((await alerts("no_account")).length).toBe(before + 1);
    // Once support has checked whose it is and Apple holds that account, Restore records it. Later messages with no account change nothing.
    expect(await apply({ original, payment, token: a.id, claimer: a.id, restore: true })).toMatchObject({ outcome: "recorded", access: "open" });
    expect(await apply({ original, from: 25, to: 55 })).toMatchObject({ outcome: "recorded" });
  });
  it("can't be claimed once it is over", async () => {
    const a = await adult();
    expect(await apply({ original: number(), from: -40, to: -10, claimer: a.id, restore: true, fresh: true })).toEqual({ outcome: "needs_support" });
  });
  it("moves on when the same Apple account buys for a new KeepWise account, and shows neither the other's payments", async () => {
    const [a, b] = [await adult(), await adult()]; const original = number();
    await apply({ original, token: a.id, from: -60, to: -30, signed: at(-0.5) });
    expect(await apply({ original, token: b.id, from: -1, to: 29 })).toMatchObject({ outcome: "recorded", access: "open" });
    expect((await open(a.id)).open).toBe(false); expect((await open(b.id)).open).toBe(true);
    for (const person of [a, b]) {
      const held = await value<{ payments: unknown[] }[]>("select kwa_export($1)", [person.id]);
      expect(held).toHaveLength(1); expect(held[0].payments).toHaveLength(1);
    }
  });
  it("after the account is deleted, nothing is written back and nobody can claim it, but buying again works", async () => {
    const [a, b] = [await adult(), await adult()]; const original = number(); const payment = number();
    await apply({ original, token: a.id, payment });
    await rows("select kwe_erase_account($1, $2)", [a.subject, "a".repeat(64)]);
    expect(await rows("select 1 from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([]);
    expect(await apply({ original, token: a.id, payment })).toEqual({ outcome: "forgotten" });
    expect(await apply({ original, payment, claimer: b.id, restore: true, fresh: true })).toEqual({ outcome: "needs_support" });
    expect(await rows("select 1 from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([]);
    expect(JSON.stringify(await rows("select * from kwa_forgotten"))).not.toContain(original);
    expect(await apply({ original, token: b.id, from: 25, to: 55 })).toMatchObject({ outcome: "recorded" });
  });
});

describe("one membership for a household", () => {
  it("lets one of two adults who ask at the same moment go ahead", async () => {
    const [a, b] = [await adult(), await adult()]; await household(a.id, b.id);
    expect((await Promise.all([start(a.id), start(b.id)])).sort()).toEqual([null, "pending"].sort());
    await rows("update kwa_reservations set until = now() - interval '1 second'");
    expect(await start(b.id)).toBeNull();
  });
  it("holds an adult's second sign-in back, and lets the first try again after closing Apple's sheet", async () => {
    const a = await adult();
    expect((await Promise.all([start(a.id, true, 1), start(a.id, true, 2)])).sort()).toEqual([null, "pending"].sort());
    await rows("delete from kwa_reservations where user_id = $1", [a.id]);
    expect(await start(a.id, true, 1)).toBeNull(); expect(await start(a.id, true, 1)).toBeNull(); expect(await start(a.id, true, 2)).toBe("pending");
    await rows("update kwa_reservations set until = now() - interval '1 second' where user_id = $1", [a.id]);
    expect(await start(a.id, true, 2)).toBeNull();
  });
  it("keeps a purchase waiting when Apple reports an older subscription that has ended (Astra roll-96 Q03 J01-5)", async () => {
    const a = await adult(); const old = { original: number(), token: a.id, payment: number(), from: -40, to: -10, status: "expired", auto_renew: false };
    await apply(old); expect(await start(a.id, true, 1)).toBeNull();
    await apply(old); expect(await start(a.id, true, 2)).toBe("pending");
    await expect(buyOnWeb(a.subject)).rejects.toThrow("apple_membership");
    await apply({ original: number(), token: a.id });
    expect(await value("select count(*)::int from kwa_reservations where user_id = $1", [a.id])).toBe(0);
  });
  it("keeps the web checkout closed while Apple retries a co-member's payment", async () => {
    const [a, b, t, u] = [await adult(), await adult(), await adult(), await adult()]; await household(a.id, b.id); await household(t.id, u.id);
    const original = number(); await apply({ original, token: a.id, from: -31, to: -1, status: "retry", auto_renew: true });
    await expect(buyOnWeb(b.subject)).rejects.toThrow("apple_membership");
    await apply({ original, token: a.id, from: -31, to: -1, status: "expired", auto_renew: false }); expect(await buyOnWeb(b.subject)).toHaveLength(1);
    await apply({ original: number(), token: t.id, from: -31, to: -1, status: "retry", auto_renew: true, environment: "Sandbox", own_only: true });
    expect(await buyOnWeb(u.subject)).toHaveLength(1);
  });
  it("tells support when one adult pays from two Apple Accounts", async () => {
    const a = await adult(); await apply({ original: number(), token: a.id }); const twice = async () => (await value<{ twice: boolean }>("select kwa_standing($1)", [a.id])).twice;
    expect(await twice()).toBe(false);
    const second = number(); await apply({ original: second, token: a.id }); expect(await twice()).toBe(true);
    const id = await value<string>("select id from kwa_subscriptions where original_transaction_id = $1", [second]);
    expect((await alerts("paying_twice")).filter(x => x.key === `twice:${id}`)).toHaveLength(1);
  });
  it("tells support once when a reviewer account is charged, without Apple's number", async () => {
    const original = number(); await rows("select kwa_reviewer_charged($1)", [original]); await rows("select kwa_reviewer_charged($1)", [original]);
    const told = await alerts("reviewer_charged"); expect(told).toHaveLength(1); expect(told[0].key).toMatch(/^reviewer:[0-9a-f]{16}$/); expect(told[0].key).not.toContain(original);
  });
  it("says why, for each way to be covered already", async () => {
    const people = await Promise.all(Array.from({ length: 6 }, () => adult()));
    const [apple, stripe, covered, half, year, over] = people;
    await apply({ original: number(), token: apple.id }); expect(await start(apple.id)).toBe("apple");
    await web(stripe); expect(await start(stripe.id)).toBe("stripe");
    await household(stripe.id, covered.id); expect(await start(covered.id)).toBe("household"); expect(await start(covered.id, false)).toBeNull();
    await buyOnWeb(half.subject); expect(await start(half.id)).toBe("checkout_open");
    await rows("insert into kw_founding_grants(label, code_hash, expires_at, recipient_id, redeemed_at, ends_at) values ('t', null, now(), $1, now(), $2)", [year.id, at(200)]);
    expect(await start(year.id)).toBe("founding");
    await rows("update kw_founding_grants set ends_at = $2 where recipient_id = $1", [year.id, at(20)]); expect(await start(year.id)).toBeNull();
    await web(over, { ended: -3 }); expect(await start(over.id)).toBeNull();
  });
  it("closes the web checkout while Apple is running or its sheet may be open, for the whole household", async () => {
    const [a, b, c] = [await adult(), await adult(), await adult()]; await household(a.id, b.id);
    await start(a.id);
    await expect(buyOnWeb(b.subject)).rejects.toThrow("apple_membership"); await expect(buyOnWeb(a.subject)).rejects.toThrow("apple_membership");
    await apply({ original: number(), token: a.id });
    expect(await value("select count(*)::int from kwa_reservations where user_id = $1", [a.id])).toBe(0);
    await expect(buyOnWeb(b.subject)).rejects.toThrow("apple_membership");
    // A checkout already made can't be given a payment page once Apple's sheet is open.
    const [intent] = await buyOnWeb(c.subject);
    await rows("update billing_intents set created_at = now() - interval '20 minutes' where id = $1", [intent.id]);
    expect(await start(c.id)).toBeNull();
    await expect(rows("select kw005_bind_session($1, 'cs_test_later')", [intent.id])).rejects.toThrow("apple_membership");
  });
  it("covers the household, and a tester's purchase covers only the tester", async () => {
    const [a, b, t, u] = [await adult(), await adult(), await adult(), await adult()]; await household(a.id, b.id); await household(t.id, u.id);
    await apply({ original: number(), token: a.id });
    expect(await rows("select 1 from kws_household_window($1) where access_ends > now()", [b.id])).toHaveLength(1);
    await apply({ original: number(), token: t.id, environment: "Sandbox", own_only: true });
    expect((await open(t.id)).open).toBe(true);
    expect(await rows("select 1 from kws_household_window($1)", [u.id])).toEqual([]);
  });
  it("keeps the pages open and tells support once when a family pays twice", async () => {
    const a = await adult(); const original = number(); await web(a);
    await apply({ original, token: a.id }); await apply({ original, token: a.id });
    expect((await open(a.id)).open).toBe(true);
    expect((await value<{ twice: boolean }>("select kwa_standing($1)", [a.id])).twice).toBe(true);
    const id = await value<string>("select id from kwa_subscriptions where user_id = $1", [a.id]);
    expect((await alerts("paying_twice")).filter(x => x.key === `twice:${id}`)).toHaveLength(1);
    await rows("update billing_subscriptions set cancel_at_period_end = true where user_id = $1", [a.id]);
    expect((await value<{ twice: boolean }>("select kwa_standing($1)", [a.id])).twice).toBe(false);
  });
});

describe("leaving, and coming back", () => {
  it("can buy on the web once Apple is over, and not before", async () => {
    const a = await adult(); const original = number();
    await apply({ original, token: a.id });
    expect(await value("select kws_can_rejoin($1)", [a.id])).toBe(false);
    await apply({ original, token: a.id, from: -40, to: -10, transactions: [] , status: "expired", auto_renew: false });
    expect(await value("select kws_can_rejoin($1)", [a.id])).toBe(false); // the paid time is still running
    await rows("update kwa_transactions set expires_at = now() - interval '1 day' where subscription_id in (select id from kwa_subscriptions where user_id = $1)", [a.id]);
    expect(await value("select kws_can_rejoin($1)", [a.id])).toBe(true);
    expect(await buyOnWeb(a.subject)).toHaveLength(1);
  });
  it("keeps the account while Apple may still take money, then for 24 months after the last paid day", async () => {
    const due = (id: string) => value<Date | null>("select kws_account_due($1, now())", [id]);
    const [a, b, c] = [await adult(-1000), await adult(-1000), await adult(-1000)]; const original = number(); await household(a.id, b.id);
    expect(await due(c.id)).not.toBeNull();
    await apply({ original, token: a.id, from: -900, to: -5, status: "retry" });
    expect(await due(a.id)).toBeNull();
    await apply({ original, token: a.id, from: -900, to: -5, transactions: [], status: "expired", auto_renew: false });
    expect((await due(a.id))!.getTime()).toBeGreaterThan(Date.now() + 700 * DAY);
    // The adult it covered is kept as long, even though the cover is over.
    expect((await due(b.id))!.getTime()).toBeGreaterThan(Date.now() + 700 * DAY);
  });
  it("notes the cover a refund takes away", async () => {
    const [a, b] = [await adult(), await adult()]; const original = number(); const payment = number(); await household(a.id, b.id);
    await apply({ original, token: a.id, payment });
    await apply({ original, token: a.id, payment, status: "revoked", auto_renew: false, revoked: at(0) });
    expect(await value("select cover_ends from kws_cover_seen where user_id = $1", [b.id])).toBeInstanceOf(Date);
  });
});

describe("the daily check", () => {
  it("takes those looked at longest ago, and keeps its place in Apple's list", async () => {
    const a = await adult(); const original = number(); await apply({ original, token: a.id });
    const due = () => rows<{ original: string }>("select original from kwa_to_check(now(), 200)").then(r => r.some(x => x.original === original));
    expect(await due()).toBe(false);
    await rows("update kwa_subscriptions set checked_at = now() - interval '1 day' where user_id = $1", [a.id]); expect(await due()).toBe(true);
    await rows("select kwa_checked($1)", [original]); expect(await due()).toBe(false);
    await rows("select kwa_note_read('Production', now())"); await rows("select kwa_note_read('Production', now() - interval '2 days')");
    expect((await value<Date>("select kwa_read_to('Production')")).getTime()).toBeGreaterThan(Date.now() - DAY);
  });
  it("clears what no longer matters, and nothing newer", async () => {
    const [id, old] = [randomUUID(), randomUUID()];
    await rows("select kwa_seen($1, 'CONSUMPTION_REQUEST', null)", [id]); await rows("select kwa_seen($1, 'TEST', null)", [old]);
    await rows("update kwa_notifications set seen_at = now() - interval '201 days' where id = $1", [old]);
    await rows("select kwa_tidy(now())");
    expect(await rows("select * from kwa_unseen($1)", [[id, old]])).toEqual([{ kwa_unseen: old }]);
  });
  it("is closed to everyone but the server", async () => {
    for (const role of ["anon", "authenticated"]) {
      for (const name of ["kwa_apply(jsonb)", "kwa_start(uuid,text,boolean,bigint)", "kwa_reviewer_charged(text)", "kwa_paid_elsewhere(uuid)"])
        expect(await value("select has_function_privilege($1, $2, 'execute')", [role, name]), name).toBe(false);
      expect(await value("select has_table_privilege($1, 'kwa_transactions', 'select')", [role])).toBe(false);
    }
    expect(await value("select has_table_privilege('service_role', 'kwa_transactions', 'select')")).toBe(false);
  });
});
