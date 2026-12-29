/**
 * The store-reviewer accounts script (`npm run test:db`): scripts/reviewer-accounts/set.mjs on the local stand-in (real
 * PostgreSQL, never a hosted database). Made-up addresses only. Q06 J01-16.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { startStack } from "../scripts/local-stack/stack.mjs";
import { NotAReviewer, setAccount, setReviewerAccounts } from "../scripts/reviewer-accounts/set.mjs";

let stack: Awaited<ReturnType<typeof startStack>>; let db: SupabaseClient;
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port));
  });
});
const ENV = { REVIEWER_NONE_EMAIL: "review-none4821@keepwise.uk", REVIEWER_EXPIRED_EMAIL: "review-expired4821@keepwise.uk",
  REVIEWER_ACTIVE_EMAIL: "review-active4821@keepwise.uk" };
const NOW = new Date();

beforeAll(async () => {
  stack = await startStack({ dir: path.join(process.cwd(), ".local-stack", "reviewer-accounts"), pgPort: await freePort(), apiPort: 0,
    appUrl: "http://localhost:3995", reset: true });
  db = createClient(stack.env.SUPABASE_URL, stack.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
});
afterAll(async () => { await stack?.stop(); });

const rows = async (sql: string, args: unknown[] = []) => (await stack.sql(sql, args)).rows as Record<string, unknown>[];
const adultOf = async (email: string) => (await rows("select id from users where email = $1", [email]))[0]?.id as string | undefined;
const standing = async (email: string) => (await rows("select kwa_standing($1) as s", [await adultOf(email)]))[0].s as Record<string, unknown> | null;
const counts = async () => (await rows(`select (select count(*) from auth.users)::int as auth, (select count(*) from users)::int as adults,
  (select count(*) from kwa_subscriptions)::int as subs, (select count(*) from kwa_transactions)::int as payments`))[0];

describe("setting the reviewer accounts", () => {
  it("makes each account in its state: never had, expired Apple membership, running membership", async () => {
    const { results, skipped } = await setReviewerAccounts(db, ENV, NOW);
    expect(results).toEqual([
      { slot: "none", email: ENV.REVIEWER_NONE_EMAIL, ok: true },
      { slot: "expired", email: ENV.REVIEWER_EXPIRED_EMAIL, ok: true },
      { slot: "active", email: ENV.REVIEWER_ACTIVE_EMAIL, ok: true },
    ]);
    expect(skipped).toEqual(["deletion"]); // No address set for it here.
    expect(await standing(ENV.REVIEWER_NONE_EMAIL)).toBeNull();
    expect(await standing(ENV.REVIEWER_EXPIRED_EMAIL)).toMatchObject({ status: "expired", open: false, auto_renew: false });
    expect(await standing(ENV.REVIEWER_ACTIVE_EMAIL)).toMatchObject({ status: "active", open: true, auto_renew: false });
    // Made-up records only: marked Sandbox, for that account alone, numbered so they can never be Apple's.
    const subs = await rows("select original_transaction_id as id, environment, own_only from kwa_subscriptions order by 1");
    const [expired, active] = [await adultOf(ENV.REVIEWER_EXPIRED_EMAIL), await adultOf(ENV.REVIEWER_ACTIVE_EMAIL)];
    expect(subs).toEqual([{ id: `kwreview-active-${active}`, environment: "Sandbox", own_only: true }, { id: `kwreview-expired-${expired}`, environment: "Sandbox", own_only: true }]);
    expect(await rows("select price_milli, currency from kwa_transactions")).toEqual([{ price_milli: null, currency: null }, { price_milli: null, currency: null }]);
    // Every one is remembered by account, so none can ever pay for real.
    expect((await rows("select u.email from kwa_reviewers r join users u on u.id = r.user_id order by 1")).map(r => r.email)).toEqual([ENV.REVIEWER_ACTIVE_EMAIL, ENV.REVIEWER_EXPIRED_EMAIL, ENV.REVIEWER_NONE_EMAIL]);
    // Nothing for support to look at, and no payment for the daily check to ask Apple about other than its own made-up one.
    expect(await rows("select key from kwa_alerts")).toEqual([]);
  });

  it("gives the same result when run again, with nothing added", async () => {
    const before = await counts();
    const { results } = await setReviewerAccounts(db, ENV, new Date(NOW.getTime() + 60_000));
    expect(results.every(r => r.ok)).toBe(true);
    expect(await counts()).toEqual(before);
  });

  it("brings back an account a reviewer deleted, in its state", async () => {
    const adult = await adultOf(ENV.REVIEWER_ACTIVE_EMAIL);
    await rows("delete from users where id = $1", [adult]);
    await rows("delete from auth.users where email = $1", [ENV.REVIEWER_ACTIVE_EMAIL]);
    expect(await adultOf(ENV.REVIEWER_ACTIVE_EMAIL)).toBeUndefined();
    const { results } = await setReviewerAccounts(db, ENV, new Date(NOW.getTime() + 120_000));
    expect(results.find(r => r.slot === "active")).toEqual({ slot: "active", email: ENV.REVIEWER_ACTIVE_EMAIL, ok: true });
    expect(await adultOf(ENV.REVIEWER_ACTIVE_EMAIL)).not.toBe(adult);
    expect(await standing(ENV.REVIEWER_ACTIVE_EMAIL)).toMatchObject({ status: "active", open: true });
  });

  it("sets a new address for a slot, and two slots that swap addresses are told apart from their right state", async () => {
    const moved = { ...ENV, REVIEWER_ACTIVE_EMAIL: "review-active9753@keepwise.uk" };
    const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
    expect((await setReviewerAccounts(db, moved, later(3))).results.map(r => r.ok)).toEqual([true, true, true]);
    expect(await standing(moved.REVIEWER_ACTIVE_EMAIL)).toMatchObject({ status: "active", open: true });
    expect((await setReviewerAccounts(db, ENV, later(4))).results.map(r => r.ok)).toEqual([true, true, true]); // And back.
    // Swapped by mistake: the running one can't pass for ended, and is reported.
    const swapped = { ...ENV, REVIEWER_EXPIRED_EMAIL: ENV.REVIEWER_ACTIVE_EMAIL, REVIEWER_ACTIVE_EMAIL: ENV.REVIEWER_EXPIRED_EMAIL };
    const { results } = await setReviewerAccounts(db, swapped, later(5));
    expect(results.map(r => r.ok)).toEqual([true, false, false]);
    expect(await standing(ENV.REVIEWER_ACTIVE_EMAIL)).toMatchObject({ status: "active", open: true }); // Neither was written to.
    expect(await standing(ENV.REVIEWER_EXPIRED_EMAIL)).toMatchObject({ status: "expired", open: false });
    expect((await setReviewerAccounts(db, ENV, later(4.5))).results.map(r => r.ok)).toEqual([true, true, true]);
  });

  it("reports a never-had account that has a membership record, and changes nothing for it", async () => {
    const adult = await adultOf(ENV.REVIEWER_NONE_EMAIL);
    await rows(`select kwa_apply(jsonb_build_object('original', 'kwreview-stray', 'environment', 'Sandbox', 'own_only', true, 'plan', 'family-year',
      'status', 'active', 'auto_renew', false, 'test_buyers', jsonb_build_array('review-none4821@keepwise.uk'), 'signed_at', now(), 'token', $1::text, 'transactions', jsonb_build_array(jsonb_build_object(
      'id', 'kwreview-stray-1', 'token', $1::text, 'purchased_at', now() - interval '1 day', 'expires_at', now() + interval '1 day', 'signed_at', now()))))`, [adult]);
    expect(await setAccount(db, ENV, "none", ENV.REVIEWER_NONE_EMAIL, NOW)).toEqual({ slot: "none", email: ENV.REVIEWER_NONE_EMAIL, ok: false, problem: "has_a_membership_record" });
  });

  it("refuses any other address before touching the database", async () => {
    const before = await counts();
    for (const [slot, email] of [["none", "someone@example.test"], ["active", ENV.REVIEWER_NONE_EMAIL], ["active", "review-other4821@keepwise.uk"], ["admin", ENV.REVIEWER_ACTIVE_EMAIL]]) {
      await expect(setAccount(db, ENV, slot, email, NOW), `${slot} ${email}`).rejects.toBeInstanceOf(NotAReviewer);
    }
    await expect(setAccount(db, { REVIEWER_ACTIVE_EMAIL: "someone@example.test" }, "active", "someone@example.test", NOW)).rejects.toBeInstanceOf(NotAReviewer);
    expect(await counts()).toEqual(before);
  });
});
