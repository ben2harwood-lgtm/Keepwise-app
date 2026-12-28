import { stubSender } from "./helpers/sender-env";
import { recurringPrice, subscriptionLine } from "./helpers/subscription-line";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFile, unlink } from "node:fs/promises";
import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdultSession } from "../lib/auth/session";
import { getDb } from "../lib/db";
import { GET as exportAccount } from "../app/api/account/export/route";
import { POST } from "../app/api/account/membership/route";
import { POST as webhook } from "../app/api/billing/webhook/route";
import { gbpPence, offer } from "../lib/pricing";
import { claimSignedOff } from "../lib/trust/claims";
import { checkoutOpenNow, checkoutSessionExpiry, startNowWording, START_NOW_DECEMBER, START_NOW_JANUARY } from "../lib/checkout";
import { hasLibraryAccess } from "../lib/access";
import { firstRenewal } from "../lib/billing/subscription";
import type { SubscriptionEvent } from "../lib/billing/subscription-events";

vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn() }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => true }));
// Emails go after the response, which needs a real request. Here nothing is sent.
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: vi.fn() }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));

const app = "https://rehearsal.example";
const library = `${app}/library`;
const checkout = `${app}/checkout/system`;
const signIn = `${app}/sign-in?next=/checkout/system`;
const intent = "12345678-1234-4234-8234-123456789abc";
const session = "cs_test_Fixture";
const payment = "pi_Fixture";
const email = "adult@example.test";
const stripePage = `https://checkout.stripe.com/g/pay/${session}#fixture`;

const invoice = "in_Fixture";
const subscription = "sub_Fixture";
const ledger = "https://fixture.supabase.co";
const secret = "whsec_" + "f".repeat(40);
const amount: number = offer.systemPence;

function accountFixture(start: string) {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(start));
  vi.stubEnv("APP_URL", app);
  vi.stubEnv("BILLING_MODE", "test");
  vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_test");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_Fixture");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  vi.stubEnv("LIBRARY_PREVIEW", "");
  stubSender();
  const end = firstRenewal(new Date(start)).toISOString();
  const sub = { id: "row", user_id: "adult", auth_subject: "subject", intent_id: intent, provider_subscription: subscription, billing_intents: { price_id: "price_test" },
    plan: "family-year", status: "active", cancel_at_period_end: false, access_starts: start, current_period_end: end,
    ended_at: null as string | null, created_at: start };
  const row = { subscription_id: sub.id, invoice_id: invoice, payment_id: payment, amount_pence: amount,
    renewal: false, paid_at: start, period_end: end, refunded: false, refunded_at: null as string | null, cancel_info_at: start };
  const payments = [row];
  const provider = { id: subscription, object: "subscription", livemode: false, latest_invoice: "in_Adjustment",
    status: "active", cancel_at_period_end: false, ended_at: null as number | null, currency: "gbp",
    cancellation_details: { comment: null as string | null },
    items: { object: "list", has_more: false, data: [{ current_period_end: Date.parse(end) / 1000, quantity: 1, price: recurringPrice("price_test", amount, "year") }] } };
  const user = { id: "adult", email, hasPaidPurchase: true, isCurrent: true, isAdmin: false };
  vi.mocked(getAdultSession).mockResolvedValue({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), expiresAt: Date.now() / 1000 + 3600, user });
  const from = (table: string) => ({ select: () => ({ eq: () => {
    if (table === "users") return { single: () => ({ data: { id: user.id, auth_subject: sub.auth_subject }, error: null }) };
    if (table === "billing_intents") return { data: [{
      id: intent, user_id: user.id, auth_subject: sub.auth_subject, tier: "system", session_id: session,
      payment_id: payment, amount_pence: amount, currency: "GBP", paid_at: start, period_end: end,
      refunded: row.refunded, retired_at: null,
    }], error: null };
    if (table === "kw_founding_grants") return { data: [], error: null };
    const data = table === "billing_subscriptions" ? [sub] : payments;
    return { data, error: null, single: () => ({ data: data[0], error: null }), maybeSingle: () => ({ data: null, error: null }) };
  } }) });
  const seen = new Map<string, string>();
  const rpc = vi.fn(async (name: string, { e, digest }: { e: SubscriptionEvent; digest: string }) => {
    if (name === "kwn_request_cancellation") return { data: [{ key: "ack", notified_at: new Date().toISOString() }], error: null };
    if (name === "kwn_complete_cancellation" || name === "kwn_resume") return { data: true, error: null };
    if (name === "kwn_claim_renewal" || name === "kwn_release_renewal") return { data: true, error: null };
    if (name === "kwa_export") return { data: [], error: null };
    if (name !== "kws_apply_event") throw Error("unexpected RPC");
    if (seen.has(e.id)) return { error: seen.get(e.id) !== digest };
    seen.set(e.id, digest);
    if (e.kind === "subscription_state") {
      sub.status = e.status; sub.cancel_at_period_end = e.cancelAtPeriodEnd; sub.ended_at = e.endedAt;
      sub.current_period_end = e.periodEnd;
    } else if (e.kind === "invoice_paid") {
      payments.push({ ...row, invoice_id: e.invoice, payment_id: e.paymentId, amount_pence: e.amountPence,
        renewal: e.renewal, paid_at: e.paidAt, period_end: e.periodEnd, cancel_info_at: e.paidAt });
    }
    return { error: null };
  });
  vi.mocked(getDb).mockReturnValue({ from, rpc } as unknown as SupabaseClient);
  const post = vi.fn(async (url: string, options: { headers: Record<string, string>; form: Record<string, string> }) => {
    if (url !== app + "/api/account/membership") throw Error("unexpected account route");
    const response = await POST(new Request(url, { method: "POST", headers: options.headers, body: new URLSearchParams(options.form) }));
    return { status: () => response.status, headers: () => Object.fromEntries(response.headers) };
  });
  return { post, provider, sub, row, payments, rpc, user };
}

