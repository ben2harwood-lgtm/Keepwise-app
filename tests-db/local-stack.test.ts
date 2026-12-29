/**
 * KW-A8 database tests. Run with `npm run test:db` (one worker). They start the local test stack:
 * real PostgreSQL built from the real SQL files, and the stand-in for the hosted service. Sign-in and
 * purchases then go through the app's own routes and functions. Made-up data only; no email is sent
 * and no payment provider is contacted.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi, onTestFinished } from "vitest";
import { createHash, createHmac } from "node:crypto";
import { execFile } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { promisify } from "node:util";
import { NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

// Stand in for Next's per-request cookie store and cache switch. F8 also simulates a listed event route.
const browser = vi.hoisted(() => ({ session: undefined as string | undefined }));
vi.mock("next/headers", () => ({
  cookies: () => ({ get: () => undefined, getAll: () => browser.session ? [{ name: "kw_adult_current", value: HERE.mark }, { name: HERE.session, value: browser.session }] : [] }),
}));
vi.mock("next/cache", () => ({ unstable_noStore: () => {} }));
// KW-A9: the checkout route now refuses without seller details. Made-up details, set before the app loads.
vi.hoisted(() => Object.assign(process.env, { NEXT_PUBLIC_LEGAL_NAME: "Made-up Seller Ltd",
  NEXT_PUBLIC_COMPANY_NUMBER: "TEST0002", NEXT_PUBLIC_REGISTERED_IN: "England and Wales", NEXT_PUBLIC_REGISTERED_OFFICE: "2 Made-up Street, Nowhere",
  NEXT_PUBLIC_LEGAL_ADDRESS: "1 Made-up Street, Nowhere", NEXT_PUBLIC_SUPPORT_EMAIL: "help@example.test" }));

import { startStack } from "../scripts/local-stack/stack.mjs";
import { KEYS, SQL_FILES } from "../scripts/local-stack/config.mjs";
import { eventDigest, madeUpEvent, madeUpSessionId, MADE_UP_PRICE_ID } from "../scripts/local-stack/made-up-event.mjs";
import { plans } from "../lib/pricing";
import { giftConfirmationSaved, giftDeadlines, unusedGift } from "../lib/billing/gift";
import { addDays, startOfUkDay, ukDate } from "../lib/billing/uk-days.mjs";
import { runNotices } from "../lib/notices/job";
import type { EmailMessage, EmailSender } from "../lib/notices/provider";
import { cancelDeadlines } from "../lib/billing/subscription";
import { getDb } from "../lib/db";
import { hasLibraryAccess, type AccessUser } from "../lib/access";
import { ensureAdultIdentity, getAdultSession, identityStore } from "../lib/auth/session";
import { EMAIL_COOKIE, FLOW_COOKIE } from "../lib/auth/policy";
import { buyerTag, checkoutConfig, databaseCheckoutIo, prepareCheckout, startNowWording, type CheckoutIo } from "../lib/checkout";
import { eventHash, parseBillingEvent, persistBillingEvent, nativeTerminalUnpaid, type BillingEvent } from "../lib/billing/fulfilment";
import { STRIPE_API_VERSION } from "../lib/billing/stripe-api-version.mjs";
import { firstRenewal } from "../lib/billing/subscription";
import { eraseAccount, finishErasure, receiptHash } from "../lib/account-erasure";
import { confirmBilling, type ConfirmationContext } from "../lib/billing/confirmation";
import { FakeConfirmationSender } from "../tests/helpers/fake-confirmation-sender";
import { endDateWords } from "../lib/membership";
import { POST as requestLink } from "../app/auth/request/route";
import { GET as openCallback } from "../app/auth/callback/route";
import { POST as checkoutPost } from "../app/api/billing/checkout/route";
import { POST as webhookPost } from "../app/api/billing/webhook/route";
import * as launch from "../lib/launch";
import { POST as postEvent } from "../app/api/events/route";
import { countConfirmedOptIn } from "../lib/funnel-server";
import { POST as signOut } from "../app/auth/sign-out/route";

const APP = "http://localhost:3999"; // the app's address in links; nothing needs to listen there
const PRICE = checkoutConfig("system").amountPence;
const run = promisify(execFile);
let stack: Awaited<ReturnType<typeof startStack>>;
let db: SupabaseClient;
let clockAhead = 0; // moves the stand-in's clock forward, to make a link expire

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer().once("error", reject).listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

beforeAll(async () => {
  stack = await startStack({
    dir: path.join(process.cwd(), ".local-stack", "test"), pgPort: await freePort(), apiPort: 0,
    appUrl: APP, reset: true, now: () => Date.now() + clockAhead,
  });
  Object.assign(process.env, stack.env);
  db = getDb()!;
});
afterAll(async () => { await stack?.stop(); });

let counter = 0;
const newEmail = () => `adult-${++counter}@example.test`;

/** Ask for a sign-in link through the app's own route, then read it from the outbox. */
async function askForLink(email: string, next = "/library") {
  // These tests ask again at once. The wait between two emails to one address has its own tests (signin-counts.test.ts).
  await stack.sql("delete from kwl_signin_counts where key like 'email-wait:%'");
  const response = await requestLink(new NextRequest(`${APP}/auth/request`, {
    method: "POST", headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email, adult: "yes", next }).toString(),
  }));
  expect(response.status).toBe(303);
  expect(new URL(response.headers.get("location")!).searchParams.get("sent")).toBe("1");
  const outbox = await (await fetch(`${stack.apiUrl}/outbox?format=json`)).json() as { to: string; link: string }[];
  const state = response.cookies.get(FLOW_COOKIE)!.value;
  const emailCookie = response.cookies.get(EMAIL_COOKIE)!.value;
  const browserCookie = `${FLOW_COOKIE}=${state}; ${EMAIL_COOKIE}=${encodeURIComponent(emailCookie)}`;
  return { link: outbox.find((mail) => mail.to === email)!.link, state, browserCookie };
}
/** Open the emailed link through the app's own callback route, with or without the browser's cookies. */
async function openLink(link: string, browserCookie?: string) {
  const response = await openCallback(new NextRequest(link, { headers: browserCookie ? { cookie: browserCookie } : {} }));
  expect(response.status).toBe(303);
  return { to: new URL(response.headers.get("location")!), session: setBy(response, "session")?.value || undefined };
}
async function signIn(email: string): Promise<string> {
  const { link, browserCookie } = await askForLink(email);
  const opened = await openLink(link, browserCookie);
  expect(opened.to.pathname).toBe("/library");
  return opened.session!;
}
/** What the app sees for a browser holding this session cookie: the real getAdultSession(). */
async function adultFor(session: string | undefined): Promise<AccessUser | null> {
  browser.session = session;
  const result = await getAdultSession();
  return result.status === "authenticated" ? result.user : null;
}
/** The app's checkout step up to the provider hand-off: the intent is made and bound in the database. */
async function startPurchase(adult: AccessUser) {
  const createSession: CheckoutIo["createSession"] = async (intent) => ({
    id: madeUpSessionId(intent.id), url: `https://checkout.stripe.com/c/pay/${madeUpSessionId(intent.id)}`,
    intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency,
  });
  await prepareCheckout("system", databaseCheckoutIo(db, adult, createSession, MADE_UP_PRICE_ID));
  const intent = await db.from("billing_intents").select("*").eq("user_id", adult.id).eq("tier", "system").single();
  expect(intent.error).toBeNull();
  return intent.data as { id: string; tier: string; amount_pence: number; currency: string; created_at: string; session_id: string };
}
const applyEvent = (event: object) => persistBillingEvent(db, parseBillingEvent(event));

describe("KW-EMAILS fake confirmations after synthetic billing commits", () => {
  it("reads the committed purchase and refund, preserving billing when the sender fails", async () => {
    const email = newEmail();
    const session = await signIn(email);
    const adult = (await adultFor(session))!;
    const intent = await startPurchase(adult);
    const paid = parseBillingEvent(madeUpEvent("paid", intent));
    const refund = parseBillingEvent(madeUpEvent("refunded", intent));
    const sender = new FakeConfirmationSender();
    // Test-only reader: private SQL facts and authenticated adult state, never webhook metadata.
    const load = async (event: BillingEvent): Promise<ConfirmationContext | null> => {
      const result = await stack.sql(`select row_to_json(i) as intent, row_to_json(u) as adult,
        row_to_json(p) as purchase, row_to_json(e) as receipt
        from billing_intents i join users u on u.id=i.user_id
        join purchases p on p.billing_intent_id=i.id
        join billing_events e on e.intent_id=i.id and e.id=$2 where i.id=$1`, [event.intentId, event.id]);
      if (!result.rows.length) return null;
      const { intent: i, adult: u, purchase: p, receipt: e } = result.rows[0];
      const current = (await adultFor(session))!;
      return {
        adult: { id: u.id, authSubject: u.auth_subject, email: u.email },
        intent: { id: i.id, userId: i.user_id, authSubject: i.auth_subject, sessionId: i.session_id,
          paymentId: i.payment_id, tier: i.tier, amountPence: i.amount_pence, currency: i.currency,
          paidAt: i.paid_at, refunded: i.refunded },
        purchase: { intentId: p.billing_intent_id, userId: p.user_id, status: p.status,
          amountPence: p.amount_pence, paidAt: p.purchased_at },
        receipt: { id: e.id, intentId: e.intent_id, kind: e.kind, digest: e.digest },
        membership: { endsAt: current.accessEndsAt ?? null, closed: !hasLibraryAccess(current) },
      };
    };
    try {
      vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
      await expect(confirmBilling(paid, { load, sender })).rejects.toThrow("confirmation_context");
      expect(sender.messages).toEqual([]);
      await applyEvent(paid);
      const committed = await billingRows(adult.id);
      await expect(confirmBilling(paid, { load, sender: { send: async () => { throw new Error("fake_failure"); } } }))
        .rejects.toThrow("fake_failure");
      expect(await billingRows(adult.id)).toEqual(committed);
      expect(hasLibraryAccess(await adultFor(session))).toBe(true);
      expect(await confirmBilling(paid, { load, sender })).toBe("recorded");
      expect(await confirmBilling(paid, { load, sender })).toBe("duplicate");
      const endsAt = (await adultFor(session))!.accessEndsAt!;
      expect(sender.messages[0].text).toContain(`ends on ${endDateWords(endsAt)}`);
      expect(sender.messages[0].to).toBe(email);
      expect(sender.messages[0].text).toContain(`Purchase reference: ${intent.id}`);
      await expect(confirmBilling(refund, { load, sender })).rejects.toThrow("confirmation_context");
      await applyEvent(refund);
      expect(hasLibraryAccess(await adultFor(session))).toBe(false);
      expect(await confirmBilling(refund, { load, sender })).toBe("recorded");
      expect(await confirmBilling(refund, { load, sender })).toBe("duplicate");
      expect(sender.messages).toHaveLength(2);
      expect(sender.messages[1].text).toContain("Your refund is complete.");
      expect(sender.messages[1].text).toContain("Your household membership is closed.");
      await expect(confirmBilling(paid, { load, sender })).rejects.toThrow("confirmation_state");
      expect(sender.messages).toHaveLength(2);
    } finally { vi.unstubAllEnvs(); }
  });
});

async function billingRows(userId: string) {
  const result = await stack.sql(
    `select (select json_agg(p order by p.id) from purchases p where p.user_id = $1)::text as purchases,
            (select json_agg(i order by i.id) from billing_intents i where i.user_id = $1)::text as intents,
            (select json_agg(e order by e.id) from billing_events e join billing_intents i on i.id = e.intent_id where i.user_id = $1)::text as events,
            (select json_agg(s order by s.id) from subscriptions s where s.user_id = $1)::text as subscriptions`, [userId]);
  return result.rows[0] as Record<"purchases" | "intents" | "events" | "subscriptions", string | null>;
}

