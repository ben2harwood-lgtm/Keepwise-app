import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { renderToStaticMarkup } from "react-dom/server";
import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { gbpPence, offer } from "../lib/pricing";
import { GET } from "../app/api/account/export/route";
import AccountPage from "../app/account/page";
import ReceiptPage from "../app/account/receipt/page";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));

const adult = { id: "adult", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
const owner = { user_id: adult.id, auth_subject: "private-subject" };
const first = { subscription_id: "sub1", invoice_id: "in_first", payment_id: "pi_first", amount_pence: offer.systemPence,
  renewal: false, paid_at: "2027-03-01T10:00:00Z", period_end: "2028-02-29T10:00:00Z",
  refunded: false, refunded_at: null, cancel_info_at: "2027-03-01T10:01:00Z" };
const renewal = { ...first, invoice_id: "in_next", payment_id: "pi_next", amount_pence: offer.systemPence,
  renewal: true, paid_at: first.period_end, period_end: "2029-02-28T10:00:00Z", cancel_info_at: null };
const refunded = { ...renewal, invoice_id: "in_last", payment_id: "pi_last", paid_at: renewal.period_end,
  period_end: "2030-02-28T10:00:00Z", refunded: true, refunded_at: "2029-03-01T10:00:00Z" };
const intent = { ...owner, id: "checkout", tier: "system", amount_pence: first.amount_pence, currency: offer.currency,
  payment_id: first.payment_id,
  paid_at: first.paid_at, period_end: "2028-03-01T10:00:00Z", refunded: false, retired_at: null, session_id: "cs_first" };
const sub = { ...owner, id: first.subscription_id, intent_id: intent.id, provider_subscription: "sub_provider",
  plan: "family-year", status: "canceled", cancel_at_period_end: false, access_starts: first.paid_at,
  current_period_end: refunded.period_end, ended_at: refunded.refunded_at, created_at: first.paid_at };

function database(fail?: string, apple: object[] = []) {
  const rows: Record<string, Record<string, unknown>[]> = {
    users: [{ id: adult.id, auth_subject: owner.auth_subject }, { id: "covered", auth_subject: "covered-subject" }],
    billing_intents: [intent],
    billing_subscriptions: [sub],
    billing_payments: [first, renewal, refunded],
    kw_founding_grants: [],
    get kwn_payment_dates() { return this.billing_payments; },
  };
  const from = vi.fn((table: string) => ({
    select: (columns: string) => ({
      eq: (key: string, value: string) => {
        const data = rows[table].filter(row => row[key] === value)
          .map(row => Object.fromEntries(columns.split(",").map(column => [column, row[column]])));
        const error = fail === table ? { message: "private database error" } : null;
        return { data, error, single: () => ({ data: data[0], error }) };
      },
    }),
  }));
  const rpc = vi.fn(async () => fail === "kwa_export" ? { data: null, error: { message: "private database error" } } : { data: apple, error: null });
  vi.mocked(getDb).mockReturnValue({ from, rpc } as unknown as SupabaseClient);
  return { rows, from };
}

beforeEach(() => {
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user: adult, expiresAt: 2_000_000_000, signedInAt: Math.floor(Date.now() / 1000) });
});
afterEach(() => vi.resetAllMocks());

it("exports each paid invoice once, with the account amounts, first receipt period and confirmed refund", async () => {
  const { rows } = database();
  rows.billing_payments.push({ ...refunded, subscription_id: "someone-else", invoice_id: "in_other", payment_id: "pi_other" });
  const response = await GET();
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("content-disposition")).toContain("account-purchases.json");
  const data = await response.json();
  expect(data.email).toBe(adult.email);
  expect(data.scope).toMatch(/subscriptions.*payments.*refunds/i);
  expect(data.purchases).toMatchObject([{ id: intent.id, amount_pence: first.amount_pence, period_end: first.period_end }]);
  expect(data.subscriptions).toMatchObject([{ id: sub.id, intent_id: intent.id, plan: sub.plan, status: sub.status, ended_at: sub.ended_at }]);
  expect(data.payments).toEqual([refunded, renewal, first]);
  expect(data.refunds).toEqual([{ subscription_id: sub.id, invoice_id: refunded.invoice_id, payment_id: refunded.payment_id,
    amount_pence: refunded.amount_pence, refunded_at: refunded.refunded_at }]);
  expect(data.founding).toEqual([]);
  expect(JSON.stringify(data)).not.toMatch(/auth_subject|private-subject|user_id/);

  const account = renderToStaticMarkup(await AccountPage({}));
  let net = 0;
  for (const payment of data.payments) {
    net += payment.amount_pence;
    const day = new Date(payment.paid_at).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });
    expect(account).toContain(`${gbpPence(payment.amount_pence)} on ${day}, ${payment.renewal ? "renewal" : "first year"}.${payment.refunded ? " Refunded." : ""}`);
  }
  expect(net - data.refunds[0].amount_pence).toBe(first.amount_pence + renewal.amount_pence);
  const receipt = renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: intent.id }) }));
  expect(receipt).toContain(`KeepWise Family · ${gbpPence(first.amount_pence)} GBP`);
  expect(receipt).toContain("Paid until: 29 February 2028");
});