const mocks = vi.hoisted(() => ({ launch: vi.fn(), question: vi.fn() }));
vi.mock("playwright-core", () => ({ chromium: { launch: mocks.launch } }));
vi.mock("node:readline/promises", () => ({
  createInterface: () => ({ question: mocks.question, close: vi.fn() }),
}));

type Fixture = {
  startRows?: Record<string, string>[];
  contractMade?: string;
  noConfirmation?: boolean;
  refund?: Record<string, unknown>;
  finalRefund?: Record<string, unknown>;
  paidAt?: string;
  adjustedRenewal?: boolean;
  wrongPeriod?: boolean;
  wrongMarker?: boolean;
  leakedIdentity?: boolean;
  noPaidReceipt?: boolean;
  noRefundedReceipt?: boolean;
  noRefundedLibrary?: boolean;
  noPaidSession?: boolean;
  noInitialLock?: boolean;
  noRefundedGate?: boolean;
  embeddedPayment?: boolean;
  changeSessionBeforeSubmit?: boolean;
  oneOff?: boolean;
  held?: boolean;
  staleLedger?: boolean;
  staleAccount?: boolean;
  staleExport?: boolean;
  noB1?: boolean;
  noEnd?: boolean;
  noErasure?: boolean;
  cohort?: "december" | "midnight" | "january";
  wrongClock?: boolean;
  liveClock?: boolean;
  missingRenewal?: boolean;
  noSummary?: boolean;
};

type PaymentLocator = {
  or: (other: PaymentLocator) => PaymentLocator;
  filter: () => PaymentLocator;
  first: () => PaymentLocator;
  isVisible: () => Promise<boolean>;
  waitFor: () => Promise<void>;
  fill: (value: string) => Promise<void>;
  selectOption: (value: string) => Promise<void>;
};
const paymentFields = {
  Email: "email", "Card number": "cardNumber", "Expiry (MM/YY)": "cardExpiry", "Security code": "cardCvc",
  "Name on card": "billingName", "Country/Territory": "billingCountry", "Postal code": "billingPostalCode",
};

const starts = { december: "2026-12-31T23:59:00Z", midnight: "2027-01-01T00:00:00Z", january: "2027-01-02T12:00:00Z" };