describe("the local database is the real schema", () => {
  it("was built from the SQL files in order, with the amount rule from KW-A8", async () => {
    const applied = await stack.sql("select file from local_stack.applied order by applied_at, file");
    expect(applied.rows.map((row: { file: string }) => row.file)).toEqual(SQL_FILES);
    const functions = await stack.sql("select oid::regprocedure::text as signature from pg_proc where proname in ('kw005_apply_event','kw005_bind_session','kw005_create_intent','kwa8b_create_intent','kwa8b_retire_intent') order by 1");
    expect(functions.rows.map((row: { signature: string }) => row.signature)).toEqual([
      "kw005_apply_event(jsonb,text)", "kw005_bind_session(uuid,text)", "kw005_create_intent(uuid,text,text,integer)", "kwa8b_create_intent(uuid,text,text,integer,text)", "kwa8b_retire_intent(uuid,text)",
    ]);
  });
  it("answers unknown requests with a loud 501, and lets the public key read nothing", async () => {
    const unknown = await fetch(`${stack.apiUrl}/rest/v1/events`, { headers: { apikey: KEYS.service, authorization: `Bearer ${KEYS.service}` } });
    expect(unknown.status).toBe(501);
    await signIn(newEmail());
    const asPublic = { apikey: KEYS.anon, authorization: `Bearer ${KEYS.anon}` };
    for (const table of ["users", "purchases", "subscriptions", "billing_intents"]) {
      expect((await fetch(`${stack.apiUrl}/rest/v1/${table}?select=id`, { headers: asPublic })).status).toBe(403);
    }
  });
  it("counts rows without sending them, as the email limit does", async () => {
    const service = { apikey: KEYS.service, authorization: `Bearer ${KEYS.service}` };
    const day = "2041-02-03";
    await stack.sql("insert into notice_places (request, day) values ('count-a', $1), ('count-b', $1)", [day]);
    onTestFinished(() => stack.sql("delete from notice_places where day = $1", [day]).then(() => undefined));
    const { count, data, error } = await getDb()!.from("notice_places").select("request", { count: "exact", head: true }).eq("day", day);
    expect({ count, data, error }).toEqual({ count: 2, data: null, error: null });
    expect((await fetch(`${stack.apiUrl}/rest/v1/notice_places?select=request`, { method: "HEAD", headers: service })).status).toBe(501);
  });
  it("knows every database function the app names, so a rehearsal meets none missing", async () => {
    // Any quoted name that is a real function counts, because many calls go through a helper or choose between two names.
    const { rows } = await stack.sql(`select distinct proname as name from pg_proc where pronamespace = 'public'::regnamespace
      and not exists (select 1 from pg_depend where objid = pg_proc.oid and deptype = 'e')`);
    const files = ["lib", "app"].flatMap(dir => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter(f => /\.tsx?$/.test(f)).map(f => `${dir}/${f}`));
    const quoted = new Set(files.flatMap(f => [...readFileSync(f, "utf8").matchAll(/["'`]([a-z][a-z0-9_]+)["'`]/g)].map(([, name]) => name)));
    const named = rows.map((row: { name: string }) => row.name).filter((name: string) => quoted.has(name));
    expect(named).toEqual(expect.arrayContaining(["kwsync_create", "kwn_claim", "kwa_billing_source"]));
    const standIn = readFileSync("scripts/local-stack/stand-in.mjs", "utf8");
    expect(named.filter((name: string) => !standIn.includes(`"${name}"`))).toEqual([]);
  });
  it("keeps account writes narrow and held tables outside the fresh Data API grants", async () => {
    const grants = await stack.sql(`select
      has_column_privilege('service_role', 'public.users', 'created_at', 'update') as can_lock_user,
      has_column_privilege('service_role', 'public.users', 'auth_subject', 'update') as can_change_subject,
      has_table_privilege('service_role', 'public.purchases', 'delete') as can_delete_purchase,
      has_table_privilege('service_role', 'public.enquiries', 'insert') as can_write_held_enquiries,
      has_table_privilege('authenticated', 'public.purchases', 'select') as browser_can_read_purchases`);
    expect(grants.rows).toEqual([{
      can_lock_user: true, can_change_subject: false, can_delete_purchase: false,
      can_write_held_enquiries: false, browser_can_read_purchases: false,
    }]);
  });
});

describe("sign-in by emailed link, against the stand-in", () => {
  it("authenticates the browser that requested the emailed link", async () => {
    const email = newEmail();
    const { link, state, browserCookie } = await askForLink(email, "/plan");
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe(`${APP}/auth/callback`);
    expect(url.searchParams.get("state")).toBe(state);
    expect(url.searchParams.get("next")).toBe("/plan");
    expect(url.searchParams.get("token_hash")).toMatch(/^[a-f0-9]{56}$/);
    expect(url.searchParams.get("type")).toBe("email");
    const opened = await openLink(link, browserCookie);
    expect(opened.to.href).toBe(`${APP}/plan`);
    expect(opened.session).toBeTruthy();
    const adult = await adultFor(opened.session);
    expect(adult).toMatchObject({ email, hasPaidPurchase: false, isCurrent: false, isAdmin: false });
    expect(await adultFor(undefined)).toBeNull();
  });
  it("the same link a second time fails", async () => {
    const { link, browserCookie } = await askForLink(newEmail());
    expect((await openLink(link, browserCookie)).session).toBeTruthy();
    const again = await openLink(link, browserCookie);
    expect(again.to.pathname).toBe("/sign-in");
    expect(again.to.searchParams.get("reason")).toBe("invalid");
    expect(again.session).toBeUndefined();
  });
  it("a missing or invalid request cookie does not consume the emailed link", async () => {
    const email = newEmail();
    const { link, state, browserCookie } = await askForLink(email);
    for (const cookie of [undefined, `${FLOW_COOKIE}=${state}`, `${FLOW_COOKIE}=${"f".repeat(64)}; ${EMAIL_COOKIE}=${encodeURIComponent(email)}`]) {
      const refused = await openLink(link, cookie);
      expect(refused.to.searchParams.get("reason")).toBe("invalid");
      expect(refused.session).toBeUndefined();
    }
    expect((await openLink(link, browserCookie)).session).toBeTruthy();
  });
  it("an expired link fails", async () => {
    const { link, browserCookie } = await askForLink(newEmail());
    clockAhead = 3601 * 1000; // the stand-in's links last one hour
    try {
      const late = await openLink(link, browserCookie);
      expect(late.to.searchParams.get("reason")).toBe("invalid");
      expect(late.session).toBeUndefined();
    } finally { clockAhead = 0; }
  });
  it("signing in twice keeps one account; an older email-only account is never claimed by matching email", async () => {
    const email = newEmail();
    const first = await adultFor(await signIn(email));
    const second = await adultFor(await signIn(email));
    expect(second!.id).toBe(first!.id);
    const store = identityStore(db);
    const found = await store.find((await stack.sql("select auth_subject from users where id = $1", [first!.id])).rows[0].auth_subject);
    expect(await ensureAdultIdentity({ id: found!.auth_subject, email }, store)).toEqual(found);

    const legacy = newEmail();
    await stack.sql("insert into users (email) values ($1)", [legacy]);
    const { link, browserCookie } = await askForLink(legacy);
    const held = await openLink(link, browserCookie);
    expect(held.to.searchParams.get("reason")).toBe("link-required");
    expect(held.session).toBeUndefined();
  });
  it("sign-out ends the session at the provider as well as in the browser", async () => {
    const session = await signIn(newEmail());
    expect(await adultFor(session)).not.toBeNull();
    const response = await signOut(new NextRequest(`${APP}/auth/sign-out`, {
      method: "POST", body: new URLSearchParams({ owner: HERE.id }), headers: { origin: APP, cookie: `${HERE.current}; ${HERE.session}=${session}` },
    }));
    expect(response.status).toBe(303);
    expect(setBy(response, "session")?.value).toBe("");
    expect(await adultFor(session)).toBeNull();
  });
});

describe("paid unlock on real PostgreSQL, through the app's own functions", () => {
  it("a new adult has no access; a paid event gives access; the same event again changes nothing; a refund removes access", async () => {
    const session = await signIn(newEmail());
    const adult = (await adultFor(session))!;
    expect(hasLibraryAccess(adult)).toBe(false);

    const intent = await startPurchase(adult);
    expect(intent.amount_pence).toBe(PRICE); // the amount came from the app's one price setting
    expect(intent.session_id).toBe(madeUpSessionId(intent.id));
    expect(hasLibraryAccess(await adultFor(session))).toBe(false); // starting a purchase unlocks nothing

    const paid = madeUpEvent("paid", intent);
    expect(eventDigest(paid)).toBe(eventHash(parseBillingEvent(paid)));
    await applyEvent(paid);
    const member = (await adultFor(session))!;
    expect(member).toMatchObject({ id: adult.id, hasPaidPurchase: true, isCurrent: true });
    expect(hasLibraryAccess(member)).toBe(true);
    const afterPaid = await billingRows(adult.id);
    expect(JSON.parse(afterPaid.purchases!)).toMatchObject([{ status: "paid", tier: "system", amount_pence: PRICE, billing_intent_id: intent.id }]);

    await applyEvent(paid);
    expect(await billingRows(adult.id)).toEqual(afterPaid);
    expect(hasLibraryAccess(await adultFor(session))).toBe(true);
    // A second purchase for a paid account is refused before any intent is made.
    await expect(startPurchase(member)).rejects.toThrow("checkout_denied");

    await applyEvent(madeUpEvent("refunded", intent));
    const refunded = (await adultFor(session))!;
    expect(refunded.hasPaidPurchase).toBe(false);
    expect(hasLibraryAccess(refunded)).toBe(false);
    expect(JSON.parse((await billingRows(adult.id)).purchases!)).toMatchObject([{ status: "refunded" }]);
    // The old paid event arriving again cannot undo the refund.
    await applyEvent(paid);
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
  });

  it("an event for another account does not unlock this one", async () => {
    const mine = await signIn(newEmail());
    const theirs = await signIn(newEmail());
    const myIntent = await startPurchase((await adultFor(mine))!);
    const theirIntent = await startPurchase((await adultFor(theirs))!);
    await applyEvent(madeUpEvent("paid", theirIntent));
    expect(hasLibraryAccess(await adultFor(theirs))).toBe(true);
    expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
    // Their payment pointed at my intent is refused by the database: the checkout session does not match.
    const crossed: BillingEvent = { ...parseBillingEvent(madeUpEvent("paid", theirIntent)), id: "evt_local_crossed", intentId: myIntent.id };
    await expect(persistBillingEvent(db, crossed)).rejects.toThrow("billing_unavailable");
    expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
    expect((await billingRows((await adultFor(mine))!.id)).purchases).toBeNull();
  });

  it("event syntax allows historical prices but the database rejects an amount different from its intent", async () => {
    const session = await signIn(newEmail());
    const intent = await startPurchase((await adultFor(session))!);
    const paid = madeUpEvent("paid", intent);
    expect(parseBillingEvent({ ...paid, amountPence: PRICE - 1 }).amountPence).toBe(PRICE - 1);
    // Even past the app's own check, the database compares with the amount stored on the intent.
    const wrong = { ...parseBillingEvent(paid), amountPence: 4900 } as BillingEvent;
    await expect(persistBillingEvent(db, wrong)).rejects.toThrow("billing_unavailable");
    const rows = await billingRows((await adultFor(session))!.id);
    expect(rows.purchases).toBeNull();
    expect(rows.events).toBeNull();
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
  });

  it("the database takes the amount from the app, bounds it, and never reuses an intent at another price", async () => {
    const adult = (await adultFor(await signIn(newEmail())))!;
    const subject = (await stack.sql("select auth_subject from users where id = $1", [adult.id])).rows[0].auth_subject as string;
    const create = (args: object) => db.rpc("kw005_create_intent", { subject, package: "system", provider_price: MADE_UP_PRICE_ID, ...args });
    for (const amount of [0, -7900, 99, 100001]) expect((await create({ amount })).error?.message).toBe("invalid_amount");
    expect((await create({})).error?.code).toBe("PGRST202"); // the old three-argument function is gone
    expect((await stack.sql("select count(*)::int as n from billing_intents where user_id = $1", [adult.id])).rows[0].n).toBe(0);
    expect((await create({ amount: PRICE })).data).toMatchObject({ user_id: adult.id, amount_pence: PRICE, tier: "system" });
    expect((await create({ amount: PRICE })).data).toMatchObject({ amount_pence: PRICE }); // a retry returns the same intent
    expect((await create({ amount: PRICE + 1000 })).data).toMatchObject({ amount_pence: PRICE }); // original terms returned for reconciliation
    expect((await stack.sql("select count(*)::int as n from billing_intents where user_id = $1", [adult.id])).rows[0].n).toBe(1);
    // A later price change needs no database change: another amount within the bound is accepted for a new account.
    const other = (await adultFor(await signIn(newEmail())))!;
    const otherSubject = (await stack.sql("select auth_subject from users where id = $1", [other.id])).rows[0].auth_subject as string;
    const repriced = await db.rpc("kw005_create_intent", { subject: otherSubject, package: "system", provider_price: MADE_UP_PRICE_ID, amount: PRICE + 1000 });
    expect(repriced.data).toMatchObject({ amount_pence: PRICE + 1000 });
  });
});

describe("made-up events from the command line", () => {
  const script = path.join(process.cwd(), "scripts/local-stack/billing-event.mjs");
  const cli = (args: string[], env: Record<string, string> = {}) => run(process.execPath, [script, ...args], {
    env: { ...process.env, LOCAL_STACK_API_PORT: new URL(stack.apiUrl).port, ...env },
  });

  it("paid unlocks the signed-in account, a repeat changes nothing, refunded locks it again", async () => {
    const email = newEmail();
    const session = await signIn(email);
    const adult = (await adultFor(session))!;
    expect((await cli(["paid", email])).stdout).toContain('membership purchase is now "paid"');
    expect(hasLibraryAccess(await adultFor(session))).toBe(true);
    const afterPaid = await billingRows(adult.id);
    expect(JSON.parse(afterPaid.intents!)).toMatchObject([{ amount_pence: PRICE }]);
    await cli(["paid", email]);
    expect(await billingRows(adult.id)).toEqual(afterPaid);
    expect((await cli(["refunded", email])).stdout).toContain('membership purchase is now "refunded"');
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
    const afterRefund = await billingRows(adult.id);
    await cli(["refunded", email]);
    expect((await cli(["paid", email])).stdout).toContain("A refund is final");
    expect(await billingRows(adult.id)).toEqual(afterRefund);
  });

  it("refuses an unknown account, a refund with no payment, and NODE_ENV=production", async () => {
    await expect(cli(["paid", "nobody@example.test"])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("No signed-in account") });
    const email = newEmail();
    const session = await signIn(email);
    await expect(cli(["refunded", email])).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("Nothing to refund") });
    await expect(cli(["paid", email], { NODE_ENV: "production" })).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining("development only") });
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
  });
});

describe("KW-A8B real PostgreSQL additive billing controls", () => {
  async function account() {
    const session = await signIn(newEmail()); const adult = (await adultFor(session))!;
    const subject = (await stack.sql("select auth_subject from users where id=$1", [adult.id])).rows[0].auth_subject as string;
    return { session, adult, subject };
  }
  // Direct SQL exercises allocation invariants; the route/API replacement case below uses the stand-in.
  async function create(subject: string, amount: number = PRICE, price = MADE_UP_PRICE_ID, context = "a".repeat(64)) {
    return (await stack.sql("select * from kwa8b_create_intent($1::uuid,'system',$2,$3,$4)", [subject, price, amount, context])).rows[0];
  }
  it("binds live ids, rejects malformed/conflicting ids and keeps RPC execution service-only", async () => {
    const { subject } = await account(); const intent = await create(subject);
    for (const provider_session of ["cs_bad", "cs_live_", "cs_test_bad!", "cs_live_x/other"]) {
      expect((await db.rpc("kw005_bind_session", { intent: intent.id, provider_session })).error).toBeTruthy();
    }
    expect((await db.rpc("kw005_bind_session", { intent: intent.id, provider_session: "cs_live_fixture_db" })).error).toBeNull();
    expect((await db.rpc("kw005_bind_session", { intent: intent.id, provider_session: "cs_test_other_db" })).error).toBeTruthy();
    for (const fn of ["kws_create_intent(uuid,text,text,integer,text)", "kwa8b_create_intent(uuid,text,text,integer,text)", "kwa8b_retire_intent(uuid,text)", "kw005_bind_session(uuid,text)"]) {
      const permissions = (await stack.sql("select has_function_privilege('anon',$1,'EXECUTE') as anon, has_function_privilege('authenticated',$1,'EXECUTE') as authenticated, has_function_privilege('service_role',$1,'EXECUTE') as service", [fn])).rows[0];
      expect(permissions).toEqual({ anon: false, authenticated: false, service: true });
    }
  });
  it("stores request context before create, never assigns context to a legacy ambiguous intent or overwrites it on mode change", async () => {
    const { subject } = await account();
    const first = await create(subject);
    expect(first.provider_context).toBe("a".repeat(64));
    const changed = await create(subject, PRICE, MADE_UP_PRICE_ID, "b".repeat(64));
    expect(changed.id).toBe(first.id); expect(changed.provider_context).toBe(first.provider_context);
    const legacy = await account();
    const old = (await db.rpc("kw005_create_intent", { subject: legacy.subject, package: "system", provider_price: MADE_UP_PRICE_ID, amount: PRICE })).data;
    expect((await create(legacy.subject)).id).toBe(old.id);
    expect((await create(legacy.subject)).provider_context).toBeNull();
  });
  it("keeps an old-price bound intent addressable for late paid and refund; current-price checkout is refused while paid and after refund", async () => {
    const { session, adult, subject } = await account();
    Object.assign(plans["family-year"], { pence: 4900 });
    let intent;
    try {
      expect(checkoutConfig("system").amountPence).toBe(4900);
      intent = await create(subject, checkoutConfig("system").amountPence, "price_historical");
      const provider_session = madeUpSessionId(intent.id);
      expect((await db.rpc("kw005_bind_session", { intent: intent.id, provider_session })).error).toBeNull();
      intent.session_id = provider_session;
      await applyEvent(madeUpEvent("paid", intent));
      expect(hasLibraryAccess(await adultFor(session))).toBe(true);
    } finally { Object.assign(plans["family-year"], { pence: PRICE }); }
    expect(checkoutConfig("system").amountPence).toBe(PRICE); // change after purchase, before refund
    await expect(create(subject)).rejects.toThrow("already_paid");
    await applyEvent(madeUpEvent("refunded", intent));
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
    await expect(create(subject)).rejects.toThrow("intent_recovery_required");
    const rows = JSON.parse((await billingRows(adult.id)).purchases!);
    expect(rows).toMatchObject([{ amount_pence: 4900, status: "refunded", billing_intent_id: intent.id }]);
  });
  it("retires only a bound unpaid row, retains it, and serializes replacement allocation to one actionable base", async () => {
    const { subject, adult } = await account(); const old = await create(subject, 4900, "price_olddb");
    const provider_session = madeUpSessionId(old.id);
    const retire = () => stack.sql("select kwa8b_retire_intent($1::uuid,$2)", [old.id, provider_session]);
    await expect(retire()).rejects.toThrow("intent_recovery_required"); // local null cannot retire
    await db.rpc("kw005_bind_session", { intent: old.id, provider_session });
    // The service adapter's terminal-unpaid proof is covered by fixture tests; SQL trusts only that service.
    await retire(); await retire();
    const next = await Promise.all([create(subject), create(subject)]);
    expect(next[0].id).toBe(next[1].id); expect(next[0].id).not.toBe(old.id);
    expect(next[0].amount_pence).toBe(PRICE);
    const rows = (await stack.sql("select id,retired_at,session_id from billing_intents where user_id=$1", [adult.id])).rows;
    expect(rows).toHaveLength(2); expect(rows.filter((r: { retired_at: unknown }) => !r.retired_at)).toHaveLength(1);
    expect(rows.find((r: { id: string }) => r.id === old.id).session_id).toBe(provider_session);
    expect((await db.from("billing_intents").select("*").eq("session_id", provider_session).single()).data.id).toBe(old.id);
  });
  it("late-paid wins before retirement; neither a paid nor refunded row can be replaced", async () => {
    const { subject } = await account(); const old = await create(subject, 4900, "price_latedb");
    old.session_id = madeUpSessionId(old.id);
    await db.rpc("kw005_bind_session", { intent: old.id, provider_session: old.session_id });
    await applyEvent(madeUpEvent("paid", old));
    const retire = () => stack.sql("select kwa8b_retire_intent($1::uuid,$2)", [old.id, old.session_id]);
    await expect(retire()).rejects.toThrow("intent_recovery_required");
    await applyEvent(madeUpEvent("refunded", old));
    await expect(retire()).rejects.toThrow("intent_recovery_required");
  });
  it("KW-A9: a failed delayed payment leaves the row retireable, so the adult can buy again; once paid it never is", async () => {
    const { subject, session } = await account(); const old = await create(subject);
    old.session_id = madeUpSessionId(old.id);
    await db.rpc("kw005_bind_session", { intent: old.id, provider_session: old.session_id });
    await applyEvent({ ...madeUpEvent("failed", old), capturedAt: null }); // payment named, nothing received
    expect(hasLibraryAccess(await adultFor(session))).toBe(false);
    expect((await stack.sql("select payment_id,paid_at from billing_intents where id=$1", [old.id])).rows[0]).toEqual({ payment_id: null, paid_at: null });
    await stack.sql("select kwa8b_retire_intent($1::uuid,$2)", [old.id, old.session_id]);
    const next = await create(subject);
    expect(next.id).not.toBe(old.id); expect(next.amount_pence).toBe(PRICE);
    next.session_id = madeUpSessionId(next.id);
    await db.rpc("kw005_bind_session", { intent: next.id, provider_session: next.session_id });
    await applyEvent(madeUpEvent("paid", next));
    expect(hasLibraryAccess(await adultFor(session))).toBe(true);
    await expect(stack.sql("select kwa8b_retire_intent($1::uuid,$2)", [next.id, next.session_id])).rejects.toThrow("intent_recovery_required");
  });
});


