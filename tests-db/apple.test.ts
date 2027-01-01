/** Apple in-app subscriptions (`npm run test:db`): supabase/migrations/kwa_apple.sql on real PostgreSQL, with kwa_r85_fixes.sql, kwa_r106_fixes.sql and kwa_r113_fixes.sql. Made-up people and purchases only. */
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

async function adult(signedInDays = 0, email?: string) {
  const subject = randomUUID(); email ??= `a-${subject}@example.test`;
  await rows("insert into auth.users(id, email, created_at, last_sign_in_at) values ($1, $2, $3, $3)", [subject, email, at(signedInDays)]);
  const id = await value<string>("insert into users(email, auth_subject, created_at) values ($1, $2, $3) returning id", [email, subject, at(signedInDays)]);
  return { id, subject, email };
}
const b64 = (bytes: number) => randomBytes(bytes).toString("base64");
async function household(...people: string[]) {
  const home = await value<string>("insert into sync_households(iv, ciphertext) values ($1, $2) returning id", [b64(12), b64(24 * 1024 + 16)]);
  for (const person of people) await rows(`insert into sync_devices(household_id, user_id, public_key, status, wrapped_key, key_epoch)
    values ($1, $2, $3, 'active', '{"v":1}'::jsonb, 1)`, [home, person, b64(91)]);
}
interface Report { original: string; token?: string | null; from?: number; to?: number; payment?: string; signed?: string; [key: string]: unknown }
const report = ({ original, token = null, from = -5, to = 25, payment = number(), signed = at(0), ...more }: Report) => ({
  original, token, product: "uk.keepwise.family.monthly", environment: "Production", own_only: false, plan: "family-month", status: to > 0 ? "active" : "expired", auto_renew: to > 0,
  grace_until: null, signed_at: signed, ...more,
  transactions: more.transactions ?? [{ id: payment, token, purchased_at: at(from), expires_at: at(to), price_milli: 11000, currency: "GBP",
    signed_at: signed, revoked_at: more.revoked ?? null, replaced: false }],
});
const apply = (r: Report) => value<{ outcome: string; access?: string; until?: string }>("select kwa_apply($1)", [report(r)]);
const open = async (id: string) => (await rows<{ open: boolean; via_apple: boolean }>(
  "select access_starts <= now() and access_ends > now() as open, via_apple from kws_access_window($1)", [id]))[0];
/** An attempt a test numbers itself, so the same number is the same attempt. */
const attempt = (which: number) => `00000000-0000-4000-8000-${String(which).padStart(12, "0")}`;
const start = (id: string, sharing = true, which = 1, reviewing = false) => value<string | null>("select kwa_start($1, 'uk.keepwise.family.monthly', $2, $3, $4)", [id, sharing, attempt(which), reviewing]);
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
/** The catch-up has dealt with everything in Apple's list up to now, or has never run. */
const caughtUp = () => rows("select kwa_note_read('Production', clock_timestamp())"), neverRun = () => rows("delete from kwa_runs");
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