// The provider clock advances independently of deliveries. Re-sign each delivery at receipt time,
// preserving the original event id and creation time, as Stripe does on retry.
function clockFixture(account: ReturnType<typeof accountFixture>, options: Fixture) {
  const { provider, row } = account;
  const clock = { object: "test_helpers.test_clock", id: "clock_Fixture", livemode: !!options.liveClock,
    status: "ready", frozen_time: Date.parse(row.paid_at) / 1000 };
  Object.assign(provider, { test_clock: options.wrongClock ? "clock_Other" : clock.id });
  const advances: string[] = [];
  const due = Date.parse(row.period_end) / 1000;
  const next = Date.parse("2028-12-31T23:59:00Z") / 1000;
  const price = offer.systemPence;
  const renewal = { object: "invoice", id: "in_Next", livemode: false, currency: "gbp", billing_reason: "subscription_cycle",
    status: "draft", created: due, amount_due: price, amount_paid: price, amount_remaining: 0,
    parent: { type: "subscription_details", subscription_details: { subscription } },
    lines: { object: "list", has_more: false, data: [subscriptionLine("price_test", price, due, next)] },
    payments: { object: "list", has_more: false, data: [{ object: "invoice_payment", invoice: "in_Next", status: "paid",
      amount_paid: price, currency: "gbp", status_transitions: { paid_at: due + 3600 }, payment: { type: "payment_intent", payment_intent: "pi_Next" } }] } };
  async function deliver(id: string, type: string, created = clock.frozen_time) {
    const now = Math.floor(Date.now() / 1000);
    const object = type.startsWith("invoice.") ? renewal : provider;
    const body = JSON.stringify({ object: "event", id: "evt_" + id, type, created, livemode: false,
      data: { object: { object: object.object, id: object.id, livemode: false } } });
    const signature = createHmac("sha256", secret).update(now + "." + body).digest("hex");
    const response = await webhook(new Request(app + "/api/billing/webhook", { method: "POST", body,
      headers: { "Stripe-Signature": `t=${now},v1=${signature}` } }));
    if (response.status !== 204) throw Error("webhook rejected");
  }
  async function advance(at: number) {
    if (at <= clock.frozen_time) throw Error("clock must advance");
    clock.frozen_time = at;
    vi.setSystemTime(at * 1000);
    advances.push(new Date().toISOString());
    if (at < due) return;
    if (provider.cancel_at_period_end && at >= provider.items.data[0].current_period_end) {
      provider.status = "canceled"; provider.ended_at = at;
      await deliver("expired", "customer.subscription.deleted");
      // Old update received after cancellation must not reopen membership.
      await deliver("late", "customer.subscription.updated", due - 60);
    } else if (at >= due + 3600 && renewal.status === "draft") {
      provider.latest_invoice = renewal.id;
      if (options.cohort === "january") {
        provider.status = "past_due"; renewal.status = "open";
        await deliver("failed", "invoice.payment_failed");
      } else {
        provider.items.data[0].current_period_end = next;
        renewal.status = "paid";
        await deliver("renewed", "customer.subscription.updated");
        if (!options.missingRenewal) {
          await deliver("paid", "invoice.paid", due + 3600);
          await deliver("paid", "invoice.paid", due + 3600);
        }
      }
    }
  }
  async function respond(url: URL, init?: RequestInit) {
    const path = url.pathname;
    const body = new URLSearchParams(String(init?.body ?? ""));
    if (path === "/v1/test_helpers/test_clocks/" + clock.id) return Response.json(clock);
    if (path === "/v1/test_helpers/test_clocks/" + clock.id + "/advance" && init?.method === "POST") {
      await advance(Number(body.get("frozen_time")));
      return Response.json({ ...clock, status: "advancing" });
    }
    if (path === "/v1/subscriptions/" + subscription && init?.method === "POST") {
      provider.cancel_at_period_end = body.get("cancel_at_period_end") === "true";
      await deliver("change" + account.rpc.mock.calls.length, "customer.subscription.updated");
      return Response.json(provider);
    }
    if (path === "/v1/invoices/in_Next") return Response.json(renewal);
    if (path === "/v1/invoices/in_Next/void" && init?.method === "POST") {
      renewal.status = "void";
      return Response.json(renewal);
    }
    if (path === "/v1/invoices") return Response.json({ object: "list", has_more: false,
      data: url.searchParams.get("status") === renewal.status ? [renewal] : [] });
    if (path === "/v1/payment_intents/pi_Next") return Response.json({ object: "payment_intent", id: "pi_Next",
      livemode: false, currency: "gbp", status: "succeeded", amount: price, amount_received: price, latest_charge: "ch_Next" });
    if (path === "/v1/charges/ch_Next") return Response.json({ object: "charge", id: "ch_Next", payment_intent: "pi_Next",
      livemode: false, currency: "gbp", status: "succeeded", paid: true, captured: true, refunded: false, amount_refunded: 0, created: due + 3600,
      amount: price, amount_captured: price, balance_transaction: { object: "balance_transaction", source: "ch_Next",
        type: "charge", currency: "gbp", amount: price, created: due + 3600 } });
  }
  return { advances, respond, deliver, renewal };
}