describe("KW-A8B synthetic provider through the app routes and local API", () => {
  it("replaces terminal unpaid checkout, unlocks only its adult, and stays locked after refund and late success", async () => {
    const mine = await signIn(newEmail()); const adult = (await adultFor(mine))!;
    const unrelated = await signIn(newEmail());
    const realFetch = globalThis.fetch;
    const secret = "whsec_" + "f".repeat(40);
    let now = Math.floor(Date.now() / 1000);
    const sessions = new Map<string, Record<string, unknown>>();
    const prices = new Map([["price_oldfixture", 4900], ["price_newfixture", PRICE]]);
    const refunded = new Set<string>();
    const priceObject = (id: string) => ({ object: "price", id, livemode: false, active: true, currency: "gbp",
      unit_amount: prices.get(id), recurring: { interval: "year", interval_count: 1, usage_type: "licensed" }, type: "recurring", billing_scheme: "per_unit", transform_quantity: null });
    const invoicePayment = { object: "invoice_payment", invoice: "in_first", amount_paid: PRICE, currency: "gbp",
      status: "paid", get status_transitions() { return { paid_at: now, canceled_at: null }; }, payment: { type: "payment_intent", payment_intent: "pi_first" } };
    const invoice = { id: "in_first", object: "invoice", livemode: false, status: "paid", currency: "gbp",
      billing_reason: "subscription_create", amount_due: PRICE, amount_paid: PRICE, amount_remaining: 0,
      parent: { type: "subscription_details", subscription_details: { subscription: "sub_first" } },
      lines: { object: "list", has_more: false, data: [{ amount: PRICE, currency: "gbp", quantity: 1,
        parent: { type: "subscription_item_details", subscription_item_details: { proration: false } },
        pricing: { type: "price_details", price_details: { price: "price_newfixture" } },
        period: { start: now, end: now + 366 * 86_400 } }] },
      payments: { object: "list", has_more: false, data: [invoicePayment] } };
    const paymentFor = (payment: string) => {
      const session = [...sessions.values()].find(s => s.subscription === "sub_first" && payment === "pi_first");
      if (!session) throw Error("unknown synthetic payment");
      return session;
    };
    const refundFor = (session: Record<string, unknown>) => ({ object: "refund", id: `re_${session.client_reference_id as string}`.replace(/-/g, ""),
      charge: `ch_${session.client_reference_id as string}`.replace(/-/g, ""), payment_intent: "pi_first",
      amount: session.amount_total, currency: "gbp", status: "succeeded", created: now });
    const stripeCalls: string[] = [];
    // Absolute allowlist: real fetch can only reach this disposable loopback stack.
    // The provider branch always returns synthetic objects and has no network fallback.
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin === stack.apiUrl) return realFetch(input, init);
      if (url.origin !== "https://api.stripe.com") throw Error("unexpected network target");
      const headers = new Headers(init?.headers);
      expect(headers.get("Stripe-Version")).toBe(STRIPE_API_VERSION);
      stripeCalls.push(`${init?.method ?? "GET"} ${url.pathname}`);
      const route = url.pathname;
      if (route.startsWith("/v1/prices/")) {
        const id = route.split("/").at(-1)!;
        if (!prices.has(id)) throw Error("unknown synthetic price");
        return Response.json(priceObject(id));
      }
      if (route === "/v1/checkout/sessions" && init?.method === "POST") {
        const body = new URLSearchParams(String(init.body));
        const intent = body.get("client_reference_id")!; const price = body.get("line_items[0][price]")!;
        expect(headers.get("Idempotency-Key")).toBe(intent);
        expect(body.getAll("allowed_payment_method_types[0]")).toEqual(["card"]);
        expect(body.has("payment_method_types[0]")).toBe(false);
        expect(body.get("line_items[0][quantity]")).toBe("1");
        expect(body.get("mode")).toBe("subscription");
        expect(body.has("payment_intent_data[capture_method]")).toBe(false);
        const id = `cs_test_${intent.replace(/-/g, "")}`;
        if (!sessions.has(id)) sessions.set(id, { id, object: "checkout.session", livemode: false,
          client_reference_id: intent, fixture_price: price, mode: "subscription", subscription: null, payment_link: null,
          metadata: {}, currency: "gbp", amount_total: prices.get(price), amount_subtotal: prices.get(price),
          automatic_tax: { enabled: false }, total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 },
          status: "open", payment_status: "unpaid", payment_intent: null, payment_method_types: ["card"],
          url: `https://checkout.stripe.com/g/pay/${id}#fixture` });
        return Response.json(sessions.get(id));
      }
      if (route === "/v1/checkout/sessions") {
        const session = paymentFor(url.searchParams.get("payment_intent")!);
        return Response.json({ object: "list", has_more: false, data: [session] });
      }
      if (route.startsWith("/v1/checkout/sessions/")) {
        const session = sessions.get(route.split("/")[4]);
        if (!session) throw Error("unknown synthetic session");
        if (route.endsWith("/line_items")) return Response.json({ object: "list", has_more: false, data: [{
          quantity: 1, price: priceObject(String(session.fixture_price)), currency: "gbp", amount_total: session.amount_total,
          amount_subtotal: session.amount_total, amount_discount: 0, amount_tax: 0,
        }] });
        return Response.json(session);
      }
      if (route.startsWith("/v1/payment_intents/")) {
        const id = route.split("/").at(-1)!; const session = paymentFor(id);
        return Response.json({ object: "payment_intent", id, livemode: false, status: "succeeded", currency: "gbp",
          amount: session.amount_total, amount_received: session.amount_total, capture_method: "automatic", latest_charge: refundFor(session).charge });
      }
      if (route.startsWith("/v1/charges/")) {
        const id = route.split("/").at(-1)!;
        const session = [...sessions.values()].find(s => refundFor(s).charge === id);
        if (!session) throw Error("unknown synthetic charge");
        return Response.json({ object: "charge", id, livemode: false, payment_intent: "pi_first",
          currency: "gbp", amount: session.amount_total, amount_captured: session.amount_total,
          amount_refunded: refunded.has(String(session.id)) ? session.amount_total : 0, refunded: refunded.has(String(session.id)),
          paid: true, captured: true, status: "succeeded", disputed: false, created: now, balance_transaction: {
            object: "balance_transaction", source: id, type: "charge", currency: "gbp", amount: session.amount_total, created: now,
          } });
      }
      if (route.startsWith("/v1/refunds")) {
        const session = [...sessions.values()].find(s => route === "/v1/refunds" ?
          refundFor(s).charge === url.searchParams.get("charge") : refundFor(s).id === route.split("/").at(-1));
        if (!session || !refunded.has(String(session.id))) throw Error("unknown synthetic refund");
        const refund = refundFor(session); expect(refund).not.toHaveProperty("livemode");
        return Response.json(route === "/v1/refunds" ? { object: "list", has_more: false, data: [refund] } : refund);
      }
      if (route === "/v1/subscriptions/sub_first") return Response.json({
        id: "sub_first", object: "subscription", created: now, livemode: false, currency: "gbp", latest_invoice: invoice.id,
        status: init?.method === "DELETE" ? "canceled" : "active",
        items: { object: "list", has_more: false, data: [{ price: priceObject("price_newfixture"), quantity: 1,
          current_period_end: firstRenewal(new Date(now * 1000)).getTime() / 1000 }] } });
      if (route === "/v1/invoices/in_first") return Response.json(invoice);
      if (route === "/v1/invoices") return Response.json({ object: "list", has_more: false, data: [invoice] });
      if (route === "/v1/invoice_payments") return Response.json(invoice.payments);
      throw Error("unexpected synthetic provider request");
    });
    const checkout = () => { stubSender(); return checkoutPost(new Request(`${APP}/api/billing/checkout`, { method: "POST",
      headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" }, body: `tier=system&start_now=${startNowWording().version}&buyer=${encodeURIComponent(buyerTag("system", adult))}` })); };
    const webhook = (id: string, type: string, object: unknown) => {
      vi.stubEnv("NOTICES_SENDER", ""); // Checkout needs a sender. This test is not about the emails that follow.
      const timestamp = Math.floor(Date.now() / 1000);
      const body = JSON.stringify({ object: "event", id, type, livemode: false, created: now, data: { object } });
      const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
      return webhookPost(new Request(`${APP}/api/billing/webhook`, { method: "POST", body,
        headers: { "stripe-signature": `t=${timestamp},v1=${signature}` } }));
    };
    try {
      vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_oldfixture");
      vi.stubGlobal("fetch", fetcher);
      Object.assign(plans["family-year"], { pence: 4900 });
      await adultFor(mine);
      const first = await checkout(); expect(first.status).toBe(303);
      const old = [...sessions.values()][0];
      expect((await db.from("billing_intents").select("*").eq("session_id", old.id).single()).data).toMatchObject({ user_id: adult.id, amount_pence: 4900, retired_at: null });
      // The buyer's tick to start straight away is on file for this checkout (CCR 2013 reg 36).
      const oldIntent = (await db.from("billing_intents").select("id").eq("session_id", old.id).single()).data!;
      const [request] = (await stack.sql("select wording, requested_at from kws_start_requests where intent_id = $1", [oldIntent.id])).rows;
      expect(request.wording).toBe(startNowWording().version); expect(request.requested_at).toBeTruthy();
      // Open opportunities remain actionable: repricing cannot create a second one.
      Object.assign(plans["family-year"], { pence: PRICE }); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_newfixture");
      expect((await checkout()).headers.get("location")).toBe("/checkout/system?refused=1"); expect(sessions.size).toBe(1); // KW-A9: refusal page, was a bare 503
      old.status = "expired";
      const second = await checkout(); expect(second.status).toBe(303); expect(sessions.size).toBe(2);
      const active = [...sessions.values()][1];
      expect(second.headers.get("location")).toBe(active.url);
      const rows = (await db.from("billing_intents").select("*").eq("user_id", adult.id)).data!;
      expect(rows).toHaveLength(2);
      expect(rows.filter(r => r.retired_at === null)).toHaveLength(1);
      expect(rows.find(r => r.session_id === old.id).retired_at).toBeTruthy();
      expect(rows.find(r => r.session_id === active.id)).toMatchObject({ user_id: adult.id, amount_pence: PRICE });
      expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
      active.status = "complete"; active.payment_status = "paid";
      active.subscription = "sub_first";
      // Provider capture times are whole seconds. Keep the payment after the precise database tick.
      await new Promise(resolve => setTimeout(resolve, 1000 - Date.now() % 1000 + 25));
      now = Math.floor(Date.now() / 1000);
      expect((await webhook("evt_localnativepaid", "checkout.session.completed", active)).status).toBe(204);
      expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
      expect((await webhook("evt_localinvoice", "invoice.paid", invoice)).status).toBe(204);
      expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
      await stack.sql("select kwn_confirmation_downloaded($1,$2,now()), kwn_confirmation_saved($1,$2,now())", [adult.id, invoice.id]);
      expect(hasLibraryAccess(await adultFor(mine))).toBe(true);
      expect(hasLibraryAccess(await adultFor(unrelated))).toBe(false);
      refunded.add(String(active.id));
      expect((await webhook("evt_localnativerefund", "refund.created", refundFor(active))).status).toBe(204);
      expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
      expect((await webhook("evt_localnativelatepaid", "invoice.paid", invoice)).status).toBe(204);
      expect(hasLibraryAccess(await adultFor(mine))).toBe(false);
      expect(hasLibraryAccess(await adultFor(unrelated))).toBe(false);
      const purchase = (await db.from("billing_intents").select("*").eq("id", active.client_reference_id)).data!;
      expect(purchase).toMatchObject([{ refunded: true, user_id: adult.id, plan: "family-year", payment_id: "pi_first" }]);
      expect((await db.from("billing_subscriptions").select("*").eq("user_id", (await adultFor(unrelated))!.id)).data).toEqual([]);
      expect((await db.from("purchases").select("*").eq("user_id", (await adultFor(unrelated))!.id)).data).toEqual([]);
      expect(stripeCalls.filter(call => call === "POST /v1/checkout/sessions")).toHaveLength(2);
    } finally {
      Object.assign(plans["family-year"], { pence: PRICE }); vi.unstubAllGlobals(); vi.unstubAllEnvs();
    }
  });
});

describe("KW-A8C abandoned checkout at today's price through the app route", () => {
  it("after the session expires unpaid, the adult can start again; repeats change nothing", async () => {
    const adult = (await adultFor(await signIn(newEmail())))!;
    const realFetch = globalThis.fetch;
    const sessions = new Map<string, Record<string, unknown>>();
    const stripeCalls: string[] = [];
    const price = { object: "price", id: "price_todayfixture", livemode: false, active: true, currency: "gbp",
      unit_amount: PRICE, recurring: { interval: "year", interval_count: 1, usage_type: "licensed" }, type: "recurring", billing_scheme: "per_unit", transform_quantity: null };
    const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : String(input));
      if (url.origin === stack.apiUrl) return realFetch(input, init);
      if (url.origin !== "https://api.stripe.com") throw Error("unexpected network target");
      const route = url.pathname; stripeCalls.push(`${init?.method ?? "GET"} ${route}`);
      if (route === `/v1/prices/${price.id}`) return Response.json(price);
      if (route === "/v1/checkout/sessions" && init?.method === "POST") {
        const intent = new URLSearchParams(String(init.body)).get("client_reference_id")!;
        const id = `cs_test_${intent.replace(/-/g, "")}`;
        if (!sessions.has(id)) sessions.set(id, { id, object: "checkout.session", livemode: false, client_reference_id: intent,
          mode: "subscription", subscription: null, payment_link: null, metadata: {}, currency: "gbp", amount_total: PRICE,
          amount_subtotal: PRICE, automatic_tax: { enabled: false }, total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 },
          status: "open", payment_status: "unpaid", payment_intent: null, url: `https://checkout.stripe.com/c/pay/${id}` });
        return Response.json(sessions.get(id));
      }
      const session = route.startsWith("/v1/checkout/sessions/") ? sessions.get(route.split("/")[4]) : undefined;
      if (!session) throw Error("unexpected synthetic provider request");
      if (route.endsWith("/line_items")) return Response.json({ object: "list", has_more: false, data: [{ quantity: 1, price,
        currency: "gbp", amount_total: PRICE, amount_subtotal: PRICE, amount_discount: 0, amount_tax: 0 }] });
      return Response.json(session);
    });
    const checkout = () => checkoutPost(new Request(`${APP}/api/billing/checkout`, { method: "POST",
      headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" }, body: `tier=system&start_now=${startNowWording().version}&buyer=${encodeURIComponent(buyerTag("system", adult))}` }));
    const rows = async () => (await stack.sql("select id,session_id,retired_at from billing_intents where user_id=$1 order by created_at", [adult.id])).rows;
    try {
      stubSender(); vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", price.id);
      vi.stubGlobal("fetch", fetcher);
      expect((await checkout()).status).toBe(303);
      const abandoned = [...sessions.values()][0];
      expect((await checkout()).headers.get("location")).toBe(abandoned.url); // still open: same session, nothing retired
      expect((await rows()).filter(r => r.retired_at)).toHaveLength(0);
      abandoned.status = "expired";
      const again = await checkout();
      expect(again.status).toBe(303);
      const fresh = [...sessions.values()][1];
      expect(again.headers.get("location")).toBe(fresh.url);
      const after = await rows();
      expect(after).toHaveLength(2);
      expect(after.find(r => r.session_id === abandoned.id).retired_at).toBeTruthy();
      expect(after.find(r => r.session_id === fresh.id).retired_at).toBeNull();
      expect((await checkout()).headers.get("location")).toBe(fresh.url); // repeat changes nothing
      expect(await rows()).toEqual(after);
      expect(stripeCalls.filter(call => call === "POST /v1/checkout/sessions")).toHaveLength(2);
    } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });
});