describe("a purchase whose account has gone (roll-113)", () => {
  const gone = async () => { const a = await adult(); await rows("select kwe_erase_account($1, $2)", [a.subject, randomBytes(32).toString("hex")]); return a; };
  const told = async (original: string) => (await rows<{ closed_at: Date | null }>("select closed_at from kwa_alerts where key = 'unknown:' || left(kwa_fingerprint($1), 16)", [original]));
  it("H04 J01-2: one that is over is said to be over, and one still running never is", async () => {
    const [a, b] = [await gone(), await adult()]; const original = number(); const payment = number();
    const over = { original, payment, token: a.id, claimer: b.id, from: -40, to: -10, auto_renew: false };
    expect(await apply({ ...over, status: "expired" })).toEqual({ outcome: "over" });
    expect(await apply({ ...over, status: "revoked", revoked: at(-20) })).toEqual({ outcome: "over" }); expect(await told(original)).toEqual([]);
    for (const status of ["active", "grace", "retry"]) expect(await apply({ ...over, status, to: 5 }), status).toEqual({ outcome: "needs_support" });
    expect(await told(original)).toHaveLength(1);
    // Somebody else's, still here, stays theirs: nothing about it is given away.
    const mine = number(); expect(await apply({ ...over, original: mine, payment: number(), token: (await adult()).id, status: "expired" })).toEqual({ outcome: "other_account" });
    expect(await rows("select 1 from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([]);
  });
  it("H05 J01-5: one approved after the account was deleted goes to support, also when they had an earlier one", async () => {
    const first = await gone(); const original = number();
    expect(await apply({ original, token: first.id, from: 0 })).toEqual({ outcome: "forgotten" }); expect(await told(original)).toHaveLength(1);
    const a = await adult(); const again = number(); await apply({ original: again, token: a.id, from: -40, to: -10, status: "expired", auto_renew: false });
    await start(a.id); await rows("select kwa_wait($1, 'uk.keepwise.family.monthly', $2)", [a.id, attempt(1)]);
    await rows("select kwe_erase_account($1, $2)", [a.subject, randomBytes(32).toString("hex")]);
    const message = (kind: string) => ({ original: again, token: a.id, from: 0, notification: { id: randomUUID(), kind, subtype: null } });
    expect(await apply(message("DID_RENEW"))).toEqual({ outcome: "forgotten" }); expect(await told(again)).toEqual([]);
    expect(await apply(message("SUBSCRIBED"))).toEqual({ outcome: "forgotten" }); expect(await told(again)).toEqual([{ closed_at: null }]);
    const close = () => value("select kwa_close_alert('unknown:' || left(kwa_fingerprint($1), 16))", [again]);
    expect(await close()).toBe(true); await apply(message("DID_RENEW")); expect((await told(again))[0].closed_at).toBeInstanceOf(Date);
    await apply(message("SUBSCRIBED")); expect(await told(again)).toEqual([{ closed_at: null }]);
  });
  it("Q02 J01-2: time Apple takes away is recorded for whoever has it, though the report names an account that has gone", async () => {
    const [a, b] = [await adult(), await gone()]; const original = number(); const payment = number(); await apply({ original, token: a.id, payment });
    expect(await apply({ original, token: b.id, payment })).toEqual({ outcome: "forgotten" }); expect((await open(a.id)).open).toBe(true);
    expect(await apply({ original, token: b.id, payment, status: "revoked", auto_renew: false, revoked: at(0), notification: { id: randomUUID(), kind: "REFUND", subtype: null } }))
      .toMatchObject({ outcome: "recorded", access: "ended" });
    expect((await open(a.id))?.open ?? false).toBe(false);
    expect(await rows("select user_id, status from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([{ user_id: a.id, status: "revoked" }]);
  });
});

describe("who may have it, judged once the owner is settled (roll-106 Q06)", () => {
  const test = { environment: "Sandbox", own_only: true };
  const refused = { outcome: "not_allowed" };
  const reviewer = (n = randomBytes(5).toString("hex")) => adult(0, `review-${n}@keepwise.uk`);
  it("J01-2: an older report never says whose it is, also when the newer one named nobody", async () => {
    const a = await adult(); const original = number(); const payment = number();
    await apply({ original, payment, signed: at(-0.01) });
    expect(await apply({ original, payment, token: a.id, signed: at(-0.02) })).toMatchObject({ outcome: "unclaimed" });
    expect(await apply({ original, payment, token: a.id, signed: at(-0.02), claimer: a.id })).toEqual({ outcome: "needs_support" });
    expect(await open(a.id)).toBeUndefined();
    expect(await apply({ original, payment, token: a.id, signed: at(0) })).toMatchObject({ outcome: "recorded", access: "open" });
  });
  it("J01-3, J01-8: a reviewer account never has a real purchase or a checkout, even after its address changes, and support is told once", async () => {
    const before = (await alerts("reviewer_charged")).length; const a = await reviewer();
    await rows("update users set email = $2 where id = $1", [a.id, `new-${a.subject}@example.test`]);
    expect(await start(a.id)).toBe("reviewer"); expect(await start(a.id, true, 1, true)).toBeNull();
    await rows("delete from kwa_reservations where user_id = $1", [a.id]);
    await expect(buyOnWeb(a.subject)).rejects.toThrow("reviewer_account");
    const original = number();
    expect(await apply({ original, token: a.id })).toEqual(refused); expect(await apply({ original, token: a.id })).toEqual(refused);
    expect(await rows("select 1 from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([]);
    const told = await alerts("reviewer_charged"); expect(told).toHaveLength(before + 1);
    for (const { key } of told) { expect(key).toMatch(/^reviewer:[0-9a-f]{16}$/); expect(key).not.toContain(original); }
    // An older address that is only in a setting is remembered from the first report on.
    const old = await adult(); expect(await apply({ original: number(), token: old.id, barred: [old.email] })).toEqual(refused);
    expect(await start(old.id)).toBe("reviewer");
  });
  it("J01-4: a report that names no account is judged by whose the purchase already is", async () => {
    const a = await adult(); const original = number(); const payment = number(); await apply({ original, token: a.id, payment, from: -20, to: 10 });
    await rows("select kwa_mark_reviewer($1)", [a.id]);
    const more = { original, payment: `${payment}9`, from: 10, to: 40 };
    expect(await apply(more)).toEqual(refused);
    expect(await value("select max(ends) < now() + interval '11 days' from kwa_windows($1)", [a.id])).toBe(true);
    expect(await apply({ original, payment, from: -20, to: 10, status: "revoked", auto_renew: false, revoked: at(0) })).toMatchObject({ outcome: "recorded", access: "ended" });
    expect((await open(a.id))?.open ?? false).toBe(false);
  });
  it("J01-4: news that takes time away is recorded for whoever has it, and never hands it to somebody who may not", async () => {
    const a = await adult(); const r = await reviewer(); const original = number(); const payment = number(); await apply({ original, token: a.id, payment });
    expect(await apply({ original, token: r.id, payment, status: "revoked", auto_renew: false, revoked: at(0) })).toMatchObject({ outcome: "recorded" });
    expect((await open(a.id))?.open ?? false).toBe(false);
    expect(await rows("select user_id from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([{ user_id: a.id }]);
  });
  it("J01-4: a test purchase on the live site is only for the accounts named now, but can always end", async () => {
    const a = await adult(); const r = await reviewer(); const original = number(); const payment = number(); const id = randomUUID();
    for (const more of [{ token: a.id }, {}, { token: r.id }, { token: a.id, test_buyers: [r.email] }, { claimer: r.id, test_buyers: [r.email] }])
      expect(await apply({ original, payment, ...test, ...more }), JSON.stringify(more)).toEqual(refused);
    expect(await rows("select 1 from kwa_subscriptions where original_transaction_id = $1", [original])).toEqual([]);
    expect(await apply({ original, token: r.id, payment, ...test, test_buyers: [r.email] })).toMatchObject({ outcome: "recorded", access: "open" });
    expect(await apply({ original, token: r.id, payment: `${payment}9`, from: 25, to: 55, ...test })).toEqual(refused); // Switched off since.
    expect(await apply({ original, payment, ...test, status: "revoked", auto_renew: false, revoked: at(0), notification: { id, kind: "REFUND", subtype: null } })).toMatchObject({ outcome: "recorded" });
    expect((await open(r.id))?.open ?? false).toBe(false); expect(await alerts("reviewer_charged").then(all => all.some(x => x.key.includes(original)))).toBe(false);
  });
});

describe("one membership for a household", () => {
  it("lets one of two adults who ask at the same moment go ahead", async () => {
    const [a, b] = [await adult(), await adult()]; await household(a.id, b.id);
    expect((await Promise.all([start(a.id), start(b.id)])).sort()).toEqual([null, "pending"].sort());
    await rows("update kwa_reservations set until = now() - interval '1 second'"); await caughtUp();
    expect(await start(b.id)).toBeNull();
  });
  it("holds an adult's second attempt back, and lets the first ask again (roll-106 Q06 J01-1)", async () => {
    const a = await adult();
    expect((await Promise.all([start(a.id, true, 1), start(a.id, true, 2)])).sort()).toEqual([null, "pending"].sort());
    await rows("delete from kwa_reservations where user_id = $1", [a.id]);
    expect(await start(a.id, true, 1)).toBeNull(); expect(await start(a.id, true, 1)).toBeNull(); expect(await start(a.id, true, 2)).toBe("pending");
    // Closing the sheet gives back that attempt's place, and no other's.
    await rows("select kwa_release($1, $2)", [a.id, attempt(2)]); expect(await start(a.id, true, 2)).toBe("pending");
    await rows("select kwa_release($1, $2)", [a.id, attempt(1)]); expect(await start(a.id, true, 2)).toBeNull();
    await rows("update kwa_reservations set until = now() - interval '1 second' where user_id = $1", [a.id]); await caughtUp();
    expect(await start(a.id, true, 3)).toBeNull();
    await expect(rows("select kwa_start($1, 'p', true, null)", [a.id])).rejects.toThrow("apple_attempt");
  });
  it("keeps a purchase waiting when Apple reports an older subscription that has ended (Astra roll-96 Q03 J01-5)", async () => {
    const a = await adult(); const old = { original: number(), token: a.id, payment: number(), from: -40, to: -10, status: "expired", auto_renew: false };
    await apply(old); expect(await start(a.id, true, 1)).toBeNull();
    await apply(old); expect(await start(a.id, true, 2)).toBe("pending");
    await expect(buyOnWeb(a.subject)).rejects.toThrow("apple_membership");
    // Nor does a payment made before the sheet was asked for, another product, or one that names no account (roll-106 Q06 J01-11).
    const waiting = () => value("select count(*)::int from kwa_reservations where user_id = $1", [a.id]);
    const early = number(); await apply({ original: early, token: a.id, from: -1 }); expect(await waiting()).toBe(1);
    await apply({ original: number(), token: a.id, from: 0, product: "uk.keepwise.family.yearly", plan: "family-year" }); expect(await waiting()).toBe(1);
    await apply({ original: early, from: 0, signed: at(0) }); expect(await waiting()).toBe(1);
    await apply({ original: number(), token: a.id, from: 0 }); expect(await waiting()).toBe(0);
  });
  it("keeps every other way to buy closed while a purchase waits for approval (roll-113 H04 J01-1, Q02 J01-5)", async () => {
    const [a, b] = [await adult(), await adult()]; await household(a.id, b.id);
    const wait = (id: string, which = 1) => rows("select kwa_wait($1, 'uk.keepwise.family.monthly', $2)", [id, attempt(which)]);
    const waiting = (id: string) => value<Date | null>("select kwa_waiting($1)", [id]);
    /** As if this much time had passed. */
    const later = (time: string) => rows("update kwa_reservations set until = until - $2::interval, started = started - $2::interval where user_id = $1", [a.id, time]);
    expect(await start(a.id)).toBeNull();
    // The phone's word never came: still closed after half an hour, and the same attempt may ask again (roll-120 Q02 J01-1).
    await later("31 minutes"); for (const person of [a, b]) await expect(buyOnWeb(person.subject)).rejects.toThrow("apple_membership");
    expect(await start(a.id, true, 1)).toBeNull(); await wait(a.id); await later("31 minutes");
    for (const person of [a, b]) await expect(buyOnWeb(person.subject)).rejects.toThrow("apple_membership");
    // Nor in the app: a co-member, another phone, or the same attempt pressed again.
    expect(await start(b.id)).toBe("pending"); expect(await start(a.id, true, 2)).toBe("pending"); expect(await start(a.id, true, 1)).toBe("pending");
    await later("24 hours"); await expect(buyOnWeb(b.subject)).rejects.toThrow("apple_membership"); expect(await waiting(a.id)).toBeInstanceOf(Date);
    // Approved: the purchase itself ends the wait, and a late word from the phone holds nothing.
    expect(await apply({ original: number(), token: a.id, from: 0 })).toMatchObject({ outcome: "recorded", access: "open" });
    const held = () => value("select count(*)::int from kwa_reservations where user_id = $1", [a.id]); expect(await held()).toBe(0);
    await wait(a.id); expect(await held()).toBe(0); expect(await waiting(a.id)).toBeNull();
    // Declined: Apple never says so, and it ends by itself.
    const c = await adult(); await start(c.id); await wait(c.id); await rows("update kwa_reservations set until = until - interval '26 hours' where user_id = $1", [c.id]); await caughtUp();
    expect(await waiting(c.id)).toBeNull(); expect(await buyOnWeb(c.subject)).toHaveLength(1);
    // The hold had already gone when the phone's word came.
    const d = await adult(); await wait(d.id); await expect(buyOnWeb(d.subject)).rejects.toThrow("apple_membership");
  });
  describe("once its time has passed, until we know no payment was missed (roll-147 Q01 J01-1)", () => {
    const place = (id: string) => value<number>("select count(*)::int from kwa_reservations where user_id = $1", [id]);
    const tidy = () => rows("select kwa_tidy(clock_timestamp() - interval '1 minute')");
    /** Somebody pressed Subscribe 28 hours ago, and nothing more was heard. */
    const lost = async () => {
      await rows("delete from kwa_reservations"); await rows("update kwa_alerts set closed_at = now() where closed_at is null"); await neverRun();
      const [a, b] = [await adult(), await adult()]; await household(a.id, b.id); expect(await start(a.id)).toBeNull();
      await rows("update kwa_reservations set until = until - interval '28 hours', started = started - interval '28 hours' where user_id = $1", [a.id]);
      return { a, b };
    };
    const closed = async ({ a, b }: Awaited<ReturnType<typeof lost>>) => {
      for (const person of [a, b]) await expect(buyOnWeb(person.subject)).rejects.toThrow("apple_membership");
      expect(await start(b.id)).toBe("pending"); expect(await start(a.id, true, 2)).toBe("pending"); await tidy(); expect(await place(a.id)).toBe(1);
    };
    it("stays closed on the website, on another phone and to a co-member while Apple's list hasn't been read that far", async () => {
      const home = await lost(); await closed(home);
      // Read up to an hour before the end of its time isn't far enough.
      await rows("select kwa_note_read('Production', now() - interval '3 hours')"); await closed(home);
      // Then the clean-up takes it away, and buying opens.
      await caughtUp(); await tidy(); expect(await place(home.a.id)).toBe(0); expect(await buyOnWeb(home.b.subject)).toHaveLength(1);
    });
    it("opens as soon as the list has been read, before the clean-up too, and the same press may always go on", async () => {
      const { a } = await lost(); expect(await start(a.id, true, 1)).toBeNull();
      const other = await lost(); await caughtUp(); expect(await buyOnWeb(other.a.subject)).toHaveLength(1);
    });
    it("never opens for the payment that was missed: recording it comes first", async () => {
      const home = await lost(); await apply({ original: number(), token: home.a.id, from: -1.1 }); await caughtUp(); await tidy();
      expect(await place(home.a.id)).toBe(0); expect(await start(home.a.id, true, 2)).toBe("apple");
      for (const person of [home.a, home.b]) await expect(buyOnWeb(person.subject)).rejects.toThrow("apple_membership");
    });
    it("stays closed while support looks into a purchase that couldn't be recorded, and no longer", async () => {
      const home = await lost(); const original = number(); await rows("select kwa_note_unresolved($1, 'Production')", [original]); await caughtUp(); await closed(home);
      expect(await value("select kwa_close_alert('stuck:' || left(kwa_fingerprint($1), 16))", [original])).toBe(true); await tidy(); expect(await place(home.a.id)).toBe(0);
      // Put on record after all, for somebody else: nothing is left to wait for.
      const next = await lost(); const theirs = number(); await rows("select kwa_note_unresolved($1, 'Production')", [theirs]); await caughtUp(); await closed(next);
      await apply({ original: theirs, token: (await adult()).id }); expect(await buyOnWeb(next.b.subject)).toHaveLength(1);
      // One from before this purchase began can't be about it.
      const last = await lost(); const old = number(); await rows("select kwa_note_unresolved($1, 'Production')", [old]);
      await rows("update kwa_unresolved set noted_at = now() - interval '3 days' where original_transaction_id = $1", [old]); await caughtUp(); expect(await buyOnWeb(last.a.subject)).toHaveLength(1);
    });
    it("counts from the newest message when the same purchase gets stuck again, closed case or not", async () => {
      const home = await lost(); const original = number();
      const note = (said: string) => rows("select kwa_note_unresolved($1, 'Production', $2)", [original, said]); const message = at(-27 / 24);
      const close = () => value("select kwa_close_alert('stuck:' || left(kwa_fingerprint($1), 16))", [original]);
      // It was stuck long before this press of Subscribe, and support had closed that case.
      await note(at(-20)); await close(); await caughtUp();
      await note(message); await closed(home);
      // The same message read again never undoes support's answer.
      expect(await close()).toBe(true); await note(message); await tidy(); expect(await place(home.a.id)).toBe(0);
    });
    it("stays closed while support looks into messages nobody could read, each with its own case (roll-150 Q01 J01-2)", async () => {
      const home = await lost(); const [first, second] = [randomUUID(), randomUUID()]; const note = (...marks: string[]) => rows("select kwa_note_unread($1)", [marks]);
      const close = (mark: string) => value("select kwa_close_alert($1)", [`unread:${mark}`]); const due = async () => (await rows<{ key: string }>("select key from kwa_alerts_due()")).map(x => x.key);
      await note(first); await note(first, first); await rows("select kwa_alerts_told($1)", [[`unread:${first}`]]); await caughtUp(); await closed(home);
      // A second the same day, before support closes the first: it is told about by itself, and closing the first leaves it open.
      await note(second); expect(await due()).toContain(`unread:${second}`); expect(await due()).not.toContain(`unread:${first}`);
      expect(await close(first)).toBe(true); await closed(home);
      // The first read again never undoes support's answer, nor hides the second.
      await note(first, second); expect(await close(first)).toBe(false); await closed(home);
      expect(await close(second)).toBe(true); await tidy(); expect(await place(home.a.id)).toBe(0);
    });
    it("stays closed for a purchase from a time Apple no longer has, and only for that (roll-150 Q01 J01-3)", async () => {
      const home = await lost(); const began = (days: number) => rows("update kwa_reservations set started = now() - $2::interval where user_id = $1", [home.a.id, `${days} days`]);
      const since = at(-200), kept = at(-179); const note = (to = kept) => rows("select kwa_note_gap('Production', $1, $2)", [since, to]); const named = (to: string) => `gap:Production:${since.slice(0, 23)}/${to.slice(0, 23)}`; const key = named(kept);
      await began(200); await note(); await note(); await caughtUp(); await closed(home);
      expect((await rows<{ key: string }>("select key from kwa_alerts_due()")).map(x => x.key)).toContain(key);
      await began(178); expect(await buyOnWeb(home.b.subject)).toHaveLength(1); await rows("delete from billing_intents where user_id = $1", [home.b.id]); await began(200);
      // The run opened the case and then couldn't move the check on, so the next one finds a longer gap: a case of its own, which support is
      // told about, and which closing the shorter one leaves open (roll-155 Q01 J01-2).
      const longer = at(-178.9); await rows("select kwa_alerts_told($1)", [[key]]); await note(longer);
      const due = (await rows<{ key: string }>("select key from kwa_alerts_due()")).map(x => x.key); expect(due).toContain(named(longer)); expect(due).not.toContain(key);
      await began(178.95); expect(await value("select kwa_close_alert($1)", [key])).toBe(true); await closed(home); await note(); await closed(home);
      expect(await value("select kwa_close_alert($1)", [named(longer)])).toBe(true); await tidy(); expect(await place(home.a.id)).toBe(0);
    });
    it("starts the very first reading before the oldest purchase still waiting", async () => {
      const { a } = await lost(); const from = () => value<Date>("select kwa_read_to('Production')").then(d => Date.now() - d.getTime());
      expect(await from()).toBeGreaterThan(6.9 * DAY); expect(await from()).toBeLessThan(7.1 * DAY);
      await rows("update kwa_reservations set started = now() - interval '9 days' where user_id = $1", [a.id]); expect(await from()).toBeGreaterThan(8.9 * DAY);
      await caughtUp(); expect(await from()).toBeLessThan(DAY);
    });
  });
  it("lets one of the App Store and a web payment page through when both are asked for at the same moment (G01 J01-1)", async () => {
    // The page was asked for twenty minutes ago and never saved, so it no longer closes the App Store by itself.
    const page = async (person: { subject: string }) => { const [{ id }] = await buyOnWeb(person.subject); await rows("update billing_intents set created_at = now() - interval '20 minutes' where id = $1", [id]); return id; };
    const bind = "select kw005_bind_session($1, $2)"; const ask = "select kwa_start($1, 'p', true, $2, false) as why";
    const [one, two] = [await stack.connect(), await stack.connect()];
    const waits = async (run: Promise<unknown>) => Promise.race([run.then(() => "answered", () => "answered"), new Promise(done => setTimeout(() => done("waiting"), 300))]);
    try {
      for (const first of ["apple", "web"] as const) {
        const person = await adult(); const intent = await page(person); const session = `cs_test_${randomUUID().replace(/-/g, "")}`;
        await one.query("begin"); await two.query("begin");
        const web = (on: typeof one) => on.query(bind, [intent, session]); const app = (on: typeof one) => on.query(ask, [person.id, attempt(1)]);
        if (first === "apple") expect((await app(one)).rows).toEqual([{ why: null }]); else await web(one);
        const second = first === "apple" ? web(two) : app(two); const answer = second.then((r: { rows: unknown[] }) => r.rows, (e: Error) => e.message);
        expect(await waits(answer), first).toBe("waiting"); await one.query("commit");
        expect(await answer).toEqual(first === "apple" ? "apple_membership" : [{ why: "checkout_open" }]); await two.query("rollback");
      }
    } finally { await one.end(); await two.end(); }
  });
  it("never ends a wait for a payment that opens nothing, or one made before it (roll-113 Q02 J01-1)", async () => {
    const a = await adult(); const old = number(); const payment = number();
    await apply({ original: old, token: a.id, payment, from: -40, to: -10, status: "expired", auto_renew: false }); await start(a.id);
    const held = () => value("select count(*)::int from kwa_reservations where user_id = $1", [a.id]);
    await apply({ original: number(), token: a.id, from: -1 / 1440, status: "active" }); expect(await held()).toBe(1); // A minute before.
    await apply({ original: number(), token: a.id, from: 0, status: "revoked", auto_renew: false, revoked: at(0) }); expect(await held()).toBe(1);
    await apply({ original: number(), token: a.id, from: 0, to: 0.0001, status: "expired", auto_renew: false }); expect(await held()).toBe(1);
    await apply({ original: old, token: a.id, from: 0, signed: at(-1) }); expect(await held()).toBe(1); // An older report.
    await apply({ original: number(), token: a.id, from: 0 }); expect(await held()).toBe(0);
    expect(await start(a.id, true, 2)).toBe("apple"); await expect(buyOnWeb(a.subject)).rejects.toThrow("apple_membership");
  });
  it("keeps the web checkout closed while Apple retries a co-member's payment", async () => {
    const [a, b, t, u] = [await adult(), await adult(), await adult(), await adult()]; await household(a.id, b.id); await household(t.id, u.id);
    const original = number(); await apply({ original, token: a.id, from: -31, to: -1, status: "retry", auto_renew: true });
    await expect(buyOnWeb(b.subject)).rejects.toThrow("apple_membership");
    await apply({ original, token: a.id, from: -31, to: -1, status: "expired", auto_renew: false }); expect(await buyOnWeb(b.subject)).toHaveLength(1);
    await apply({ original: number(), token: t.id, from: -31, to: -1, status: "retry", auto_renew: true, environment: "Sandbox", own_only: true, test_buyers: [t.email] });
    expect(await buyOnWeb(u.subject)).toHaveLength(1);
  });
  it("tells support when one adult pays from two Apple Accounts", async () => {
    const a = await adult(); await apply({ original: number(), token: a.id }); const twice = async () => (await value<{ twice: boolean }>("select kwa_standing($1)", [a.id])).twice;
    expect(await twice()).toBe(false);
    const second = number(); await apply({ original: second, token: a.id }); expect(await twice()).toBe(true);
    const id = await value<string>("select id from kwa_subscriptions where original_transaction_id = $1", [second]);
    expect((await alerts("paying_twice")).filter(x => x.key === `twice:${id}`)).toHaveLength(1);
  });
  it("tells support about two that overlap even when neither will renew (roll-106 Q06 J01-1)", async () => {
    const a = await adult(); await apply({ original: number(), token: a.id, auto_renew: false }); const second = number();
    await apply({ original: second, token: a.id, auto_renew: false });
    const id = await value<string>("select id from kwa_subscriptions where original_transaction_id = $1", [second]);
    expect((await alerts("paying_twice")).filter(x => x.key === `twice:${id}`)).toHaveLength(1);
    // The account page's line is about money still to be taken, so it stays away.
    expect((await value<{ twice: boolean }>("select kwa_standing($1)", [a.id])).twice).toBe(false);
    // One after the other is not twice.
    const b = await adult(); await apply({ original: number(), token: b.id, from: -40, to: -10, status: "expired", auto_renew: false }); const next = number(); await apply({ original: next, token: b.id });
    const one = await value<string>("select id from kwa_subscriptions where original_transaction_id = $1", [next]);
    expect((await alerts("paying_twice")).filter(x => x.key === `twice:${one}`)).toHaveLength(0);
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
    await apply({ original: number(), token: a.id, from: 0 });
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
    await apply({ original: number(), token: t.id, environment: "Sandbox", own_only: true, test_buyers: [t.email] });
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
  it("keeps a purchase nobody could record, tries it daily, tells support once and clears it when it works (roll-106 Q06 J01-6)", async () => {
    const a = await adult(); const original = number(); const before = (await alerts("not_recorded")).length;
    for (let i = 0; i < 2; i++) await rows("select kwa_note_unresolved($1, 'Production')", [original]);
    const told = await alerts("not_recorded"); expect(told).toHaveLength(before + 1); expect(told.some(x => x.key.includes(original))).toBe(false);
    const due = () => rows<{ original: string }>("select original from kwa_to_check(now(), 200)").then(r => r.filter(x => x.original === original).length);
    expect(await due()).toBe(0); const later = () => rows("update kwa_unresolved set checked_at = now() - interval '1 day' where original_transaction_id = $1", [original]);
    await later(); expect(await due()).toBe(1); await rows("select kwa_checked($1)", [original]); expect(await due()).toBe(0);
    await later(); expect(await apply({ original, token: a.id })).toMatchObject({ outcome: "recorded", access: "open" }); expect(await due()).toBe(0);
    expect(await rows("select 1 from kwa_unresolved where original_transaction_id = $1", [original])).toEqual([]);
  });
  it("a repeated message leaves it on the list (roll-113 Q02 J01-4)", async () => {
    const a = await adult(); const original = number(); const notification = { id: randomUUID(), kind: "DID_RENEW", subtype: null };
    await apply({ original, token: a.id, notification }); await rows("select kwa_note_unresolved($1, 'Production')", [original]);
    const listed = () => value("select count(*)::int from kwa_unresolved where original_transaction_id = $1", [original]);
    expect(await apply({ original, token: a.id, notification })).toEqual({ outcome: "repeat" }); expect(await listed()).toBe(1);
    await apply({ original, token: a.id }); expect(await listed()).toBe(0);
  });
  it("lists a case every day until somebody closes it (roll-113 H08 J01-2)", async () => {
    const original = number(); await rows("select kwa_note_unresolved($1, 'Production')", [original]);
    const key = await value<string>("select 'stuck:' || left(kwa_fingerprint($1), 16)", [original]);
    await rows("update kwa_alerts set told_at = clock_timestamp() where key <> $1", [key]);
    const due = async () => (await rows<{ key: string }>("select key from kwa_alerts_due()")).some(x => x.key === key);
    const told = () => rows("select kwa_alerts_told($1)", [[key]]);
    for (let day = 0; day < 3; day++) {
      expect(await due(), `day ${day}`).toBe(true); await told(); expect(await due()).toBe(false);
      await rows("update kwa_alerts set told_at = told_at - interval '1 day' where key = $1", [key]);
    }
    // An open case is never cleared, however old. A closed one goes 24 months later.
    await rows("update kwa_alerts set told_at = now() - interval '25 months' where key = $1", [key]); await rows("select kwa_tidy(now())"); expect(await due()).toBe(true);
    const close = () => value("select kwa_close_alert($1)", [key]); expect(await close()).toBe(true); expect(await close()).toBe(false); expect(await due()).toBe(false);
    // The same trouble again, once it had been put right, opens it again.
    await rows("select kwa_note_unresolved($1, 'Production')", [original]); expect(await due()).toBe(false);
    await rows("delete from kwa_unresolved where original_transaction_id = $1", [original]); await rows("select kwa_note_unresolved($1, 'Production')", [original]); expect(await due()).toBe(true);
    await close(); await rows("update kwa_alerts set closed_at = now() - interval '25 months' where key = $1", [key]); await rows("select kwa_tidy(now())");
    expect(await rows("select 1 from kwa_alerts where key = $1", [key])).toEqual([]);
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
      for (const name of ["kwa_apply(jsonb)", "kwa_start(uuid,text,boolean,uuid,boolean)", "kwa_release(uuid,uuid)", "kwa_wait(uuid,text,uuid)", "kwa_waiting(uuid)", "kwa_close_alert(text)", "kwa_alerts_told(text[])", "kwa_mark_reviewer(uuid)", "kwa_note_unresolved(text,text,timestamptz)", "kwa_note_unread(text[])", "kwa_note_gap(text,timestamptz,timestamptz)", "kwa_held(timestamptz,timestamptz)", "kwa_read_to(text)", "kwa_paid_elsewhere(uuid)"])
        expect(await value("select has_function_privilege($1, $2, 'execute')", [role, name]), name).toBe(false);
      for (const table of ["kwa_transactions", "kwa_reviewers", "kwa_unresolved"]) expect(await value("select has_table_privilege($1, $2, 'select')", [role, table]), table).toBe(false);
    }
    expect(await value("select has_table_privilege('service_role', 'kwa_transactions', 'select')")).toBe(false);
    for (const name of ["kwa_note_unread(text[])", "kwa_note_gap(text,timestamptz,timestamptz)", "kwa_read_to(text)", "kwa_billing_source(uuid,boolean)"]) expect(await value("select has_function_privilege('service_role', $1, 'execute')", [name]), name).toBe(true);
  });
});