function setup(options: Fixture = {}) {
  const account = accountFixture(options.cohort ? starts[options.cohort] : options.paidAt ?? "2026-12-18T12:00:00Z");
  const { post, sub, provider, row, payments, rpc } = account;
  const wording = startNowWording(new Date(row.paid_at)).version;
  if (options.noConfirmation) Object.assign(row, { cancel_info_at: null });
  if (options.adjustedRenewal) {
    sub.status = "trialing";
    Object.assign(provider, { status: sub.status, trial_end: provider.items.data[0].current_period_end });
  }
  const clock = options.cohort ? clockFixture(account, options) : null;
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });
  const open = () => paid && !erased && !refunded && hasLibraryAccess({ ...account.user, accessStartsAt: sub.access_starts,
    accessEndsAt: sub.ended_at ?? payments[payments.length - 1].period_end });
  let erased = false;
  let refundReads = 0;
  let url = "";
  let paid = !!clock;
  let refunded = false;
  let startNowTicked = false;
  const waiters: Array<{ valid: (value: URL) => boolean; finish: () => void }> = [];
  function navigate(to: string) {
    url = to;
    for (const waiter of waiters.splice(0)) {
      if (waiter.valid(new URL(to))) waiter.finish();
      else waiters.push(waiter);
    }
  }
  const formInputs: Array<[string, string]> = [];
  const submit = vi.fn(async () => {
    paid = true;
    navigate(`${library}?checkout=returned`);
  });
  function paymentForm(embedded: boolean) {
    function field(name: string | undefined, labelled: boolean): PaymentLocator {
      const exists = embedded === Boolean(options.embeddedPayment) && Boolean(name) &&
        (embedded ? labelled && name !== "billingPostalCode" : !labelled);
      async function enter(value: string) {
        if (!exists || !name) throw Error("payment field unavailable in fixture");
        formInputs.push([name, value]);
        if (name === "billingCountry" && options.changeSessionBeforeSubmit) navigate(stripePage.replace(session, "cs_test_Changed"));
      }
      const locator: PaymentLocator = {
        or: other => exists ? locator : other,
        filter: () => locator,
        first: () => locator,
        isVisible: async () => exists,
        waitFor: async () => { if (!exists) throw Error("payment form absent in fixture"); },
        fill: enter,
        selectOption: enter,
      };
      return locator;
    }
    return {
      getByLabel: (label: keyof typeof paymentFields) => field(paymentFields[label], true),
      locator: (selector: string) => field(selector.match(/\[name="([^"]+)"\]/)?.[1], false),
      getByRole: () => ({ isVisible: async () => embedded && Boolean(options.embeddedPayment), click: submit }),
    };
  }
  const topLevelForm = paymentForm(false);
  const page = {
    setDefaultTimeout: vi.fn(),
    setDefaultNavigationTimeout: vi.fn(),
    url: () => url,
    goto: vi.fn(async (to: string) => {
      if (to.startsWith(`${app}/auth/callback`)) navigate(checkout);
      else if (to === `${library}/first-phone` && !open() && !options.noRefundedGate) navigate(library);
      else navigate(to);
      return { ok: () => true, status: () => options.noErasure && to === `${app}/account/delete` ? 404 : 200 };
    }),
    waitForTimeout: async (ms: number) => vi.setSystemTime(Date.now() + ms),
    reload: vi.fn(async () => ({ ok: () => true })),
    waitForURL: (valid: (value: URL) => boolean) => valid(new URL(url)) ? Promise.resolve() :
      new Promise<void>(finish => waiters.push({ valid, finish })),
    frameLocator: (selector: string) => {
      if (selector !== 'iframe[title="Secure embedded form frame"]') throw Error("unexpected fixture frame");
      return paymentForm(true);
    },
    getByLabel: topLevelForm.getByLabel,
    locator: (selector: string) => selector.startsWith("[name=") ? topLevelForm.locator(selector)
      : selector === "[data-start-now]" ? { inputValue: async () => wording, check: async () => { startNowTicked = true; } } as never : ({
      fill: vi.fn(),
      check: vi.fn(),
      selectOption: vi.fn(),
      innerText: async () => `Test mode. No real money is taken.${!options.noSummary ? ` It renews automatically at ${gbpPence(offer.systemPence)} a year, 365 days after the day you pay (UK time), unless you cancel.` : ""}`,
      isVisible: async () => {
        if (selector === "[data-refund-help]") return refunded && !options.noRefundedLibrary;
        if (selector === '[data-membership="ended"]') return refunded && !options.staleAccount && url === app + "/account";
        if (selector === '[data-membership="renews"]') return !refunded && url === app + "/account";
        return false;
      },
      count: async () => selector.includes('name="invoice"') && selector.includes(invoice) && !refunded ? 1 :
        selector === "[data-member-home]" && url.startsWith(library) &&
        (open() || (!paid && options.noInitialLock)) ? 1 : 0,
      click: async () => {
        if (url === app + "/account/delete" && selector.includes("confirm")) {
          erased = true;
          navigate(app + "/account/delete?state=done");
          return;
        }
        if (selector !== 'button[type="submit"]') throw Error("unexpected fixture click");
        if (options.embeddedPayment) throw Error("top-level submit missing in embedded fixture");
        await submit();
      },
    }),
    getByRole: (role: string, { name }: { name: string }) => ({
      isVisible: async () => (erased && ["Your account has been deleted", "Sign in with your email"].includes(name)) ||
        (role === "link" && name === "Ask for a refund") || (role === "heading" &&
        name === "Purchase receipt" && url.startsWith(`${app}/account/receipt?`) &&
        (refunded ? !options.noRefundedReceipt : !options.noPaidReceipt)),
      click: async () => {
        if (name === "Email me a sign-in link") navigate(`${signIn}&sent=1`);
        else if (name === "Continue to test checkout") {
          // As the browser does: the required start-now box blocks the form until it is ticked.
          if (!startNowTicked) throw Error("start-now box not ticked");
          navigate(stripePage);
        }
        else throw Error("unexpected fixture click");
      },
    }),
    getByText: (value: string) => ({
      isVisible: async () => value === (refunded ? "Status: Refund confirmed" : "Status: Paid") ||
        [`Reference: ${intent}`, `Account: ${email}`, `KeepWise Family · ${gbpPence(amount)} GBP`,
          `Paid: ${day(row.paid_at)} · Paid until: ${day(row.period_end)}`,
          `${gbpPence(amount)} on ${day(row.paid_at)}, first year.${refunded && !options.staleAccount ? " Refunded." : ""}`].includes(value),
    }),
  };
  mocks.question.mockResolvedValue(`${app}/auth/callback?fixture=1`);
  const get = vi.fn(async (target: string) => {
    if (target === app + "/sign-in") return { ok: (): boolean => true, text: async () => '<form action="/auth/sign-out">' };
    if (target !== app + "/api/account/export") throw Error("unexpected GET");
    // Exercise the actual download against the same ledger as membership actions and webhook retries.
    const response = erased ? new Response(null, { status: 401 }) : paid ? await exportAccount()
      : Response.json({ email, purchases: [], subscriptions: [], payments: [], refunds: [] });
    return { ok: () => response.ok, status: () => response.status, json: async () => {
      if (options.noB1) return { email, purchases: [] };
      const data = await response.json();
      if (paid && options.wrongPeriod) data.purchases[0].period_end = row.paid_at;
      if (options.staleExport) data.refunds = [];
      return data;
    } };
  });
  if (options.held) post.mockResolvedValue({ status: () => 303, headers: () => ({ location: "/account?result=held" }) });
  mocks.launch.mockResolvedValue({ newContext: async () => ({
    newPage: async () => page, request: { get, post },
  }), close: vi.fn(async () => {}) });
  const fetcher = vi.fn(async (target: string, optionsInit?: RequestInit) => {
    const url = new URL(target);
    if (url.origin === ledger && url.pathname === "/rest/v1/kws_start_requests") {
      if (paid || !startNowTicked || url.searchParams.get("intent_id") !== "eq." + intent ||
          optionsInit?.redirect !== "error") throw Error("late or unscoped start request read");
      return Response.json(options.startRows ?? [{ intent_id: intent, requested_at: row.paid_at, wording }]);
    }
    if (url.origin === ledger && url.pathname === "/rest/v1/billing_payments") {
      if (url.searchParams.get("invoice_id") !== "eq." + invoice || optionsInit?.redirect !== "error") throw Error("unscoped read");
      return Response.json([{ ...row, refunded: refunded && !options.staleLedger, currency: "GBP",
        billing_subscriptions: { ...sub, contract_made: options.contractMade ?? row.paid_at,
          ...(erased && !options.leakedIdentity ? { user_id: null, auth_subject: null } : {}) } }]);
    }
    if (url.origin !== "https://api.stripe.com") throw Error("unexpected fixture network target");
    const simulated = await clock?.respond(url, optionsInit);
    if (simulated) return simulated;
    if (url.pathname === `/v1/checkout/sessions/${session}`) {
      return Response.json({ id: session, object: "checkout.session", livemode: false, status: paid ? "complete" : "open",
        payment_status: paid && !options.noPaidSession ? "paid" : "unpaid",
        mode: options.oneOff ? "payment" : "subscription", payment_intent: null, subscription: paid ? subscription : null,
        invoice: paid ? invoice : null, amount_total: amount, currency: "gbp", client_reference_id: intent });
    }
    if (url.pathname === "/v1/subscriptions/" + subscription) {
      if (optionsInit?.method === "DELETE") {
        provider.status = "canceled"; provider.ended_at = Date.now() / 1000;
        provider.cancellation_details.comment = url.searchParams.get("cancellation_details[comment]");
        if (clock) await clock.deliver("end", "customer.subscription.deleted");
      }
      if (options.wrongMarker && refunded) provider.cancellation_details.comment = "kws-refund:pi_Other";
      return Response.json(options.noEnd && refunded ? { ...provider, status: "active" } : provider);
    }
    if (url.pathname === "/v1/invoice_payments" && url.searchParams.get("invoice") === invoice) {
      return Response.json({ object: "list", has_more: false, data: [{ object: "invoice_payment", invoice, status: "paid",
        amount_paid: amount, currency: "gbp", payment: { type: "payment_intent", payment_intent: payment } }] });
    }
    const refund = { id: "re_Fixture", object: "refund", status: "succeeded", amount, currency: "gbp",
      charge: "ch_Fixture", payment_intent: payment };
    // The account reconciles Stripe captures before completing the request. This case has only the refunded invoice.
    if (refunded && url.pathname === "/v1/invoices" && url.searchParams.get("subscription") === subscription &&
        url.searchParams.get("status") === "paid" && url.searchParams.get("expand[]") === "data.payments") {
      return Response.json({ object: "list", has_more: false, data: [{
        object: "invoice", id: invoice, livemode: false, status: "paid", amount_paid: amount,
        parent: { type: "subscription_details", subscription_details: { subscription } },
        payments: { object: "list", has_more: false, data: [
          { status: "paid", status_transitions: { paid_at: Date.parse(row.paid_at) / 1000 }, payment: { type: "payment_intent", payment_intent: payment } },
        ] },
      }] });
    }
    if (refunded && url.pathname === "/v1/payment_intents/" + payment && !url.search) {
      return Response.json({ object: "payment_intent", id: payment, livemode: false, latest_charge: refund.charge });
    }
    if (refunded && url.pathname === "/v1/charges/" + refund.charge && url.searchParams.get("expand[]") === "balance_transaction") {
      return Response.json({ object: "charge", id: refund.charge, livemode: false, payment_intent: payment, amount, currency: "gbp",
        status: "succeeded", paid: true, captured: true, amount_captured: amount, refunded, amount_refunded: amount, created: Date.parse(row.paid_at) / 1000,
        balance_transaction: { object: "balance_transaction", source: refund.charge, type: "charge", amount, currency: "gbp",
          created: Date.parse(row.paid_at) / 1000 } });
    }
    if (refunded && url.pathname === "/v1/refunds" && url.searchParams.get("charge") === refund.charge) {
      return Response.json({ object: "list", has_more: false, data: [{ ...refund, created: Date.now() / 1000 }] });
    }
    if (url.pathname === "/v1/refunds" && !optionsInit?.method?.startsWith("POST") && url.searchParams.get("payment_intent") === payment) {
      return Response.json({ object: "list", has_more: false, data: refunded ? [{ ...refund, created: Date.now() / 1000 }] : [] });
    }
    // Only the real membership route may write to Stripe.
    if (url.pathname === "/v1/refunds" && optionsInit?.method === "POST") {
      if (provider.cancellation_details.comment !== "kws-refund:" + payment ||
          new Headers(optionsInit.headers).get("Idempotency-Key") !== "kws-refund-" + payment ||
          new URLSearchParams(String(optionsInit.body)).get("amount") !== String(amount)) throw Error("wrong refund");
      refunded = true;
      row.refunded = true; row.refunded_at = new Date().toISOString();
      sub.status = provider.status; sub.ended_at = row.refunded_at;
      return Response.json(refund);
    }
    if (url.pathname === "/v1/payment_intents/" + payment && url.searchParams.get("expand[]") === "latest_charge.refunds") {
      refundReads++;
      const record = { ...refund, ...(refundReads === 1 ? options.refund : options.finalRefund) };
      return Response.json({ object: "payment_intent", id: payment, livemode: false, latest_charge: {
        object: "charge", id: refund.charge, livemode: false, payment_intent: payment, amount, currency: "gbp",
        refunded, amount_refunded: amount, refunds: { object: "list", has_more: false, data: [record] } } });
    }
    throw Error("unexpected fixture request");
  });
  vi.stubEnv("REHEARSAL_CLOCK_ID", "clock_Fixture");
  vi.stubEnv("REHEARSAL_SUPABASE_URL", ledger);
  vi.stubEnv("REHEARSAL_SUPABASE_KEY", "fixture-db-key");
  vi.stubGlobal("fetch", fetcher);
  vi.stubEnv("REHEARSAL_APP_URL", app);
  vi.stubEnv("REHEARSAL_EMAIL", email);
  vi.stubEnv("REHEARSAL_STRIPE_TEST_KEY", "sk_test_Fixture");
  vi.stubEnv("REHEARSAL_ACCESS_SIGN_IN", "");
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  return { page, fetcher, log, formInputs, submit, post, get, provider, sub, clock, payments, rpc };
}