describe("KW-A8D membership expiry and renewal on real PostgreSQL", () => {
  const DAY = 86_400_000;
  const fakeSession: CheckoutIo["createSession"] = async (intent) => ({
    id: madeUpSessionId(intent.id), url: `https://checkout.stripe.com/c/pay/${madeUpSessionId(intent.id)}`,
    intentId: intent.id, tier: intent.tier, amountPence: intent.amountPence, currency: intent.currency,
  });
  async function startRenewal(adult: AccessUser) {
    await prepareCheckout("stay-current", databaseCheckoutIo(db, adult, fakeSession, MADE_UP_PRICE_ID));
    const open = await stack.sql("select * from billing_intents where user_id=$1 and tier='stay-current' and paid_at is null and retired_at is null", [adult.id]);
    expect(open.rows).toHaveLength(1);
    return open.rows[0] as { id: string; tier: string; amount_pence: number; currency: string; created_at: string; session_id: string };
  }
  async function member() {
    const session = await signIn(newEmail());
    const intent = await startPurchase((await adultFor(session))!);
    await applyEvent(madeUpEvent("paid", intent));
    return session;
  }
  const backdate = (sql: string, id: string, days: number) => stack.sql(sql, [id, new Date(Date.now() - days * DAY).toISOString()]);

  it("setting off never ends; setting on ends; renewing before the end runs on from it, after the end from the payment day", async () => {
    const session = await member();
    const adult = (await adultFor(session))!;
    await backdate("update purchases set purchased_at=$2 where user_id=$1", adult.id, 800);
    try {
      // Off: an 800-day-old purchase still opens everything, with no end date.
      expect(hasLibraryAccess(await adultFor(session))).toBe(true);
      expect((await adultFor(session))!.accessEndsAt).toBeUndefined();

      vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
      const ended = (await adultFor(session))!;
      expect(ended.hasPaidPurchase).toBe(true);
      expect(hasLibraryAccess(ended)).toBe(false);
      await expect(startPurchase(ended)).rejects.toThrow("checkout_denied"); // a past member renews; no second first purchase

      // After the end: the new period runs from the payment.
      const first = await startRenewal(ended);
      expect(first.amount_pence).toBe(PRICE);
      await applyEvent(madeUpEvent("paid", first));
      const renewed = (await adultFor(session))!;
      expect(hasLibraryAccess(renewed)).toBe(true);
      const paidAt = new Date((await stack.sql("select paid_at from billing_intents where id=$1", [first.id])).rows[0].paid_at).getTime();
      expect(Date.parse(renewed.accessEndsAt!)).toBe(paidAt + 365 * DAY);
      // Not yet within 30 days of the end: no renewal, and nothing is written.
      await expect(prepareCheckout("stay-current", databaseCheckoutIo(db, renewed, fakeSession, MADE_UP_PRICE_ID))).rejects.toThrow("checkout_denied");

      // Before the end: move the first renewal back 350 days (15 days left), renew again, and it runs on from the end.
      await backdate("update billing_intents set paid_at=$2 where id=$1", first.id, 350);
      const near = (await adultFor(session))!;
      const endBefore = Date.parse(near.accessEndsAt!);
      expect(endBefore - Date.now()).toBeLessThan(16 * DAY);
      const second = await startRenewal(near);
      await applyEvent(madeUpEvent("paid", second));
      expect(Date.parse((await adultFor(session))!.accessEndsAt!)).toBe(endBefore + 365 * DAY);

      // Turning the setting off again: access never ends, exactly as before.
      vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "");
      expect((await adultFor(session))!.accessEndsAt).toBeUndefined();
    } finally { vi.unstubAllEnvs(); }
  });

  it("an abandoned renewal checkout does not block the next one, through the app route, with the setting on or off", async () => {
    for (const days of ["365", undefined]) {
      const session = await member();
      const adult = (await adultFor(session))!;
      // On: the access period has passed. Off: the July rule (updates period over) applies, unchanged.
      await backdate("update purchases set purchased_at=$2, updates_until=($2::timestamptz)::date where user_id=$1", adult.id, 400);
      const realFetch = globalThis.fetch;
      const sessions = new Map<string, Record<string, unknown>>();
      const stripeCalls: string[] = [];
      const price = { object: "price", id: "price_renewalfixture", livemode: false, active: true, currency: "gbp",
        unit_amount: PRICE, recurring: null, type: "one_time", billing_scheme: "per_unit", transform_quantity: null };
      const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        const url = new URL(input instanceof Request ? input.url : String(input));
        if (url.origin === stack.apiUrl) return realFetch(input, init);
        if (url.origin !== "https://api.stripe.com") throw Error("unexpected network target");
        const route = url.pathname; stripeCalls.push(`${init?.method ?? "GET"} ${route}`);
        if (route === `/v1/prices/${price.id}`) return Response.json(price);
        if (route === "/v1/checkout/sessions" && init?.method === "POST") {
          const intent = new URLSearchParams(String(init.body)).get("client_reference_id")!;
          const id = `cs_test_${intent.replace(/-/g, "")}`;
          if (!sessions.has(id)) sessions.set(id, { id, object: "checkout.session", livemode: false, client_reference_id: intent,
            mode: "payment", subscription: null, payment_link: null, metadata: {}, currency: "gbp", amount_total: PRICE,
            amount_subtotal: PRICE, automatic_tax: { enabled: false }, total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 },
            status: "open", payment_status: "unpaid", payment_intent: null, url: `https://checkout.stripe.com/c/pay/${id}` });
          return Response.json(sessions.get(id));
        }
        const found = route.startsWith("/v1/checkout/sessions/") ? sessions.get(route.split("/")[4]) : undefined;
        if (!found) throw Error("unexpected synthetic provider request");
        if (route.endsWith("/line_items")) return Response.json({ object: "list", has_more: false, data: [{ quantity: 1, price,
          currency: "gbp", amount_total: PRICE, amount_subtotal: PRICE, amount_discount: 0, amount_tax: 0 }] });
        return Response.json(found);
      });
      const checkout = async () => checkoutPost(new Request(`${APP}/api/billing/checkout`, { method: "POST",
        headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" }, body: `tier=stay-current&start_now=${startNowWording().version}&buyer=${encodeURIComponent(buyerTag("stay-current", (await adultFor(session))!))}` }));
      const rows = async () => (await stack.sql("select id,session_id,retired_at from billing_intents where user_id=$1 and tier='stay-current' order by created_at", [adult.id])).rows;
      try {
        stubSender(); vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
        vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", price.id);
        if (days) vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", days);
        vi.stubEnv("STRIPE_PRICE_MEMBERSHIP", price.id);
        vi.stubGlobal("fetch", fetcher);
        browser.session = session;
        const started = await checkout();
        expect(started.status, `days=${days}`).toBe(303);
        const abandoned = [...sessions.values()][0];
        expect(started.headers.get("location")).toBe(abandoned.url);
        expect((await checkout()).headers.get("location")).toBe(abandoned.url); // still open: same session, nothing retired
        abandoned.status = "expired";
        const again = await checkout();
        const fresh = [...sessions.values()][1];
        expect(again.headers.get("location"), `days=${days}`).toBe(fresh.url);
        const after = await rows();
        expect(after).toHaveLength(2);
        expect(after.find(r => r.session_id === abandoned.id).retired_at).toBeTruthy();
        expect(after.find(r => r.session_id === fresh.id).retired_at).toBeNull();
        expect((await checkout()).headers.get("location")).toBe(fresh.url); // a repeat changes nothing
        expect(await rows()).toEqual(after);
        expect(stripeCalls.filter(call => call === "POST /v1/checkout/sessions")).toHaveLength(2);
      } finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
    }
  });

  it("a refunded parent still cannot buy again or renew, with the setting on", async () => {
    const session = await signIn(newEmail());
    const adult = (await adultFor(session))!;
    const intent = await startPurchase(adult);
    await applyEvent(madeUpEvent("paid", intent));
    await applyEvent(madeUpEvent("refunded", intent));
    try {
      vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
      const refunded = (await adultFor(session))!;
      expect(hasLibraryAccess(refunded)).toBe(false);
      const before = await billingRows(adult.id);
      await expect(startPurchase(refunded)).rejects.toThrow();
      await expect(prepareCheckout("stay-current", databaseCheckoutIo(db, refunded, fakeSession, MADE_UP_PRICE_ID))).rejects.toThrow("checkout_denied");
      // Even called directly, the database refuses a renewal for a refunded membership.
      const subject = (await stack.sql("select auth_subject from users where id=$1", [adult.id])).rows[0].auth_subject;
      const direct = await db.rpc("kwa8d_create_renewal", { subject, provider_price: MADE_UP_PRICE_ID, amount: PRICE, context_digest: null });
      expect(direct.error?.message).toContain("refunded");
      expect(await billingRows(adult.id)).toEqual(before);
    } finally { vi.unstubAllEnvs(); }
  });
});