it("includes this adult's own Founding Families free year, and nobody else's", async () => {
  const { rows } = database();
  const year = { label: "first ten", redeemed_at: "2027-01-10T10:00:00Z", ends_at: "2028-01-10T10:00:00Z", revoked_at: null };
  rows.kw_founding_grants.push({ ...year, recipient_id: adult.id, code_hash: null }, { ...year, recipient_id: "covered" });
  const data = await (await GET()).json();
  expect(data.founding).toEqual([year]);
  expect(data.scope).toContain("Founding Families free year");
});

it.each([{ auth_subject: "another-subject" }, { intent_id: "another-checkout" }])("rejects a subscription with a mismatched binding %j", async mismatch => {
  const { rows, from } = database();
  rows.billing_subscriptions[0] = { ...sub, ...mismatch };
  expect((await GET()).status).toBe(503);
  expect(from).not.toHaveBeenCalledWith("billing_payments");
});

it("includes earlier subscriptions and never counts a refunded first invoice again as a one-off refund", async () => {
  const { rows } = database();
  rows.billing_intents.push({ ...intent, id: "previous", payment_id: "pi_old", refunded: true });
  rows.billing_subscriptions.push({ ...sub, id: "old", intent_id: "previous", created_at: "2026-01-01T00:00:00Z" });
  rows.billing_payments.push({ ...first, subscription_id: "old", invoice_id: "in_old", payment_id: "pi_old",
    refunded: true, refunded_at: "2027-03-02T10:00:00Z" });
  const data = await (await GET()).json();
  expect(data.subscriptions).toHaveLength(2);
  expect(data.payments).toHaveLength(4);
  expect(data.refunds).toHaveLength(2);
  expect(data.refunds).toContainEqual(expect.objectContaining({ invoice_id: "in_old", amount_pence: first.amount_pence }));
});

it.each([
  { payment_id: renewal.payment_id },
  { amount_pence: first.amount_pence + 1 },
  { refunded: true },
  { paid_at: null },
])("withholds the download when the checkout disagrees with its first invoice %j", async change => {
  const { rows } = database();
  rows.billing_intents[0] = { ...intent, ...change };
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("Export unavailable");
});

it.each([
  { payments: [] },
  { payments: [renewal, refunded] },
  { payments: [first, { ...renewal, renewal: false }] },
])("requires exactly one first invoice for a paid subscription (case %#)", async ({ payments }) => {
  const { rows } = database();
  rows.billing_payments = payments;
  expect((await GET()).status).toBe(503);
});

it("keeps an unconfirmed checkout visible without counting a charge or refund", async () => {
  const { rows } = database();
  rows.billing_intents[0] = { ...intent, paid_at: null, payment_id: null };
  rows.billing_subscriptions[0] = { ...sub, status: "incomplete", ended_at: null };
  rows.billing_payments = [];
  const data = await (await GET()).json();
  expect(data).toMatchObject({ purchases: [{ id: intent.id, paid_at: null }], payments: [], refunds: [] });
  expect(data.purchases[0]).not.toHaveProperty("payment_id");
});

it("household cover never exports the payer's purchases, subscriptions, payments or refunds", async () => {
  const { rows, from } = database();
  const user = { ...adult, id: "covered", email: "covered@example.test", viaHousehold: true };
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user, expiresAt: 2_000_000_000, signedInAt: Math.floor(Date.now() / 1000) });
  rows.billing_intents.push({ ...intent, id: "own", user_id: user.id, auth_subject: "covered-subject", session_id: null, refunded: true });
  const data = await (await GET()).json();
  expect(data).toMatchObject({ email: user.email, purchases: [{ id: "own" }], subscriptions: [], payments: [],
    refunds: [{ intent_id: "own", amount_pence: intent.amount_pence }] });
  expect(from).not.toHaveBeenCalledWith("billing_payments");
});

it.each(["users", "billing_intents", "billing_subscriptions", "billing_payments"])("returns no partial export on a %s error", async table => {
  database(table);
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.text()).toBe("Export unavailable");
});

it.each([["absent", 401], ["unavailable", 503]] as const)("handles an %s session before reading purchases", async (status, code) => {
  vi.mocked(getAdultSession).mockResolvedValue({ status, user: null });
  expect((await GET()).status).toBe(code);
  expect(getDb).not.toHaveBeenCalled();
});

it("asks a browser signed in long ago for a new sign-in before it hands the file over (roll-113 G02 J01-6)", async () => {
  vi.stubEnv("APP_URL", "https://keepwise.example");
  for (const signedInAt of [undefined, Math.floor(Date.now() / 1000) - 3601]) {
    database();
    vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", user: adult, expiresAt: 2_000_000_000, signedInAt });
    const page = renderToStaticMarkup(await AccountPage({}));
    vi.mocked(getDb).mockClear();
    const response = await GET();
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://keepwise.example/sign-in?reason=pay&next=%2Faccount");
    expect(getDb).not.toHaveBeenCalled();
    // The apps fetch the file themselves and refuse a redirect, so there the page sends the adult to sign in first.
    expect(page).not.toContain("/api/account/export");
    expect(page).toContain('href="/sign-in?reason=pay&amp;next=%2Faccount"');
  }
  vi.unstubAllEnvs();
});