let evidence: string | undefined;
const originalExit = process.exitCode;
afterEach(async () => {
  // Keep successful fake evidence. Expected negative cases must not leave misleading failure reports.
  const failed = process.exitCode;
  vi.useRealTimers();
  process.exitCode = originalExit;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  if (failed && evidence) await unlink(evidence);
  evidence = undefined;
});

async function runRehearsal(...args: string[]) {
  process.exitCode = undefined;
  const { main } = await import("../scripts/hosted-rehearsal/rehearse.mjs");
  evidence = await main(args);
  return evidence;
}

describe("hosted runner payment evidence", () => {
  const tick = { intent_id: intent, requested_at: "2026-12-18T11:59:59Z", wording: START_NOW_DECEMBER.version };
  it.each([
    { startRows: [] }, { startRows: [tick, tick] }, { startRows: [{ ...tick, intent_id: "other" }] },
    { startRows: [{ ...tick, wording: START_NOW_JANUARY.version }] }, { startRows: [{ ...tick, requested_at: "bad" }] },
  ])("stops before card entry without one matching recorded start request %j", async options => {
    const { formInputs, submit, log } = setup(options);
    await runRehearsal();
    expect(formInputs).toHaveLength(0);
    expect(submit).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("FAIL checkout - start request does not match checkout");
  });
  it.each([{ contractMade: "2026-12-18T11:59:59Z" }, { contractMade: "bad" }, { noConfirmation: true }])(
    "requires start evidence by contract time and confirmation evidence before refund %j", async options => {
      const { post, log } = setup(options);
      await runRehearsal();
      expect(log).toHaveBeenCalledWith("FAIL paid home - missing or inconsistent start or confirmation evidence");
      expect(post).not.toHaveBeenCalled();
    });
  it("accepts a paid annual subscription marked trialing after first renewal reconciliation", async () => {
    const { log } = setup({ adjustedRenewal: true });
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("Summary: 5 pass, 0 fail, 0 skip");
  });

  it.each(["canceled", "incomplete"])("rejects a %s Stripe subscription before refund", async status => {
    const { provider, log, post } = setup();
    provider.status = status;
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("FAIL paid home - Stripe membership is not running");
    expect(post).not.toHaveBeenCalled();
  });

  it.each(["canceled", "incomplete"])("rejects a %s ledger subscription before refund", async status => {
    const { sub, log, post } = setup();
    sub.status = status;
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("FAIL paid home - billing_payments and subscription did not settle");
    expect(post).not.toHaveBeenCalled();
  });

  it.each([false, true])("proves paid and refunded outcomes with the embedded Stripe form %s", async embeddedPayment => {
    const { page, fetcher, log, formInputs, submit } = setup({ embeddedPayment,
      paidAt: embeddedPayment ? starts.january : "2026-12-18T12:00:00Z" });
    await runRehearsal();
    const receipt = `${app}/account/receipt?purchase=${intent}`;
    expect(page.goto.mock.calls.filter(([target]) => target === receipt)).toHaveLength(2);
    expect(fetcher.mock.calls.filter(([, request]) => request?.method === "POST")).toHaveLength(1);
    expect(formInputs).toContainEqual(["email", "keepwise-checkout@example.com"]);
    expect(formInputs).toContainEqual(["billingCountry", "GB"]);
    expect(formInputs.some(([name]) => name === "billingPostalCode")).toBe(!embeddedPayment);
    expect(submit).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("Summary: 5 pass, 0 fail, 0 skip");
  });

  it("proves an annual Family subscription checkout through its first invoice's payment", async () => {
    const { post, fetcher, log, provider } = setup();
    await runRehearsal();
    expect(fetcher.mock.calls.some(([target]) => String(target).includes("/v1/invoice_payments?invoice=in_Fixture"))).toBe(true);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(app + "/api/account/membership", {
      headers: { Origin: app }, form: { action: "refund", invoice }, maxRedirects: 0,
    });
    expect(provider.cancellation_details.comment).toBe("kws-refund:" + payment);
    const file = await readFile(evidence!, "utf8");
    expect(JSON.parse(file)).toMatchObject({ mode: "fake", steps: [
      { result: "PASS" }, { result: "PASS" }, { result: "PASS" }, { step: "refund", result: "PASS" }, { step: "erasure", result: "PASS" },
    ] });
    for (const value of [email, session, payment, intent, invoice, subscription, "sk_test_", "fixture-db-key", "https://"]) {
      expect(file + JSON.stringify(log.mock.calls)).not.toContain(value);
    }
    expect(log).toHaveBeenCalledWith("Summary: 5 pass, 0 fail, 0 skip");
  });
  it("does not pay an annual Family subscription when Stripe's page lacks the renewal summary (Astra round 4)", async () => {
    const { submit, log } = setup({ noSummary: true });
    await runRehearsal();
    expect(submit).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Stripe's page did not show the renewal summary"));
  });
  it("refuses to submit the embedded form if the checkout session changes", async () => {
    const { log, submit } = setup({ embeddedPayment: true, changeSessionBeforeSubmit: true });
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("REFUSED: the Stripe test session changed before submitting payment");
    expect(submit).not.toHaveBeenCalled();
  });

  it.each<[string, Fixture]>([
    ["account request held", { held: true }],
    ["cancellation for a different payment", { wrongMarker: true }],
    ["provider subscription still active", { noEnd: true }],
    ["unrefunded billing_payments row", { staleLedger: true }],
    ["missing B1 refund", { staleExport: true }],
    ["stale membership card", { staleAccount: true }],
    ["pending refund replaced", { refund: { status: "pending" }, finalRefund: { id: "re_Changed" } }],
    ["partial Stripe refund", { refund: { amount: 100 } }],
    ["wrong refund payment intent", { refund: { payment_intent: "pi_Other" } }],
    ["contradictory live refund", { refund: { livemode: true } }],
    ["refund still pending after app acknowledgement", { refund: { status: "pending" }, finalRefund: { status: "pending" } }],
    ["missing refund acknowledgement", { noRefundedLibrary: true }],
    ["missing refunded account receipt", { noRefundedReceipt: true }],
    ["open member route after refund", { noRefundedGate: true }],
  ])("does not report a refund pass for %s", async (_label, options) => {
    const { log } = setup(options);
    await runRehearsal();
    expect(log.mock.calls.some(([line]) => String(line).startsWith("FAIL refund"))).toBe(true);
    expect(log.mock.calls.some(([line]) => String(line).startsWith("PASS refund"))).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  it.each([{ noPaidReceipt: true }, { noPaidSession: true }, { wrongPeriod: true }])("holds refund if the paid evidence is missing %j", async options => {
    const { fetcher, log, post } = setup(options);
    await runRehearsal();
    expect(log.mock.calls.some(([line]) => String(line).startsWith("PASS paid home"))).toBe(false);
    expect(post).not.toHaveBeenCalled();
    expect(fetcher.mock.calls.some(([, request]) => request?.method === "POST")).toBe(false);
  });

  it("stops before Stripe when an unpaid return URL opens the library", async () => {
    const { fetcher, log } = setup({ noInitialLock: true });
    await runRehearsal();
    expect(log).toHaveBeenCalledWith("FAIL checkout - a return marker alone opened the member library");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([{ oneOff: true }, { noB1: true }])("refuses an unsupported checkout before paying %j", async options => {
    const { submit, post } = setup(options);
    await runRehearsal();
    expect(process.exitCode).toBe(2);
    expect(submit).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
  });

  it.each([{ noErasure: true }, { leakedIdentity: true }])("fails if erasure is incomplete %j", async options => {
    const { log } = setup(options);
    await runRehearsal();
    expect(log).toHaveBeenCalledWith(expect.stringContaining("FAIL erasure"));
    expect(process.exitCode).toBe(1);
  });

  it("rejects a live key before opening the browser or contacting Stripe", async () => {
    const { fetcher } = setup();
    mocks.launch.mockClear();
    vi.stubEnv("REHEARSAL_STRIPE_TEST_KEY", "sk_live_Invalid");
    const file = await runRehearsal();
    expect(process.exitCode).toBe(2);
    expect(mocks.launch).not.toHaveBeenCalled();
    expect(fetcher).not.toHaveBeenCalled();
    expect(await readFile(file!, "utf8")).not.toContain("sk_live_");
  });

  it("writes only a fixed reason when the signed-in request throws a sensitive error", async () => {
    const { post, log } = setup();
    post.mockRejectedValueOnce(Error("private-cookie " + email));
    const file = await runRehearsal();
    const saved = await readFile(file!, "utf8");
    expect(process.exitCode).toBe(1);
    expect(saved).toContain("FAIL");
    expect(saved + JSON.stringify(log.mock.calls)).not.toMatch(/private-cookie|adult@example/);
  });

  it("checks the same refund again when Stripe's original acknowledgement is pending", async () => {
    const { fetcher, log } = setup({ refund: { status: "pending" } });
    await runRehearsal();
    const reads = fetcher.mock.calls.filter(([target]) => target.includes("/v1/payment_intents/" + payment));
    expect(reads.map(([target]) => new URL(target).searchParams.get("expand[]"))).toEqual([
      null, "latest_charge.refunds", "latest_charge.refunds",
    ]);
    expect(log).toHaveBeenCalledWith("Summary: 5 pass, 0 fail, 0 skip");
  });
});

describe("hosted subscription test clocks", () => {
  it("accepts a trialing annual subscription before scheduled cancellation", async () => {
    const { log } = setup({ cohort: "midnight", adjustedRenewal: true });
    await runRehearsal("--clock=midnight");
    expect(log).toHaveBeenCalledWith("Summary: 2 pass, 0 fail, 0 skip");
  });

  it("expires a December checkout at UK midnight and reopens with January wording", () => {
    const midnight = new Date(starts.midnight);
    const before = new Date(midnight.getTime() - 1000);
    expect(checkoutSessionExpiry(new Date("2026-12-31T22:00:00Z"))).toBe(midnight.getTime() / 1000);
    expect(checkoutOpenNow(before)).toBe(false);
    expect(checkoutOpenNow(midnight)).toBe(true);
    if (!claimSignedOff("CLM-400-218")) {
      expect(startNowWording(before)).toEqual(START_NOW_DECEMBER);
      expect(startNowWording(midnight)).toEqual(START_NOW_JANUARY);
    } else {
      // CLM-400-218 approved: the ticks of 28 December are in force, December's before midnight and January's from it. Neither
      // promises any more that the membership opens inside the 14 days (the confirmation can arrive late).
      const [december, january] = [startNowWording(before), startNowWording(midnight)];
      expect(december.version).toBe("2026-12-28.1");
      expect(january.version).toBe("2027-01-01.9");
      for (const tick of [december, january]) {
        expect(tick.label.startsWith("I choose KeepWise Family for a year. Please start my membership straight away, without waiting for my 14 days to cancel to end.")).toBe(true);
        expect(tick.label).not.toContain("inside my 14 days to cancel");
      }
      expect(december.label).toContain("the law’s right to cancel does not apply to that digital content");
      expect(january.label).toContain("I keep my legal right to cancel within those 14 days");
      expect(january.label).not.toContain("does not apply");
    }
    expect(checkoutSessionExpiry(midnight)).toBeNull();
  });

  it.each(["december", "midnight", "january"] as const)("runs the %s clock from a bound test subscription", async cohort => {
    const { post, clock, payments, rpc, provider, log } = setup({ cohort });
    const file = await runRehearsal("--clock=" + cohort);
    expect(process.exitCode, JSON.stringify(log.mock.calls)).toBeUndefined();
    expect(await readFile(file!, "utf8")).toContain(cohort);
    const actions = post.mock.calls.map(([, options]) => options.form.action);
    expect(provider.status).toBe("canceled");
    expect(clock!.advances).toContain(firstRenewal(new Date(starts[cohort])).toISOString());
    const events = rpc.mock.calls.filter(([name]) => name === "kws_apply_event").map(([, { e }]) => e);
    if (cohort === "december") {
      expect(clock!.advances).toContain("2027-01-01T00:00:00.000Z");
      expect(clock!.advances).toContain("2028-02-29T12:00:00.000Z");
      expect(actions).toEqual(["cancel", "resume", "cancel"]);
      expect(events.filter(e => e.id === "evt_paid")).toHaveLength(2);
      expect(payments).toHaveLength(2);
      expect(payments[1]).toMatchObject({ renewal: true, amount_pence: offer.systemPence, period_end: "2028-12-31T23:59:00.000Z" });
      const renewal = clock!.renewal;
      const exported = await (await exportAccount()).json();
      expect(exported.payments).toMatchObject([
        { invoice_id: renewal.id, payment_id: renewal.payments.data[0].payment.payment_intent,
          amount_pence: renewal.amount_paid, renewal: true },
        { invoice_id: invoice, payment_id: payment, amount_pence: amount, renewal: false },
      ]);
      expect(exported.refunds).toEqual([]);
    } else if (cohort === "january") {
      expect(actions).toEqual(["end-now"]);
      expect(clock!.renewal.status).toBe("void");
      expect(events.some(e => e.kind === "subscription_state" && e.status === "past_due")).toBe(true);
      expect(payments).toHaveLength(1);
    } else {
      expect(actions).toEqual(["cancel"]);
      expect(payments).toHaveLength(1);
    }
    if (cohort !== "january") expect(events.at(-1)).toMatchObject({ id: "evt_late", status: "canceled" });
  });

  it.each([{ liveClock: true }, { wrongClock: true }])("refuses an unverified clock before any change %j", async options => {
    const { clock, post } = setup({ cohort: "december", ...options });
    await runRehearsal("--clock=december");
    expect(process.exitCode).toBe(2);
    expect(post).not.toHaveBeenCalled();
    expect(clock!.advances).toEqual([]);
  });

  it("does not infer a paid renewal from a subscription update", async () => {
    setup({ cohort: "december", missingRenewal: true });
    await runRehearsal("--clock=december");
    expect(process.exitCode).toBe(1);
  });
});