// KW-FULL-LOCAL-A: same authenticated routes as the browser, real SQL, synthetic provider only.
describe("local account self-service commerce", () => {
  it("binds fictional checkout, exports only the owner, persists pending retries and confirms a terminal refund", async () => {
    const { POST: localCheckout } = await import("../app/api/billing/local/route");
    const { POST: refund } = await import("../app/api/account/refund/route");
    const { GET: exportAccount } = await import("../app/api/account/export/route");
    const email = newEmail();
    const token = await signIn(email); const adult = (await adultFor(token))!;
    const post = (route: string, body: string) => new Request(`${APP}${route}`, { method: "POST",
      headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" }, body });
    expect((await localCheckout(post("/api/billing/local", "action=start"))).headers.get("location")).toBe("/checkout/system?refused=start");
    // The tick must carry the version of the words shown now (Astra round 3).
    expect((await localCheckout(post("/api/billing/local", "action=start&start_now=yes"))).headers.get("location")).toBe("/checkout/system?refused=changed");
    expect((await localCheckout(post("/api/billing/local", `action=start&start_now=${startNowWording().version}`))).headers.get("location")).toBe("/account");
    const readIntent = async () => (await db.from("billing_intents").select("*").eq("user_id", adult.id).single()).data;
    const intent = await readIntent();
    expect(intent.session_id).toBe(madeUpSessionId(intent.id));
    expect((await localCheckout(post("/api/billing/local", "action=pay"))).headers.get("location")).toBe("/account");
    expect((await adultFor(token))?.hasPaidPurchase).toBe(true);
    const exported = await exportAccount(); expect(exported.headers.get("cache-control")).toContain("no-store");
    expect(await exported.json()).toMatchObject({ email, purchases: [{ id: intent.id, amount_pence: PRICE }] });
    const foreign = await signIn(newEmail()); await adultFor(foreign);
    expect((await refund(post("/api/account/refund", `purchase=${intent.id}&action=request`))).status).toBe(404);
    await adultFor(token);
    const body = `purchase=${intent.id}&action=request`;
    const before = await billingRows(adult.id);
    for (let retry = 0; retry < 2; retry++) {
      expect((await refund(post("/api/account/refund", body))).headers.get("location")).toBe("/account");
      expect(await billingRows(adult.id)).toEqual(before); // pending/retry does not change grant or financial rows
    }
    const status = () => fetch(`${stack.apiUrl}/local-billing/status`, { method: "POST", headers: {
      apikey: KEYS.service, "content-type": "application/json" }, body: JSON.stringify({ userId: adult.id, intentId: intent.id }) }).then(r => r.json());
    expect(await status()).toEqual({ status: "pending" });
    expect((await refund(post("/api/account/refund", `purchase=${intent.id}&action=confirm`))).status).toBe(303);
    expect(await status()).toEqual({ status: "confirmed" });
    expect((await adultFor(token))?.hasPaidPurchase).toBe(false);
    const confirmed = await billingRows(adult.id);
    expect((await refund(post("/api/account/refund", `purchase=${intent.id}&action=confirm`))).status).toBe(303);
    expect(await billingRows(adult.id)).toEqual(confirmed);
    await applyEvent(madeUpEvent("paid", intent)); // late success may never restore the refunded purchase
    expect((await adultFor(token))?.hasPaidPurchase).toBe(false);
    expect((await readIntent()).refunded).toBe(true);
  });
});

describe("the stand-in's refund window is the account's (Astra round 3)", () => {
  it("a 3 December 10:00 purchase can be refunded at 18:00 on 17 December and not on 18 December", async () => {
    const { POST: localCheckout } = await import("../app/api/billing/local/route");
    const token = await signIn(newEmail()); const adult = (await adultFor(token))!;
    const post = (route: string, body: string) => new Request(`${APP}${route}`, { method: "POST",
      headers: { origin: APP, "content-type": "application/x-www-form-urlencoded" }, body });
    await localCheckout(post("/api/billing/local", `action=start&start_now=${startNowWording().version}`));
    await localCheckout(post("/api/billing/local", "action=pay"));
    const intent = (await db.from("billing_intents").select("*").eq("user_id", adult.id).single()).data;
    await stack.sql("update billing_intents set paid_at = '2026-12-03T10:00:00Z' where id = $1", [intent.id]);
    const ask = (at: string) => { clockAhead = Date.parse(at) - Date.now(); return fetch(`${stack.apiUrl}/local-billing/refund`, { method: "POST",
      headers: { apikey: KEYS.service, "content-type": "application/json" }, body: JSON.stringify({ userId: adult.id, intentId: intent.id }) }); };
    try {
      expect((await ask("2026-12-18T00:00:00Z")).status).toBe(409); // 00:00 on 18 December: over
      expect((await ask("2026-12-17T18:00:00Z")).status).toBe(200);
    } finally { clockAhead = 0; }
  });
});

describe("KW-ERASE atomic account erasure", () => {
  beforeEach(() => {
    vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40)); vi.stubEnv("STRIPE_PRICE_SYSTEM", MADE_UP_PRICE_ID);
  });
  afterEach(() => vi.unstubAllEnvs());
  async function fixture(paid = true) {
    const email = newEmail(); const session = await signIn(email);
    const adult = (await adultFor(session))!;
    const subject = (await stack.sql("select auth_subject from users where id=$1", [adult.id])).rows[0].auth_subject as string;
    const intent = await startPurchase(adult);
    // These erasure cases exercise historical one-off sessions, including delayed payment intents.
    await stack.sql("update billing_intents set plan = null, period_end = period_start + interval '1 year' where id=$1", [intent.id]);
    if (paid) await applyEvent(madeUpEvent("paid", intent));
    return { email, session, adult, subject, intent };
  }
  const erase = (subject: string, hash: string) => db.rpc("kwe_erase_account", { subject, receipt_hash: hash, terminal_proofs: [] });
  // The real read-only verifier against made-up provider responses; no live services.
  function terminalProof(status: "expired" | "complete" | "open", paymentStatus?: "canceled" | "processing") {
    return (intent: Parameters<ReturnType<typeof nativeTerminalUnpaid>>[0]) => {
      const price = { object: "price", id: intent.priceId, livemode: false, active: true, currency: "gbp",
        unit_amount: intent.amountPence, recurring: null, type: "one_time", billing_scheme: "per_unit", transform_quantity: null };
      const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        expect(init?.method ?? "GET").toBe("GET");
        const url = new URL(String(input));
        expect(url.origin).toBe("https://api.stripe.com");
        if (url.pathname === `/v1/checkout/sessions/${intent.sessionId}`) return Response.json({
          id: intent.sessionId, object: "checkout.session", livemode: false, client_reference_id: intent.id,
          mode: "payment", subscription: null, payment_link: null, metadata: {}, currency: "gbp",
          amount_total: intent.amountPence, amount_subtotal: intent.amountPence, automatic_tax: { enabled: false },
          total_details: { amount_discount: 0, amount_tax: 0, amount_shipping: 0 }, status, payment_status: "unpaid",
          payment_intent: paymentStatus ? "pi_terminalfixture" : null,
        });
        if (url.pathname === `/v1/checkout/sessions/${intent.sessionId}/line_items`) return Response.json({
          object: "list", has_more: false, data: [{ quantity: 1, price, currency: "gbp", amount_total: intent.amountPence,
            amount_subtotal: intent.amountPence, amount_discount: 0, amount_tax: 0 }],
        });
        if (url.pathname === "/v1/payment_intents/pi_terminalfixture") return Response.json({
          id: "pi_terminalfixture", object: "payment_intent", livemode: false, status: paymentStatus,
          amount_received: 0, amount: intent.amountPence, currency: "gbp",
        });
        throw Error("unexpected synthetic provider request");
      });
      return nativeTerminalUnpaid({ key: "sk_test_fixture", webhookSecret: "whsec_" + "f".repeat(40), mode: "test" }, APP, fetcher)(intent);
    };
  }
  it.each(["abandoned", "failed"] as const)("deletes after a %s checkout is proven terminal, retaining minimal financial records", async kind => {
    const { adult, subject, intent, session } = await fixture(false);
    await applyEvent({ ...madeUpEvent("failed", intent), kind });
    const receipt = `made-up-${kind}-erasure`;
    await eraseAccount(db, adult.id, subject, receipt, terminalProof(kind === "abandoned" ? "expired" : "complete", kind === "failed" ? "canceled" : undefined));
    const removeProvider = vi.fn(async (id: string) => { await stack.sql("delete from auth.users where id=$1", [id]); });
    await finishErasure(db, receipt, removeProvider);
    await finishErasure(db, receipt, removeProvider);
    expect(removeProvider).toHaveBeenCalledTimes(1);
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toEqual([]);
    expect(await adultFor(session)).toBeNull();
    expect((await stack.sql("select user_id,auth_subject,provider_context,erased_at,retired_at,amount_pence,currency,session_id from billing_intents where id=$1", [intent.id])).rows)
      .toEqual([{ user_id: null, auth_subject: null, provider_context: null, erased_at: expect.anything(), retired_at: expect.anything(), amount_pence: PRICE, currency: "GBP", session_id: intent.session_id }]);
    expect((await stack.sql("select kind from billing_events where intent_id=$1", [intent.id])).rows).toEqual([{ kind }]);
    expect((await stack.sql("select subject from kwe_erasure_jobs where receipt_hash=$1", [receiptHash(receipt)])).rows).toEqual([{ subject: null }]);
  });
  it.each(["open", "processing", "unavailable"] as const)("refuses a %s checkout with all rows unchanged", async state => {
    const { adult, subject } = await fixture(false);
    const before = await billingRows(adult.id);
    const userBefore = (await stack.sql("select * from users where id=$1", [adult.id])).rows;
    const proof = state === "unavailable" ? async () => { throw Error("provider unavailable"); }
      : terminalProof(state === "open" ? "open" : "complete", state === "processing" ? "processing" : undefined);
    await expect(eraseAccount(db, adult.id, subject, "made-up-refusal", proof)).rejects.toThrow("payment_in_progress");
    expect(await billingRows(adult.id)).toEqual(before);
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toEqual(userBefore);
    expect((await stack.sql("select * from kwe_erasure_jobs where subject=$1", [subject])).rows).toEqual([]);
  });
  it("deletes a member with an unfinished renewal only once that renewal is proven terminal", async () => {
    const { session, subject, intent: base } = await fixture();
    const adult = (await adultFor(session))!;
    await stack.sql("update purchases set updates_until=(now()-interval '400 days')::date where user_id=$1", [adult.id]);
    const createSession: CheckoutIo["createSession"] = async i => ({ id: madeUpSessionId(i.id),
      url: `https://checkout.stripe.com/c/pay/${madeUpSessionId(i.id)}`, intentId: i.id, tier: i.tier, amountPence: i.amountPence, currency: i.currency });
    await prepareCheckout("stay-current", databaseCheckoutIo(db, adult, createSession, MADE_UP_PRICE_ID));
    const renewal = (await stack.sql("select * from billing_intents where user_id=$1 and tier='stay-current'", [adult.id])).rows[0];
    const before = await billingRows(adult.id);
    await expect(eraseAccount(db, adult.id, subject, "made-up-renewal", terminalProof("open"))).rejects.toThrow("payment_in_progress");
    expect(await billingRows(adult.id)).toEqual(before);
    await applyEvent({ ...madeUpEvent("failed", renewal), kind: "abandoned" });
    await eraseAccount(db, adult.id, subject, "made-up-renewal", terminalProof("expired"));
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toEqual([]);
    const retained = (await stack.sql("select user_id,auth_subject,provider_context,erased_at from billing_intents where id=$1", [renewal.id])).rows[0];
    expect(retained).toEqual({ user_id: null, auth_subject: null, provider_context: null, erased_at: expect.anything() });
    expect((await stack.sql("select user_id,amount_pence,status from purchases where billing_intent_id=$1", [base.id])).rows)
      .toEqual([{ user_id: null, amount_pence: PRICE, status: "paid" }]);
    expect((await stack.sql("select kind from billing_events where intent_id=$1", [renewal.id])).rows).toEqual([{ kind: "abandoned" }]);
  });
  it("rolls retirement back if another intent appeared while provider proof was being read", async () => {
    const { adult, subject, intent } = await fixture(false);
    // Simulate the server's read-only snapshot before another opportunity is allocated.
    await stack.sql("insert into billing_intents(user_id,auth_subject,tier,price_id,amount_pence,period_start,period_end) select user_id,auth_subject,'stay-current',price_id,amount_pence,period_start,period_end from billing_intents where id=$1", [intent.id]);
    const before = await billingRows(adult.id);
    const result = await db.rpc("kwe_erase_account", { subject, receipt_hash: "d".repeat(64),
      terminal_proofs: [{ intent: intent.id, provider_session: intent.session_id }] });
    expect(result.error?.message).toContain("payment_in_progress");
    expect(await billingRows(adult.id)).toEqual(before);
    expect((await stack.sql("select retired_at from billing_intents where id=$1", [intent.id])).rows[0].retired_at).toBeNull();
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toHaveLength(1);
  });
  it("erases personal rows in one transaction, retains minimal payments/events, then accepts late refund and paid notices without restoring access", async () => {
    const { email, session, adult, subject, intent } = await fixture();
    const unrelated = await fixture();
    const household = (await stack.sql("insert into households(owner_user_id) values($1) returning id", [adult.id])).rows[0].id;
    const questionnaire = (await stack.sql("insert into questionnaires(user_id,household_id) values($1,$2) returning id", [adult.id, household])).rows[0].id;
    await stack.sql("insert into plans(user_id,household_id,questionnaire_id,content_mdx) values($1,$2,$3,'Made-up plan')", [adult.id, household, questionnaire]);
    const hash = "e".repeat(64);
    expect((await erase(subject, hash)).error).toBeNull();
    expect((await erase(subject, hash)).error).toBeNull();
    for (const [table, column] of [["users", "id"], ["households", "owner_user_id"], ["questionnaires", "user_id"], ["plans", "user_id"], ["subscriptions", "user_id"]]) {
      expect((await stack.sql(`select * from ${table} where ${column}=$1`, [adult.id])).rows).toEqual([]);
    }
    expect((await stack.sql("select user_id,auth_subject,provider_context,erased_at from billing_intents where id=$1", [intent.id])).rows[0]).toMatchObject({ user_id: null, auth_subject: null, provider_context: null, erased_at: expect.anything() });
    expect((await stack.sql("select user_id,amount_pence,status from purchases where billing_intent_id=$1", [intent.id])).rows).toEqual([{ user_id: null, amount_pence: PRICE, status: "paid" }]);
    expect((await stack.sql("select * from billing_events where intent_id=$1", [intent.id])).rows).toHaveLength(1);
    expect(await adultFor(session)).toBeNull();
    // Pending provider deletion cannot recreate the same subject, even through the identity store.
    await expect(ensureAdultIdentity({ id: subject, email }, identityStore(db))).rejects.toThrow();
    await applyEvent(madeUpEvent("refunded", intent));
    await applyEvent({ ...madeUpEvent("paid", intent), id: "evt_lateerased" });
    expect((await stack.sql("select * from billing_events where intent_id=$1", [intent.id])).rows.length).toBeGreaterThanOrEqual(2);
    expect((await stack.sql("select refunded from billing_intents where id=$1", [intent.id])).rows[0].refunded).toBe(true);
    expect((await stack.sql("select status from purchases where billing_intent_id=$1", [intent.id])).rows[0].status).toBe("refunded");
    expect(await adultFor(session)).toBeNull();
    expect(hasLibraryAccess(await adultFor(unrelated.session))).toBe(true);
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toEqual([]);
    const pendingLink = await askForLink(email);
    const pendingCallback = await openCallback(new NextRequest(pendingLink.link, { headers: { cookie: pendingLink.browserCookie } }));
    expect(pendingCallback.headers.get("location")).toBe(`${APP}/account/delete?state=retry`);
    expect(pendingCallback.cookies.get("kw_erasure_retry")?.value).toMatch(/^[a-f0-9]{64}$/);
    expect(setBy(pendingCallback, "session")).toBeUndefined(); // The request carried no sign-in, so there is none to end or start.
    // The verified sign-in rebinds the pending job to the receipt it just issued (the job was created with an
    // arbitrary hash above, standing in for a lost cookie or a rotated server key).
    const { finishErasure, receiptHash } = await import("../lib/account-erasure");
    const issued = pendingCallback.cookies.get("kw_erasure_retry")!.value;
    expect((await stack.sql("select receipt_hash from kwe_erasure_jobs where subject=$1", [subject])).rows)
      .toEqual([{ receipt_hash: receiptHash(issued) }]);
    expect((await stack.sql("select * from kwe_erasure_jobs where receipt_hash=$1", [hash])).rows).toEqual([]);
    // Injectable local provider admin deletion, then erase the temporary subject.
    const fakeProvider = vi.fn(async (id: string) => { await stack.sql("delete from auth.users where id=$1", [id]); });
    await finishErasure(db, issued, fakeProvider);
    await finishErasure(db, issued, fakeProvider);
    expect(fakeProvider).toHaveBeenCalledTimes(1);
    const fresh = (await adultFor(await signIn(email)))!;
    expect(fresh.id).not.toBe(adult.id); expect(fresh.hasPaidPurchase).toBe(false);
  });
  it("accepts a late capture on a retired erased intent and never recreates entitlements", async () => {
    const { subject, intent, adult } = await fixture(false);
    // A read-only provider retirement proof belongs to the existing checkout path.
    expect((await db.rpc("kwa8b_retire_intent", { intent: intent.id, provider_session: intent.session_id })).error).toBeNull();
    expect((await erase(subject, "f".repeat(64))).error).toBeNull();
    await applyEvent(madeUpEvent("paid", intent));
    await applyEvent(madeUpEvent("refunded", intent));
    expect((await stack.sql("select paid_at,refunded,user_id,auth_subject from billing_intents where id=$1", [intent.id])).rows[0])
      .toMatchObject({ paid_at: expect.anything(), refunded: true, user_id: null, auth_subject: null });
    expect((await stack.sql("select * from purchases where billing_intent_id=$1", [intent.id])).rows).toEqual([]);
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toEqual([]);
    expect((await stack.sql("select * from subscriptions where billing_user_id=$1", [adult.id])).rows).toEqual([]);
  });
  it("refuses a payment in progress without changing any rows, including unbound opportunities", async () => {
    const { adult, subject, intent } = await fixture(false);
    const before = await billingRows(adult.id);
    expect((await erase(subject, "a".repeat(64))).error?.message).toContain("payment_in_progress");
    expect(await billingRows(adult.id)).toEqual(before);
    await stack.sql("update billing_intents set session_id=null where id=$1", [intent.id]);
    expect((await erase(subject, "a".repeat(64))).error?.message).toContain("payment_in_progress");
    expect((await stack.sql("select * from users where id=$1", [adult.id])).rows).toHaveLength(1);
    expect((await stack.sql("select * from kwe_erasure_jobs where subject=$1", [subject])).rows).toEqual([]);
  });
  it("rolls every erasure change back when a later delete fails", async () => {
    const { adult, subject, intent } = await fixture();
    const before = await billingRows(adult.id);
    // Deliberate database failure after detachment; exercise real transaction rollback.
    await stack.sql("create function public.kwe_test_refuse() returns trigger language plpgsql as $$ begin raise exception 'made_up_failure'; end $$");
    await stack.sql("create trigger kwe_test_refuse before delete on users for each row execute function kwe_test_refuse()");
    try { expect((await erase(subject, "b".repeat(64))).error?.message).toContain("made_up_failure"); }
    finally { await stack.sql("drop trigger kwe_test_refuse on users"); await stack.sql("drop function kwe_test_refuse()"); }
    expect(await billingRows(adult.id)).toEqual(before);
    expect((await stack.sql("select erased_at from billing_intents where id=$1", [intent.id])).rows[0].erased_at).toBeNull();
    expect((await stack.sql("select * from kwe_erasure_jobs where subject=$1", [subject])).rows).toEqual([]);
  });
  it("keeps the provider work retryable on failure, and denies public callers", async () => {
    const { subject } = await fixture();
    const { finishErasure, receiptHash } = await import("../lib/account-erasure");
    const receipt = "made-up-provider-retry";
    expect((await erase(subject, receiptHash(receipt))).error).toBeNull();
    await expect(finishErasure(db, receipt, async () => { throw Error("provider_down"); })).rejects.toThrow("provider_down");
    expect((await stack.sql("select subject from kwe_erasure_jobs where receipt_hash=$1", [receiptHash(receipt)])).rows[0].subject).toBe(subject);
    await finishErasure(db, receipt, async id => { await stack.sql("delete from auth.users where id=$1", [id]); });
    expect((await stack.sql("select subject from kwe_erasure_jobs where receipt_hash=$1", [receiptHash(receipt)])).rows[0].subject).toBeNull();
    const publicHeaders = { apikey: KEYS.anon, authorization: `Bearer ${KEYS.anon}`, "content-type": "application/json" };
    expect((await fetch(`${stack.apiUrl}/rest/v1/rpc/kwe_erase_account`, { method: "POST", headers: publicHeaders, body: JSON.stringify({ subject, receipt_hash: "c".repeat(64), terminal_proofs: [] }) })).status).toBe(403);
    expect((await fetch(`${stack.apiUrl}/rest/v1/kwe_erasure_jobs?select=subject`, { headers: publicHeaders })).status).toBe(403);
  });
});

// KW-RENEW-REHEARSAL: one journey, using the existing real PostgreSQL stack and app functions.
import { renewalRehearsal, rehearsalCheckout } from "../scripts/local-stack/renewal-rehearsal.mjs";
import { resolveAdultSession } from "../lib/auth/session";
import { accessOpen, renewalOpen } from "../lib/membership";
import { stubSender } from "../tests/helpers/sender-env";
import { cookiesOf, setBy } from "../tests/helpers/sign-in-cookies";
const HERE = cookiesOf("adult");

it("synthetic purchase-expiry-renewal journey through the existing checkout and access reader", async () => {
  let session: string;
  let fixtureId: string;
  let firstEnd: string;
  let paidRowsBeforeExpiry: Record<string, string | null>;
  type State = { adult: AccessUser; at: string; endsAt: string; open: boolean; renewalAvailable: boolean };
  const states: State[] = [];
  try {
    vi.stubEnv("MEMBERSHIP_ACCESS_DAYS", "365");
    const journey = await renewalRehearsal({
      async createAdult(email: string) {
        session = await signIn(email);
        const adult = (await adultFor(session))!;
        fixtureId = adult.id;
        return adult;
      },
      async checkout(tier: "system" | "stay-current", adult: AccessUser, historicalAt?: number) {
        expect(adult.id).toBe(fixtureId);
        await prepareCheckout(tier, databaseCheckoutIo(db, adult, rehearsalCheckout, MADE_UP_PRICE_ID));
        const rows = await stack.sql("select * from billing_intents where user_id=$1 and tier=$2", [fixtureId, tier]);
        expect(rows.rows).toHaveLength(1);
        const intent = rows.rows[0];
        expect(intent.amount_pence).toBe(checkoutConfig(tier).amountPence);
        if (historicalAt !== undefined) {
          // Only this newly-created unpaid synthetic intent is moved; event binding still runs unchanged.
          await stack.sql("update billing_intents set created_at=$3 where id=$1 and user_id=$2 and paid_at is null",
            [intent.id, fixtureId, new Date(historicalAt).toISOString()]);
          intent.created_at = new Date(historicalAt).toISOString();
        }
        return intent;
      },
      apply: applyEvent,
      async read(id: string, now: number): Promise<State> {
        expect(id).toBe(fixtureId);
        // The real session resolver with the same real DB rows, and its supported read-only test clock.
        const resolved = await resolveAdultSession(session, {
          verify: async () => ({ id: (await stack.sql("select auth_subject from users where id=$1", [id])).rows[0].auth_subject,
            email: (await adultFor(session))!.email }),
          findAdult: identityStore(db).find,
          async accessRows() {
            const purchases = await db.from("purchases").select("*").eq("user_id", id);
            const subscriptions = await db.from("subscriptions").select("*").eq("user_id", id);
            const renewals = await db.from("billing_intents").select("*").eq("user_id", id).eq("tier", "stay-current");
            expect([purchases.error, subscriptions.error, renewals.error]).toEqual([null, null, null]);
            return { purchases: purchases.data!, subscriptions: subscriptions.data!, renewals: renewals.data! };
          },
        }, now);
        expect(resolved.status).toBe("authenticated");
        const adult = resolved.user!;
        return { adult, at: new Date(now).toISOString(), endsAt: adult.accessEndsAt!,
          open: adult.hasPaidPurchase && accessOpen(adult.accessEndsAt, now), renewalAvailable: renewalOpen(adult.accessEndsAt, now) };
      },
      async report(step: string, state: State) {
        states.push(state);
        if (step.startsWith("2.")) {
          firstEnd = state.endsAt;
          expect(state.open).toBe(true);
          expect(Date.parse(state.endsAt) - Date.parse(state.at)).toBe(365 * 86_400_000);
          paidRowsBeforeExpiry = await billingRows(fixtureId);
        }
      },
    }, async (expired: State) => {
      expect(expired.at).toBe(firstEnd);
      expect(expired.open).toBe(false);
      expect(expired.renewalAvailable).toBe(true);
      // Expiry reads have made no payment, event or automatic renewal.
      expect(await billingRows(fixtureId)).toEqual(paidRowsBeforeExpiry);
      expect((await stack.sql("select * from billing_intents where user_id=$1 and tier='stay-current'", [fixtureId])).rows).toEqual([]);
      return true; // Explicit synthetic renewal choice after observing expiry.
    });
    expect(states.map(state => state.open)).toEqual([true, true, false, false, true]);
    expect(journey.unpaid!.endsAt).toBe(firstEnd!);
    expect(journey.renewed!.open).toBe(true);
    const payment = (await stack.sql("select paid_at from billing_intents where id=$1", [journey.renewal!.id])).rows[0].paid_at;
    expect(Date.parse(journey.renewed!.endsAt)).toBe(new Date(payment).getTime() + 365 * 86_400_000);
    const beforeReplay = await billingRows(fixtureId!);
    await applyEvent(journey.renewalEvent!);
    expect(await billingRows(fixtureId!)).toEqual(beforeReplay);
    expect((await adultFor(session!))!.accessEndsAt).toBe(journey.renewed!.endsAt);
    expect(hasLibraryAccess(await adultFor(session!))).toBe(true);
  } finally { vi.unstubAllEnvs(); }
});

describe("prepaid gift memberships", () => {
  const hash = (code: string) => createHash("sha256").update(code).digest("hex");
  /** Only a site taking test payments emails about a test gift. */
  const testBilling = () => {
    for (const [key, value] of Object.entries({ BILLING_MODE: "test", STRIPE_SECRET_KEY: "sk_test_fixture", STRIPE_WEBHOOK_SECRET: "whsec_" + "f".repeat(40),
      STRIPE_PRICE_SYSTEM: "price_system" })) vi.stubEnv(key, value);
    onTestFinished(() => { vi.unstubAllEnvs(); });
  };
  async function giftPayment(daysAgo = 0) {
    const buyerSession = await signIn(newEmail());
    const buyer = (await adultFor(buyerSession))!;
    const io = databaseCheckoutIo(db, buyer, async () => { throw new Error("no provider"); }, "price_gift", undefined, hash("gift"));
    const row = await io.createIntent(buyer.id, "gift");
    const intent = row.id;
    await io.bindSession(intent, madeUpSessionId(intent));
    const paid = new Date(Date.now() - daysAgo * 86_400_000);
    await stack.sql("update billing_intents set created_at=$2::timestamptz - interval '1 minute' where id=$1", [intent, paid]);
    await io.noteStartNow(intent, startNowWording(paid).version);
    await stack.sql("update kws_start_requests set requested_at=$2::timestamptz - interval '1 second' where intent_id=$1", [intent, paid]);
    const terms = { id: intent, tier: row.tier, amount_pence: row.amountPence, currency: row.currency, created_at: paid.toISOString() };
    await applyEvent(madeUpEvent("paid", terms));
    const details = { buyer: buyer.id, intent, mode: "test" };
    const digest = hash(intent);
    const version = async () => (await stack.sql("select code_version from kws_gifts where intent_id=$1", [intent])).rows[0].code_version as number;
    const issue = async (replacing = false, code = digest) => db.rpc("kws_issue_gift", { ...details, digest: code, replacing, version: await version() });
    const redeem = (adult: string) => db.rpc("kws_redeem_gift", { adult, mode: "test", digest, wording: startNowWording().version });
    const download = (at: Date, receipt = "Gift confirmation", owner = details.buyer) =>
      db.rpc("kws_gift_confirmation_downloaded", { ...details, buyer: owner, saved_at: at.toISOString(),
        release_at: giftDeadlines(paid, at).promised.toISOString(), receipt });
    const arrived = (at = new Date(), owner = details.buyer) => db.rpc("kws_gift_confirmation_saved", { ...details, buyer: owner, day: ukDate(at) });
    const save = async (at: Date, receipt?: string, owner?: string) => {
      const copy = await download(at, receipt, owner);
      if (!copy.error) {
        expect((await arrived(at, owner)).error).toBeNull();
        // As if they had said so the same day, however long ago that was.
        await stack.sql("update kws_gifts set refund_until=$2 where intent_id=$1 and confirmed_at=$3 and redeemed_at is null", [intent, giftDeadlines(paid, at).promised, at]);
      }
      return copy;
    };
    return { buyerSession, details, digest, version, issue, redeem, terms, paid, download, arrived, save };
  }

  // PR 87 scenarios with the buyer's confirmation saved on payment day.
  async function paidGift(daysAgo = 0) {
    const gift = await giftPayment(daysAgo);
    const { paid, details, issue } = gift;
    expect((await gift.save(paid)).error).toBeNull();
    const { promised } = cancelDeadlines({ paidAt: paid, cancelInfoAt: paid });
    const gifts = await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" });
    expect(gifts.error).toBeNull();
    expect(new Date(gifts.data[0].refund_until)).toEqual(promised);
    const locked = Date.now() < promised.getTime();
    expect(gifts.data[0].refundable).toBe(locked);
    if (!locked) expect((await issue()).error).toBeNull();
    return gift;
  }

  it("holds a missing confirmation, then honours the first late save even across payment and download retries", async () => {
    const { buyerSession, details, digest, issue, redeem, terms, paid, save } = await giftPayment(30);
    const other = (await adultFor(await signIn(newEmail())))!;
    const list = () => db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" });
    expect((await list()).data[0]).toMatchObject({ refundable: true, refund_until: null });
    expect((await issue()).error).toBeTruthy();
    const late = new Date(Date.now() - 86_400_000);
    expect((await save(late, "Wrong owner", other.id)).error).toBeTruthy();
    // Even a service call cannot present the original payment deadline as a late correction.
    expect((await db.rpc("kws_gift_confirmation_downloaded", { ...details, saved_at: late.toISOString(),
      release_at: giftDeadlines(paid, paid).promised.toISOString(), receipt: "Stale date" })).error).toBeTruthy();
    expect((await save(late)).data.copy).toBe("Gift confirmation");
    expect((await save(new Date(), "Replacement")).data.copy).toBe("Gift confirmation");
    await applyEvent(madeUpEvent("paid", terms));
    expect(new Date((await list()).data[0].refund_until)).toEqual(giftDeadlines(paid, late).promised);
    expect((await issue()).error).toBeTruthy();
    await stack.sql("update kws_gifts set code_hash=$2 where intent_id=$1", [details.intent, digest]);
    expect((await issue(true)).error).toBeTruthy();
    expect((await redeem(other.id)).error).toBeTruthy();
    expect(hasLibraryAccess(await adultFor(buyerSession))).toBe(false);
    expect((await db.rpc("kws_refund_gift", details)).error).toBeNull();
    expect((await save(new Date())).data.cancelled_at).toBeTruthy();
    await applyEvent({ ...madeUpEvent("refunded", terms), occurredAt: new Date().toISOString() });
    expect((await redeem(other.id)).error).toBeTruthy();
    expect((await list()).data[0]).toMatchObject({ issued: false, refunded: true, refundable: false });
  });

  it("emails the buyer their contract once, without changing the lock, the refund or the release", async () => {
    testBilling();
    const [email, saved, asked, erased, test] = [await giftPayment(), await giftPayment(), await giftPayment(), await giftPayment(), await giftPayment()];
    expect((await saved.save(saved.paid)).error).toBeNull();
    expect((await db.rpc("kws_refund_gift", asked.details)).error).toBeNull();
    await stack.sql("update billing_intents set user_id=null,auth_subject=null,provider_context=null,erased_at=now() where id=$1", [erased.details.intent]);
    await applyEvent({ ...madeUpEvent("refunded", test.terms), occurredAt: new Date().toISOString() });
    const state = async () => (await stack.sql("select * from kws_gifts where intent_id=$1", [email.details.intent])).rows[0];
    const before = await state();
    const posted: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", send: async m => { posted.push(m); return { id: `em_${posted.length}_${email.details.intent.slice(0, 8)}` }; } };
    const go = () => runNotices(db, sender, { origin: "https://keepwise.test", now: new Date(), dryRun: false, only: "confirmations" });
    await go();
    const about = (intent: string) => posted.filter(m => m.text.includes(intent));
    expect(about(email.details.intent)).toHaveLength(1);
    expect(about(email.details.intent)[0].to).toBe((await stack.sql("select email from users where id=$1", [email.details.buyer])).rows[0].email);
    for (const gift of [saved, asked, erased, test]) expect(about(gift.details.intent)).toHaveLength(0);
    // Accepted, not yet delivered: a day to arrive. Then again, until it is delivered.
    await go();
    expect(about(email.details.intent)).toHaveLength(1);
    const due = async (days: number) => (await db.rpc("kwn_due_gift_confirmations", { mode: "test", at: new Date(Date.now() + days * 86_400_000).toISOString() }))
      .data.filter((row: { key: string }) => row.key === email.details.intent).length;
    expect(await due(2)).toBe(1);
    const send = (await stack.sql("select provider_id from notice_sends where kind='gift_confirmation' and key=$1", [email.details.intent])).rows[0];
    expect((await db.rpc("kwn_delivery_event", { provider: send.provider_id, event: "delivered", at: new Date().toISOString() })).error).toBeNull();
    expect(await due(2)).toBe(0);
    expect(await state()).toEqual(before);
    expect((await email.issue()).error).toBeTruthy();
    const may = await stack.sql("select has_function_privilege('anon','kwn_due_gift_confirmations(timestamptz,text)','execute') a, has_function_privilege('authenticated','kwn_due_gift_confirmations(timestamptz,text)','execute') b");
    expect(may.rows[0]).toEqual({ a: false, b: false });
  });

  it("starts nothing from a download alone, then takes the dates in the file the buyer says they have", async () => {
    const { details, download, arrived, issue, paid } = await giftPayment(30);
    const row = async () => (await stack.sql("select confirmed_at, confirmation, refund_until::text from kws_gifts where intent_id=$1", [details.intent])).rows[0];
    const due = async () => (await db.rpc("kwn_due_gift_confirmations", { at: new Date().toISOString(), mode: "test" })).data
      .filter((r: { key: string }) => r.key === details.intent).length;
    const open = { confirmed_at: null, confirmation: null, refund_until: "infinity" };
    expect((await arrived()).data).toBe(false);
    // Three weeks ago, and it broke off. Nothing counts, however long ago it was, and the email is still owed.
    expect((await download(new Date(Date.now() - 21 * 86_400_000), "First file")).data.copy).toBe("First file");
    expect(await row()).toEqual(open);
    expect(await due()).toBe(1);
    expect((await issue()).error).toBeTruthy();
    // Fetched again: the dates start afresh, but the same day gives the same file.
    const again = new Date(Date.now() - 2 * 86_400_000);
    expect((await download(again, "Second file")).data.copy).toBe("Second file");
    expect((await download(again, "Third file")).data.copy).toBe("Second file");
    const other = (await adultFor(await signIn(newEmail())))!;
    expect((await arrived(again, other.id)).error).toBeTruthy();
    expect(await row()).toEqual(open);
    expect((await arrived()).data).toBe(false); // No file today.
    expect((await arrived(again)).data).toBe(true);
    expect((await arrived(again)).data).toBe(true);
    const saved = await row();
    expect(saved).toMatchObject({ confirmed_at: again, confirmation: "Second file" });
    // Said two days later, so the file counts as the next day's: it may have finished arriving after midnight (roll-113 Q01 J01-2).
    expect(new Date(saved.refund_until).getTime()).toBeGreaterThanOrEqual(Math.max(giftDeadlines(paid, again).promised.getTime(), startOfUkDay(addDays(ukDate(again), 16)).getTime()));
    expect(await due()).toBe(0);
    const may = await stack.sql("select has_function_privilege('anon','kws_gift_confirmation_saved(uuid,uuid,text,date,timestamptz,text)','execute') a, has_function_privilege('authenticated','kws_gift_confirmation_downloaded(uuid,uuid,text,timestamptz,timestamptz,text)','execute') b");
    expect(may.rows[0]).toEqual({ a: false, b: false });
  });

  it("keeps a file that broke off out of a cancelled gift, and never confirms it", async () => {
    const { details, download, arrived } = await giftPayment();
    expect((await download(new Date())).error).toBeNull();
    expect((await db.rpc("kws_refund_gift", details)).error).toBeNull();
    expect((await arrived()).data).toBe(false);
    expect((await download(new Date())).data).toMatchObject({ copy: null, refunded: false, cancelled_at: expect.any(String) });
  });

  it("confirms only gifts paid for in this site's own mode, with the day they were ordered", async () => {
    const [real, test] = [await giftPayment(), await giftPayment()];
    await stack.sql("update billing_intents set session_id = replace(session_id, 'cs_test_', 'cs_live_') where id=$1", [real.details.intent]);
    // Back afterwards: a real payment in this database stops every test gift counting.
    onTestFinished(async () => { await stack.sql("update billing_intents set session_id = replace(session_id, 'cs_live_', 'cs_test_') where id=$1", [real.details.intent]); });
    await stack.sql("update kws_start_requests set requested_at = $2::timestamptz - interval '20 minutes' where intent_id=$1", [test.details.intent, test.paid]);
    const due = async (mode: string | null) => (await db.rpc("kwn_due_gift_confirmations", { at: new Date().toISOString(), mode })).data as { key: string; ordered_at: string }[];
    const [live, tests] = [await due("live"), await due("test")];
    expect(live.map(r => r.key)).toEqual([real.details.intent]);
    expect(tests.map(r => r.key)).toContain(test.details.intent);
    expect(tests.map(r => r.key)).not.toContain(real.details.intent);
    expect(new Date(tests.find(r => r.key === test.details.intent)!.ordered_at)).toEqual(new Date(test.paid.getTime() - 20 * 60_000));
    expect(await due(null)).toEqual([]);
    // With billing switched off nobody can say it is a test site, so only real purchases are confirmed.
    const posted: EmailMessage[] = [];
    await runNotices(db, { name: "outbox", send: async m => { posted.push(m); return { id: `em_mode_${real.details.intent.slice(0, 8)}` }; } },
      { origin: "https://keepwise.test", now: new Date(), dryRun: false, only: "confirmations" });
    expect(posted.filter(m => m.text.includes(real.details.intent))).toHaveLength(1);
    expect(posted.filter(m => m.text.includes(test.details.intent))).toHaveLength(0);
  });

  it("never emails a cancelled test gift as a real refund, or lists it among real money owed", async () => {
    const [real, test] = [await giftPayment(), await giftPayment()];
    await stack.sql("update billing_intents set session_id = replace(session_id, 'cs_test_', 'cs_live_') where id=$1", [real.details.intent]);
    // Back afterwards: a real payment in this database stops every test gift counting.
    onTestFinished(async () => { await stack.sql("update billing_intents set session_id = replace(session_id, 'cs_live_', 'cs_test_') where id=$1", [real.details.intent]); });
    expect((await db.rpc("kws_refund_gift", { ...real.details, mode: "live" })).error).toBeNull();
    expect((await db.rpc("kws_refund_gift", test.details)).error).toBeNull();
    const mine = (ids: string[]) => ids.filter(id => [real, test].some(g => id.endsWith(g.details.intent)));
    const at = new Date().toISOString();
    const work = async (mode: string | null) => mine((await db.rpc("kws_gift_refund_work", { at, mode })).data.map((r: { intent: string }) => r.intent));
    const acks = async (more: object) => mine((await db.rpc("kwn_due_acks", { at, only_key: null, ...more })).data.map((r: { key: string }) => r.key));
    expect(await work("live")).toEqual([real.details.intent]);
    expect(await work("test")).toEqual([test.details.intent]);
    expect(await work(null)).toEqual([]);
    expect(await acks({ mode: "live" })).toEqual([`gift:${real.details.intent}`]);
    expect(await acks({ mode: "test" })).toEqual([`gift:${test.details.intent}`]);
    expect(await acks({})).toEqual([`gift:${real.details.intent}`]);
    // Through the job itself, asked for that one record. No billing settings here, so only real ones go.
    const posted: EmailMessage[] = [];
    for (const g of [test, real]) await runNotices(db, { name: "outbox", send: async m => { posted.push(m); return { id: `em_ackmode_${g.details.intent.slice(0, 8)}` }; } },
      { origin: "https://keepwise.test", now: new Date(), dryRun: false, only: { acknowledgement: `gift:${g.details.intent}` } });
    expect(posted.map(m => m.text.includes(real.details.intent))).toEqual([true]);
  });

  it("cancels and refunds a gift nobody can use once its buyer's account goes, but keeps a downloaded code working", async () => {
    const [unissued, given, broken] = [await giftPayment(30), await paidGift(30), await paidGift(30)];
    const other = (await adultFor(await signIn(newEmail())))!;
    expect((await unissued.download(new Date())).error).toBeNull();
    expect(await unusedGift(db, unissued.details.buyer, "test")).toBe("refunded");
    // The buyer says that this code arrived. Nobody says so for the other, whose download broke off (roll-106 Q04 J01-2).
    const kept = (gift: typeof given, version: number, buyer = gift.details.buyer) => db.rpc("kws_gift_code_saved", { ...gift.details, buyer, version });
    const { code_version } = (await db.rpc("kws_gifts_for", { buyer: given.details.buyer, mode: "test" })).data[0];
    expect((await kept(given, code_version + 1)).data).toBe(false); expect((await kept(given, code_version, other.id)).data).toBe(false);
    expect(await unusedGift(db, given.details.buyer, "test")).toBe("refunded");
    expect((await kept(given, code_version)).data).toBe(true);
    expect(await unusedGift(db, given.details.buyer, "test")).toBe("kept");
    for (const gift of [unissued, given, broken]) await stack.sql(
      "update billing_intents set user_id=null,auth_subject=null,provider_context=null,erased_at=now() where id=$1", [gift.details.intent]);
    const queued = (await db.rpc("kws_gift_refund_work", { at: new Date().toISOString(), mode: "test" })).data as { intent: string; refund_due: boolean; ack_state: string }[];
    expect(queued.find(r => r.intent === unissued.details.intent)).toMatchObject({ refund_due: true, ack_state: "none" });
    expect(queued.find(r => r.intent === broken.details.intent)).toMatchObject({ refund_due: true });
    expect((await broken.redeem(other.id)).error).toBeTruthy();
    expect(queued.some(r => r.intent === given.details.intent)).toBe(false);
    expect((await stack.sql("select 1 from kws_gift_copies where intent_id=$1", [unissued.details.intent])).rowCount).toBe(0);
    expect((await given.redeem(other.id)).error).toBeNull();
    // Stripe's message closes it, with no account left.
    await applyEvent({ ...madeUpEvent("refunded", unissued.terms), occurredAt: new Date().toISOString() });
    expect((await stack.sql("select refunded from billing_intents where id=$1", [unissued.details.intent])).rows[0].refunded).toBe(true);
  });

  it("keeps each day's file, so a later download that breaks off can't change an earlier one", async () => {
    const { details, download, arrived, paid } = await giftPayment(30);
    const [monday, tuesday] = [3, 2].map(days => new Date(Date.now() - days * 86_400_000));
    expect((await download(monday, "Monday file")).error).toBeNull();
    expect((await download(tuesday, "Tuesday file")).error).toBeNull();
    const [row] = (await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" })).data;
    expect(row.copy_days).toEqual([ukDate(monday), ukDate(tuesday)]);
    expect((await arrived(monday)).data).toBe(true);
    const saved = (await stack.sql("select confirmation, refund_until from kws_gifts where intent_id=$1", [details.intent])).rows[0];
    expect(saved).toEqual({ confirmation: "Monday file", refund_until: new Date(Math.max(giftDeadlines(paid, monday).promised.getTime(), startOfUkDay(addDays(ukDate(monday), 16)).getTime())) });
    expect((await stack.sql("select 1 from kws_gift_copies where intent_id=$1", [details.intent])).rowCount).toBe(0);
  });

  it("never changes a file already downloaded, and dates one from the last hour of a day as the next day's (roll-106 Q04 J01-1)", async () => {
    const { details, arrived } = await giftPayment(30);
    const midnight = startOfUkDay(ukDate(new Date(Date.now() - 2 * 86_400_000))).getTime();
    const at = (hours: number) => new Date(midnight + hours * 3_600_000);
    const save = (saved: Date, release: Date, receipt: string) => db.rpc("kws_gift_confirmation_downloaded",
      { ...details, saved_at: saved.toISOString(), release_at: release.toISOString(), receipt });
    const [first, next] = [at(12), at(36)].map(day => giftDeadlines(day, day).promised);
    // Any later date does for the second day: a weekend can give both days the same one.
    const later = new Date(next.getTime() + 86_400_000);
    expect((await save(at(12), first, "Noon file")).data.copy).toBe("Noon file");
    expect((await save(at(22.5), later, "Later dates")).data.copy).toBe("Noon file");
    expect((await save(at(23.5), later, "Late file")).data.copy).toBe("Late file");
    const [row] = (await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" })).data;
    expect(row.copy_days).toEqual([ukDate(at(12)), ukDate(at(36))]);
    expect((await arrived(at(12))).data).toBe(true);
    const saved = (await stack.sql("select confirmation, refund_until from kws_gifts where intent_id=$1", [details.intent])).rows[0];
    expect(saved).toEqual({ confirmation: "Noon file", refund_until: new Date(Math.max(first.getTime(), startOfUkDay(addDays(ukDate(at(12)), 16)).getTime())) });
  });

  it("moves a gift's dates later, never earlier, when the buyer says on a later day that the file arrived (roll-113 Q01 J01-2)", async () => {
    const row = async (id: string) => (await stack.sql("select confirmation, refund_until from kws_gifts where intent_id=$1", [id])).rows[0];
    const { details, download, paid } = await giftPayment(30);
    const yesterday = new Date(startOfUkDay(ukDate(new Date())).getTime() - 12 * 3_600_000);
    expect((await download(yesterday, "The file")).error).toBeNull();
    // Through the app: the next day's dates, whatever weekend or bank holiday they fall on.
    expect(await giftConfirmationSaved(db, details.buyer, details.intent, "test", ukDate(yesterday))).toBe(true);
    const next = giftDeadlines(paid, new Date(yesterday.getTime() + 86_400_000)).promised;
    expect(await row(details.intent)).toEqual({ confirmation: "The file", refund_until: next });
    expect(next.getTime()).toBeGreaterThanOrEqual(giftDeadlines(paid, yesterday).promised.getTime());
    // An earlier date asked for moves nothing back, and the kept copy says so only when the dates moved.
    const say = (gift: Awaited<ReturnType<typeof giftPayment>>, day: Date, late_release: string) => db.rpc("kws_gift_confirmation_saved",
      { ...gift.details, day: ukDate(day), late_release, late_note: "Your dates moved." });
    const [moved, same] = [await giftPayment(30), await giftPayment(30)];
    for (const gift of [moved, same]) expect((await gift.download(gift === moved ? yesterday : new Date(), "The file")).error).toBeNull();
    expect((await say(moved, yesterday, new Date(Date.now() + 40 * 86_400_000).toISOString())).data).toBe(true);
    expect((await row(moved.details.intent)).confirmation).toBe("The file\n\nYour dates moved.");
    const today = giftDeadlines(same.paid, new Date()).promised;
    expect((await say(same, new Date(), new Date(Date.now() + 40 * 86_400_000).toISOString())).data).toBe(true);
    expect(await row(same.details.intent)).toEqual({ confirmation: "The file", refund_until: today });
  });

  it("never unlocks a gift sooner than 14 days after its file, however old the purchase", async () => {
    const { details } = await giftPayment(500);
    const now = new Date();
    const save = (release: Date) => db.rpc("kws_gift_confirmation_downloaded",
      { ...details, saved_at: now.toISOString(), release_at: release.toISOString(), receipt: "Old gift file" });
    expect((await save(now)).error).toBeTruthy();
    expect((await save(giftDeadlines(new Date(now.getTime() - 500 * 86_400_000), now).promised)).error).toBeNull();
  });

  it("counts a refund request from when it reached us, however long it took to process", async () => {
    const { details, issue } = await paidGift();
    await stack.sql("update kws_gifts set refund_until=now() - interval '5 seconds' where intent_id=$1", [details.intent]);
    const ask = (secondsAgo: number) => db.rpc("kws_refund_gift", { ...details, asked_at: new Date(Date.now() - secondsAgo * 1000).toISOString() });
    expect((await ask(0)).error).toBeTruthy();
    expect((await ask(-120)).error).toBeTruthy();
    expect((await ask(1200)).error).toBeTruthy(); // Before the payment.
    await stack.sql("update billing_intents set paid_at = paid_at - interval '30 minutes' where id=$1", [details.intent]);
    expect((await ask(1200)).error).toBeNull(); // Twenty minutes in the queue (roll-80 Q05 J01-4).
    expect((await issue()).error).toBeTruthy();
  });

  it("cancels an unlocked gift from an email or letter sent in time, and leaves a used one to support", async () => {
    const [unlocked, used] = [await paidGift(30), await paidGift(30)];
    const notice = async (intent: string, sent = new Date(Date.now() - 20 * 86_400_000), channel = "email") =>
      (await stack.sql("select kws_cancel_gift_by_notice($1,$2,$3,'case-7') said", [intent, sent, channel])).rows[0].said;
    await expect(notice(unlocked.details.intent, new Date(Date.now() + 3_600_000))).rejects.toThrow(/gift_notice_date/);
    await expect(notice(unlocked.details.intent, undefined, "account")).rejects.toThrow(/gift_notice/);
    expect(await notice(unlocked.details.intent)).toBe("refund queued");
    expect(await notice(unlocked.details.intent)).toBe("already cancelled");
    expect((await unlocked.redeem(used.details.buyer)).error).toBeTruthy();
    const work = (await db.rpc("kws_gift_refund_work", { at: new Date().toISOString(), mode: "test" })).data as { intent: string }[];
    expect(work.find(r => r.intent === unlocked.details.intent)).toMatchObject({ refund_due: true, ack_state: "queued" });
    expect((await used.redeem(used.details.buyer)).error).toBeNull();
    expect(await notice(used.details.intent)).toMatch(/^already used/);
    const may = await stack.sql("select has_function_privilege('authenticated','kws_cancel_gift_by_notice(uuid,timestamptz,text,text)','execute') a");
    expect(may.rows[0]).toEqual({ a: false });
  });

  it("leaves the buyer a record when Stripe reports the refund before the payment", async () => {
    const { details, terms } = await giftPayment();
    await stack.sql("delete from billing_events where intent_id=$1", [details.intent]);
    await stack.sql("delete from kws_gifts where intent_id=$1", [details.intent]);
    await stack.sql("update billing_intents set paid_at=null, payment_id=null where id=$1", [details.intent]);
    await applyEvent({ ...madeUpEvent("refunded", terms), occurredAt: new Date().toISOString() });
    await applyEvent(madeUpEvent("paid", terms));
    expect((await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" })).data)
      .toEqual([expect.objectContaining({ intent: details.intent, refunded: true, issued: false, refundable: false })]);
  });

  it("gives no access from a test gift once the database has taken a real payment", async () => {
    const [test, real] = [await paidGift(30), await giftPayment()];
    const session = await signIn(newEmail());
    expect((await test.redeem((await adultFor(session))!.id)).error).toBeNull();
    expect(hasLibraryAccess(await adultFor(session))).toBe(true);
    const flip = (from: string, to: string) => stack.sql("update billing_intents set session_id = replace(session_id, $2, $3) where id=$1", [real.details.intent, from, to]);
    await flip("cs_test_", "cs_live_");
    try { expect(hasLibraryAccess(await adultFor(session))).toBe(false); } finally { await flip("cs_live_", "cs_test_"); }
    expect(hasLibraryAccess(await adultFor(session))).toBe(true);
  });

  it("records a purchase copy for a gift redeemed before confirmations existed, without changing its dates", async () => {
    const { details, issue, redeem, save } = await giftPayment(60);
    expect((await save(new Date(Date.now() - 30 * 86_400_000))).error).toBeNull();
    expect((await issue()).error).toBeNull();
    expect((await redeem(details.buyer)).error).toBeNull();
    await stack.sql("update kws_gifts set confirmed_at=null, confirmation=null where intent_id=$1", [details.intent]);
    const before = (await stack.sql("select refund_until, redeemed_at from kws_gifts where intent_id=$1", [details.intent])).rows[0];
    const saved = await save(new Date(), "Legacy gift confirmation");
    expect(saved.error).toBeNull();
    expect(saved.data.copy).toBe("Legacy gift confirmation");
    expect((await stack.sql("select refund_until, redeemed_at from kws_gifts where intent_id=$1", [details.intent])).rows[0]).toEqual(before);
    expect((await save(new Date(), "Replacement")).data.copy).toBe("Legacy gift confirmation");
  });

  it("accepts cancellation without a confirmation and cannot reopen the gift by saving one", async () => {
    const { details, issue, save } = await giftPayment(30);
    expect((await db.rpc("kws_refund_gift", details)).error).toBeNull();
    expect((await save(new Date())).data.cancelled_at).toBeTruthy();
    expect((await issue()).error).toBeTruthy();
  });

  it("releases after a late confirmation's extended period without a new payment", async () => {
    const { details, issue, redeem, save } = await giftPayment(60);
    expect((await save(new Date(Date.now() - 30 * 86_400_000))).error).toBeNull();
    expect((await issue()).error).toBeNull();
    expect((await redeem(details.buyer)).error).toBeNull();
    expect((await stack.sql("select id from billing_subscriptions where intent_id=$1", [details.intent])).rows).toEqual([]);
  });

  it("locks first issue, replacement and even a known code until the refund deadline", async () => {
    const { details, digest, issue, redeem } = await paidGift();
    expect((await issue()).error).toBeTruthy();
    // Simulate an existing code. Redemption must enforce the same lock independently.
    await stack.sql("update kws_gifts set code_hash=$2 where intent_id=$1", [details.intent, digest]);
    expect((await issue(true)).error).toBeTruthy();
    expect((await redeem(details.buyer)).error).toBeTruthy();
    await stack.sql("update kws_gifts set refund_until=now(), code_hash=null where intent_id=$1", [details.intent]);
    expect((await db.rpc("kws_refund_gift", details)).error).toBeTruthy();
    expect((await issue()).error).toBeNull();
    expect((await redeem(details.buyer)).error).toBeNull();
  });

  it("grants only the recipient 365 days from redemption, once, without any subscription", async () => {
    const { buyerSession, details, redeem, terms } = await paidGift(30);
    expect(hasLibraryAccess(await adultFor(buyerSession))).toBe(false);
    expect(await billingRows(details.buyer)).toMatchObject({ purchases: null, subscriptions: null });
    const recipient = await signIn(newEmail());
    const adult = (await adultFor(recipient))!;
    const before = Date.now();
    expect((await redeem(adult.id)).error).toBeNull();
    const member = (await adultFor(recipient))!;
    expect(hasLibraryAccess(member)).toBe(true);
    expect(member.viaGift).toBe(true);
    expect(Date.parse(member.accessStartsAt!)).toBeGreaterThanOrEqual(before);
    expect(Date.parse(member.accessEndsAt!) - Date.parse(member.accessStartsAt!)).toBe(365 * 86_400_000);
    expect((await redeem(adult.id)).error).toBeTruthy();
    await applyEvent(madeUpEvent("paid", terms));
    expect((await redeem(details.buyer)).error).toBeTruthy();
    expect((await db.rpc("kws_refund_gift", details)).error).toBeTruthy();
    expect((await stack.sql("select * from billing_subscriptions where intent_id=$1", [details.intent])).rows).toEqual([]);
    await stack.sql("update kws_gifts set redeemed_at=now()-interval '360 days' where intent_id=$1", [details.intent]);
    const nearExpiry = (await adultFor(recipient))!;
    expect(nearExpiry).toMatchObject({ viaGift: true, hasPaidPurchase: false, isCurrent: true });
    expect(await startPurchase(nearExpiry)).toMatchObject({ tier: "system" });
    await stack.sql("update kws_gifts set redeemed_at=now()-interval '366 days' where intent_id=$1", [details.intent]);
    expect(hasLibraryAccess(await adultFor(recipient))).toBe(false);
  });

  it("reserves an unused gift for its buyer's refund before the provider call and never reopens it", async () => {
    testBilling();
    const { details, redeem, terms, issue } = await paidGift();
    const other = (await adultFor(await signIn(newEmail())))!;
    expect((await db.rpc("kws_refund_gift", { ...details, buyer: other.id })).error).toBeTruthy();
    const refund = await db.rpc("kws_refund_gift", details);
    expect(refund.error).toBeNull();
    expect(refund.data).toEqual({ payment: madeUpEvent("paid", terms).paymentId, amount: terms.amount_pence });
    expect((await redeem(other.id)).error).toBeTruthy();
    await stack.sql("update kws_gifts set refund_until=now() where intent_id=$1", [details.intent]);
    expect((await issue()).error).toBeTruthy();
    expect((await db.rpc("kws_refund_gift", details)).data).toEqual(refund.data);
    // Both the money and the buyer's record are now owed, once each, and neither touches a membership.
    const work = async () => (await db.rpc("kws_gift_refund_work", { at: new Date().toISOString(), mode: "test" })).data.filter((row: { intent: string }) => row.intent === details.intent);
    expect(await work()).toEqual([expect.objectContaining({ ...refund.data, refund_due: true, ack_state: "queued" })]);
    const posted: EmailMessage[] = [];
    const sender: EmailSender = { name: "outbox", send: async m => { posted.push(m); return { id: `em_gift_${details.intent.slice(0, 8)}`, delivered: true }; } };
    const go = () => runNotices(db, sender, { origin: "https://keepwise.test", now: new Date(), dryRun: false, only: { acknowledgement: `gift:${details.intent}` } });
    await go(); await go();
    expect(posted).toHaveLength(1);
    expect(posted[0].text).toContain(details.intent);
    expect(await work()).toEqual([expect.objectContaining({ refund_due: true, ack_state: "delivered" })]);
    expect((await db.rpc("kwn_cancellation_work", { at: new Date().toISOString() })).data.some((row: { key: string }) => row.key.startsWith("gift:"))).toBe(false);
    await applyEvent(madeUpEvent("refunded", terms));
    expect(await work()).toEqual([]);
    await applyEvent(madeUpEvent("paid", terms));
    expect((await issue()).error).toBeTruthy();
    expect((await issue(true)).error).toBeTruthy();
    expect((await redeem(other.id)).error).toBeTruthy();
    expect((await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" })).data)
      .toEqual([expect.objectContaining({ refunded: true, issued: false, pending: false, refundable: false })]);
  });

  it("cancels a locked gift on a direct provider refund even without a prior request", async () => {
    const { details, issue, terms } = await paidGift();
    await applyEvent(madeUpEvent("refunded", terms));
    await stack.sql("update kws_gifts set refund_until=now() where intent_id=$1", [details.intent]);
    await applyEvent(madeUpEvent("paid", terms));
    expect((await issue()).error).toBeTruthy();
    expect((await db.rpc("kws_gifts_for", { buyer: details.buyer, mode: "test" })).data)
      .toEqual([expect.objectContaining({ refunded: true, issued: false, refundable: false })]);
  });

  it("refuses refunds after redemption and preserves the full year on a later provider refund", async () => {
    const used = await paidGift(30);
    const session = await signIn(newEmail());
    const other = (await adultFor(session))!;
    expect((await used.redeem(other.id)).error).toBeNull();
    // Even if a deadline is extended after redemption, the spent code stays spent.
    await stack.sql("update kws_gifts set refund_until=now()+interval '1 day' where intent_id=$1", [used.details.intent]);
    expect((await db.rpc("kws_refund_gift", used.details)).error).toBeTruthy();
    await stack.sql("update kws_gifts set refund_until=now() where intent_id=$1", [used.details.intent]);
    const ends = (await adultFor(session))!.accessEndsAt;
    await applyEvent({ ...madeUpEvent("refunded", used.terms), occurredAt: new Date().toISOString() });
    expect((await stack.sql("select refunded from billing_intents where id=$1", [used.details.intent])).rows[0].refunded).toBe(true);
    const member = await adultFor(session);
    expect(hasLibraryAccess(member)).toBe(true);
    expect(member!.accessEndsAt).toBe(ends);
    expect((await used.redeem(used.details.buyer)).error).toBeTruthy();
    const late = await paidGift(25);
    expect((await db.rpc("kws_refund_gift", late.details)).error).toBeTruthy();
    expect((await late.redeem(late.details.buyer)).error).toBeNull();
  });

  it("keeps the buyer's account until Stripe confirms their gift refund, under the lock deletion takes", async () => {
    const { details, terms } = await paidGift();
    const [{ auth_subject: subject }] = (await stack.sql("select auth_subject from users where id=$1", [details.buyer])).rows;
    const erase = "select kwe_erase_account($1,$2)"; const receipt = hash(`erase-${details.intent}`);
    const state = async () => (await db.rpc("kwe_deletion_state", { adult: details.buyer })).data;
    expect(await state()).toEqual({ due: null, pending: false, gift_only: false, ending: false });
    const [refund, deletion] = [await stack.connect(), await stack.connect()];
    try {
      await refund.query("begin");
      await refund.query("select kws_refund_gift($1,$2,'test')", [details.buyer, details.intent]);
      const racing = deletion.query(erase, [subject, receipt]).then(() => "deleted", (error: Error) => error.message);
      await vi.waitFor(async () => expect((await stack.sql(
        "select 1 from pg_stat_activity where wait_event_type='Lock' and query like '%kwe_erase_account%' and pid <> pg_backend_pid()")).rowCount).toBe(1));
      await refund.query("commit");
      expect(await racing).toMatch(/cancellation_pending/);
    } finally { await refund.end(); await deletion.end(); }
    expect(await state()).toEqual({ due: null, pending: true, gift_only: true, ending: false });
    await applyEvent({ ...madeUpEvent("refunded", terms), occurredAt: new Date().toISOString() });
    expect(await state()).toMatchObject({ pending: false });
    await stack.sql(erase, [subject, receipt]);
    expect((await stack.sql("select 1 from users where id=$1", [details.buyer])).rowCount).toBe(0);
    // Asked for once the account has gone: refused, and nothing is recorded against it.
    expect((await db.rpc("kws_refund_gift", details)).error).toBeTruthy();
  });

  it("lets the buyer's account go once support has returned a gift refund the card would not take", async () => {
    const { details, terms } = await paidGift();
    const payment = madeUpEvent("paid", terms).paymentId!;
    const [{ auth_subject: subject }] = (await stack.sql("select auth_subject from users where id=$1", [details.buyer])).rows;
    const erase = () => stack.sql("select kwe_erase_account($1,$2)", [subject, hash(`erase-${details.intent}`)]);
    const close = async (case_ref: string | null, id = payment, refunds = ["re_gift"]) => (await db.rpc("kws_close_refund", { payment: id, case_ref, seen: 9900, refunds })).error?.message;
    const holds = async () => (await db.from("kws_refund_holds").select("payment_id,refund_id,case_ref").eq("payment_id", payment)).data;
    const work = async () => (await db.rpc("kws_gift_refund_work", { at: new Date().toISOString(), mode: "test" })).data.filter((row: { intent: string }) => row.intent === details.intent);
    expect(await close("case-1")).toMatch(/refund_not_open/); // Nobody has asked for this one.
    expect((await db.rpc("kws_refund_gift", details)).error).toBeNull();
    const hold = (gave_up: boolean) => db.rpc("kws_hold_refund", { payment, refund: "re_gift", amount: 9900, gave_up });
    // A small goodwill refund that failed and was closed earlier leaves the gift's own refund owed.
    await stack.sql("insert into kws_refund_holds(payment_id, refund_id, amount_pence, closed_at, case_ref) values ($1,'re_small',1000,now(),'case-0')", [payment]);
    expect(await work()).toEqual([expect.objectContaining({ refund_due: true })]);
    await expect(erase()).rejects.toThrow(/cancellation_pending/);
    expect((await db.rpc("kws_refund_gift", details)).error).toBeNull();
    await stack.sql("delete from kws_refund_holds where payment_id=$1", [payment]);
    await hold(false); // The job is still trying.
    expect(await holds()).toEqual([]);
    await hold(true); await hold(true);
    expect(await holds()).toEqual([{ payment_id: payment, refund_id: "re_gift", case_ref: null }]);
    expect((await db.rpc("kws_refund_gift", details)).error).toBeTruthy(); // Not asked for again while a person returns it.
    await expect(erase()).rejects.toThrow(/cancellation_pending/);
    expect(await close(null)).toMatch(/case_required/);
    expect(await close("someone@example.test")).toMatch(/case_ref/);
    expect(await close("case-1", "pi_unknown")).toMatch(/refund_not_open/);
    await expect(erase()).rejects.toThrow(/cancellation_pending/);
    expect(await close("case-1")).toBeUndefined();
    expect(await close("case-2")).toMatch(/refund_not_open/);
    await db.rpc("kws_release_refund", { payment });
    expect(await holds()).toEqual([{ payment_id: payment, refund_id: "re_gift", case_ref: "case-1" }]);
    expect(await work()).toEqual([expect.objectContaining({ refund_due: false })]); // Only the buyer's record is left to send.
    await erase();
    expect((await stack.sql("select 1 from users where id=$1", [details.buyer])).rowCount).toBe(0);
  });

  it("allows exactly one winner when a refund races redemption on separate connections", async () => {
    const { details, digest } = await paidGift();
    await stack.sql("update kws_gifts set code_hash=$2 where intent_id=$1", [details.intent, digest]);
    const recipient = (await adultFor(await signIn(newEmail())))!;
    const other = await stack.connect();
    try {
      const results = await Promise.allSettled([
        stack.sql("select kws_refund_gift($1,$2,'test')", [details.buyer, details.intent]),
        other.query("select kws_redeem_gift($1,'test',$2,$3)", [recipient.id, digest, startNowWording().version]),
      ]);
      expect(results.filter(r => r.status === "fulfilled")).toHaveLength(1);
      expect(results[0].status).toBe("fulfilled");
      const [row] = (await stack.sql("select redeemed_at,refund_requested_at,code_hash from kws_gifts where intent_id=$1",
        [details.intent])).rows;
      expect(row.code_hash).toBeNull();
      expect(Boolean(row.redeemed_at)).toBe(results[1].status === "fulfilled");
      expect(Boolean(row.refund_requested_at)).toBe(results[0].status === "fulfilled");
    } finally { await other.end(); }
  });

  it("replaces only unused codes, rejects stale wording, and refuses subscription binding", async () => {
    const { details, issue, redeem, version } = await paidGift(30);
    const replacement = hash("new" + details.intent);
    const seen = await version();
    expect((await issue(false, replacement)).error).toBeTruthy();
    expect((await issue(true, replacement)).error).toBeNull();
    // The same request again, or an old page: the newer code stays (Q07 J01-6).
    expect((await db.rpc("kws_issue_gift", { ...details, digest: hash("stale" + details.intent), replacing: true, version: seen })).error).toBeTruthy();
    expect((await redeem(details.buyer)).error).toBeTruthy();
    const claim = { adult: details.buyer, mode: "test", digest: replacement };
    expect((await db.rpc("kws_redeem_gift", { ...claim, wording: "2020-01-01" })).error).toBeTruthy();
    expect((await db.rpc("kws_redeem_gift", { ...claim, wording: startNowWording().version })).error).toBeNull();
    await expect(stack.sql("select kws_bind_subscription($1,'sub_gift','family-year',now(),now()+interval '1 year',now())",
      [details.intent])).rejects.toThrow(/intent_unbindable/);
  });

  it("detaches both identities on erasure and keeps spent codes spent", async () => {
    const { details, redeem } = await paidGift(30);
    const recipient = await signIn(newEmail());
    const adult = (await adultFor(recipient))!;
    const erase = async (id: string) => {
      const subject = (await stack.sql("select auth_subject from users where id=$1", [id])).rows[0].auth_subject;
      await eraseAccount(db, id, subject, id);
    };
    expect((await redeem(adult.id)).error).toBeNull();
    await erase(details.buyer);
    expect(hasLibraryAccess(await adultFor(recipient))).toBe(true);
    await erase(adult.id);
    expect((await stack.sql(`select i.user_id,i.auth_subject,g.recipient_id,g.code_hash,g.redeemed_at
      from kws_gifts g join billing_intents i on i.id=g.intent_id where i.id=$1`, [details.intent])).rows)
      .toEqual([{ user_id: null, auth_subject: null, recipient_id: null, code_hash: null, redeemed_at: expect.anything() }]);
    expect((await redeem((await adultFor(await signIn(newEmail())))!.id)).error).toBeTruthy();
  });
});

describe("F8 daily funnel counts", () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });

  it("persists just the UK day, fixed metric and count and restricts functions to service calls", async () => {
    const columns = await stack.sql(`select column_name, data_type from information_schema.columns
      where table_schema = 'public' and table_name = 'kw_funnel_daily' order by ordinal_position`);
    expect(columns.rows.map(row => row.column_name)).toEqual(["day", "metric", "total"]);
    expect(columns.rows.map(row => row.data_type)).toEqual(["date", "text", "bigint"]);
    for (const fn of ["kw_funnel_increment(text)", "kw_funnel_counts()", "kw_funnel_prune()"]) {
      const permissions = await stack.sql(`select has_function_privilege('anon',$1,'execute') as anon,
        has_function_privilege('authenticated',$1,'execute') as member,
        has_function_privilege('service_role',$1,'execute') as service`, [fn]);
      expect(permissions.rows).toEqual([{ anon: false, member: false, service: true }]);
    }
    const privateTable = await stack.sql(`select relrowsecurity,
      has_table_privilege('anon',oid,'select,insert,update,delete') as anon,
      has_table_privilege('authenticated',oid,'select,insert,update,delete') as member
      from pg_class where oid = 'public.kw_funnel_daily'::regclass`);
    expect(privateTable.rows).toEqual([{ relrowsecurity: true, anon: false, member: false }]);
    expect((await db.rpc("kw_funnel_increment", { metric: "adult@example.test" })).error).toBeTruthy();
    expect((await db.rpc("kw_funnel_increment", { metric: "visit" })).error).toBeTruthy();
    const post = (body: unknown) => postEvent(new Request(APP + "/api/events", {
      method: "POST", headers: { origin: APP, "content-type": "application/json", "x-forwarded-for": "192.0.2.1" },
      body: JSON.stringify(body),
    }));
    vi.stubEnv("NEXT_PUBLIC_FUNNEL_COUNTS", "1");
    expect((await post({ type: "card_printed" })).status).toBe(404);
    const listed = launch.isLaunchPath;
    vi.spyOn(launch, "isLaunchPath").mockImplementation(path => path === "/api/events" || listed(path));
    for (const body of [{ type: "view_code_word", props: {} }, { type: "share_account" },
      { type: "view_family_pact" }, { type: "opt_in_confirmed" }]) {
      expect((await post(body)).status).toBe(400);
    }
    for (const type of ["card_printed", "card_printed", "view_code_word", "share_plan"]) {
      expect((await post({ type })).status).toBe(202);
    }
    await countConfirmedOptIn();
    expect((await stack.sql("select type from events")).rows).toEqual([]);
    const day = (await stack.sql("select (now() at time zone 'Europe/London')::date::text as today")).rows[0].today;
    expect((await db.rpc("kw_funnel_counts")).data).toEqual([
      { day, metric: "card_printed", total: 2 }, { day, metric: "opt_in_confirmed", total: 1 },
      { day, metric: "share_plan", total: 1 }, { day, metric: "view_code_word", total: 1 },
    ]);
  });

  it("hides expired days before maintenance and deletes them even without another increment", async () => {
    await stack.sql(`insert into kw_funnel_daily (day, metric, total)
      select (now() at time zone 'Europe/London')::date - age_days, 'view_start', age_days
      from (values (89), (90), (91)) as dates(age_days)`);
    const { data } = await db.rpc("kw_funnel_counts");
    expect(data.filter((row: { metric: string }) => row.metric === "view_start"))
      .toEqual([{ day: expect.any(String), metric: "view_start", total: 89 }]);
    expect((await db.rpc("kw_funnel_prune")).error).toBeNull();
    expect((await stack.sql("select total::int from kw_funnel_daily where metric='view_start'")).rows)
      .toEqual([{ total: 89 }]);
  });
});
