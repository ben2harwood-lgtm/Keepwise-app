import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { firstRenewal, isRunningSubscriptionStatus } from "../../lib/billing/subscription.ts";
import { gbpPence, offer } from "../../lib/pricing.ts";
import { STRIPE_API_VERSION } from "../../lib/billing/stripe-api-version.mjs";
import { rehearsalSettings, isClosedCheckoutPage, isRehearsalSignIn, isTestCheckoutPage, isTestStripeCheckout } from "./settings.mjs";

const checkoutSteps = ["sign-in", "checkout", "paid home", "refund", "erasure"];
const results = [];
function report(result, step, reason) {
  results.push({ step, result, reason });
  console.log(`${result} ${step} - ${reason}`);
}
function summary() {
  const counts = { PASS: 0, FAIL: 0, SKIP: 0 };
  for (const { result } of results) counts[result]++;
  console.log(`Summary: ${counts.PASS} pass, ${counts.FAIL} fail, ${counts.SKIP} skip`);
  console.log("Reminder: HOSTED_SETUP_NOTES section 6 items 1-3, 5, 7-9 are not covered by this script.");
}
class Refusal extends Error {}
class Failure extends Error {}
function requireTest(condition, reason) {
  if (!condition) throw new Refusal(reason);
}
function check(condition, reason) {
  if (!condition) throw new Failure(reason);
}

async function signInCredential(prompt) {
  // Suppress readline echo, history and cursor output for the one-use credential.
  const silent = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: Boolean(process.stdin.isTTY), historySize: 0 });
  process.stdout.write(prompt);
  try {
    return (await terminal.question("")).trim();
  } finally {
    terminal.close();
    process.stdout.write("\n");
  }
}

async function stripe(path, key) {
  const response = await fetch(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": STRIPE_API_VERSION },
    redirect: "error", signal: AbortSignal.timeout(30000),
  });
  check(response.ok, "Stripe lookup failed");
  return response.json();
}

async function stripeSession(id, key) {
  const session = await stripe(`checkout/sessions/${id}`, key);
  requireTest(session?.object === "checkout.session" && session.id === id && session.livemode === false, "Stripe session is not confirmed test mode");
  requireTest(session.mode === "subscription", "account refunds require a subscription checkout");
  return session;
}

async function stripeSubscription(id, key) {
  requireTest(typeof id === "string" && /^sub_[A-Za-z0-9]+$/.test(id), "invalid subscription");
  const sub = await stripe(`subscriptions/${id}`, key);
  requireTest(sub?.id === id && sub.object === "subscription" && sub.livemode === false, "Stripe subscription is not confirmed test mode");
  return sub;
}

async function sessionPayment(session, key) {
  // Refund only the checkout's own paid first invoice.
  requireTest(session.payment_intent === null && typeof session.invoice === "string" && /^in_[A-Za-z0-9]+$/.test(session.invoice),
    "Stripe did not name the checkout's first invoice");
  const sub = await stripeSubscription(session.subscription, key);
  check(isRunningSubscriptionStatus(sub.status) && sub.ended_at === null, "Stripe membership is not running");
  const payments = await stripe(`invoice_payments?invoice=${session.invoice}&limit=2`, key);
  const paid = payments.data?.filter(p => p.status === "paid");
  requireTest(payments.object === "list" && payments.has_more === false && paid?.length === 1 &&
    paid[0].object === "invoice_payment" && paid[0].invoice === session.invoice && paid[0].amount_paid === session.amount_total &&
    paid[0].currency === session.currency && paid[0].payment?.type === "payment_intent", "Stripe did not confirm one paid first invoice");
  return paid[0].payment.payment_intent;
}

function matchesFullRefund(refund, paid) {
  return refund?.object === "refund" && typeof refund.id === "string" && /^re_[A-Za-z0-9]+$/.test(refund.id) &&
    (refund.livemode === undefined || refund.livemode === false) &&
    refund.payment_intent === paid.payment_intent && refund.amount === paid.amount_total && refund.currency === paid.currency;
}

async function membershipAction(request, appUrl, form, result) {
  // Playwright's context request shares this browser's authenticated cookie jar.
  const response = await request.post(`${appUrl}/api/account/membership`, {
    headers: { Origin: appUrl }, form, maxRedirects: 0,
  });
  check(response.status() === 303 && response.headers().location === `/account?result=${result}${form.action === "refund" ? `&invoice=${encodeURIComponent(form.invoice)}` : ""}`,
    "the account did not accept the membership request");
}

async function waitForEvidence(page, ready, reason) {
  for (let attempt = 0; attempt <= 18; attempt++) {
    if (attempt) await page.waitForTimeout(5000);
    if (await ready()) return;
  }
  throw new Failure(reason);
}

async function checkProviderRefund(page, settings, paid) {
  const sub = await stripeSubscription(paid.subscription, settings.key);
  check(sub.status === "canceled" && sub.ended_at > 0 && sub.cancellation_details?.comment === `kws-refund:${paid.payment_intent}`,
    "Stripe did not confirm cancellation for this payment");
  let pending;
  await waitForEvidence(page, async () => {
    const pi = await stripe(`payment_intents/${paid.payment_intent}?expand[]=latest_charge.refunds`, settings.key);
    const charge = pi.latest_charge;
    const refunds = charge?.refunds;
    const refund = refunds?.data?.[0];
    check(pi.object === "payment_intent" && pi.id === paid.payment_intent && pi.livemode === false &&
      charge?.object === "charge" && charge.livemode === false && charge.payment_intent === pi.id &&
      charge.amount === paid.amount_total && charge.currency === paid.currency && refunds?.object === "list" &&
      refunds.has_more === false && refunds.data.length === 1 && matchesFullRefund(refund, paid) && refund.charge === charge.id &&
      (!pending || refund.id === pending) && ["succeeded", "pending"].includes(refund.status),
    "Stripe did not confirm one matching full refund");
    pending = refund.id;
    return refund.status === "succeeded" && charge.refunded === true && charge.amount_refunded === paid.amount_total;
  }, "Stripe did not confirm the full refund succeeded");
}

async function accountExport(request, settings) {
  const response = await request.get(`${settings.appUrl}/api/account/export`, { maxRedirects: 0 });
  check(response.ok(), "account export unavailable");
  const data = await response.json();
  requireTest(data.email === settings.email.toLowerCase() &&
    [data.purchases, data.subscriptions, data.payments, data.refunds].every(Array.isArray),
  "the signed-in account requires the invoice and refund export");
  return data;
}

// An independent read of the sandbox ledger. Never send database credentials to the app or browser.
async function ledgerRows(settings, table, query) {
  const response = await fetch(`${settings.dbUrl}/rest/v1/${table}?${new URLSearchParams(query)}`, {
    headers: { apikey: settings.dbKey, ...(settings.dbKey.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${settings.dbKey}` }) },
    redirect: "error", signal: AbortSignal.timeout(15000),
  });
  check(response.ok, `${table} read failed`);
  return response.json();
}

// This rehearsal starts with an empty account and submits the form exactly once.
async function recordedStart(settings, intent, wording) {
  requireTest(typeof intent === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(intent),
    "invalid checkout reference");
  const rows = await ledgerRows(settings, "kws_start_requests", {
    intent_id: `eq.${intent}`, select: "intent_id,requested_at,wording", limit: "2",
  });
  check(Array.isArray(rows) && rows.length === 1 && rows[0]?.intent_id === intent &&
    wording && rows[0].wording === wording && Number.isFinite(Date.parse(rows[0].requested_at)),
    "start request does not match checkout");
  return Date.parse(rows[0].requested_at);
}

async function ledgerPayment(settings, invoice) {
  requireTest(/^in_[A-Za-z0-9]+$/.test(invoice), "invalid invoice");
  const rows = await ledgerRows(settings, "billing_payments", {
    invoice_id: `eq.${invoice}`,
    select: "subscription_id,invoice_id,payment_id,amount_pence,currency,renewal,paid_at,period_end,refunded,refunded_at,cancel_info_at,billing_subscriptions!inner(intent_id,contract_made,provider_subscription,status,ended_at,user_id,auth_subject)",
  });
  check(Array.isArray(rows) && rows.length === 1 && rows[0].invoice_id === invoice, "missing or ambiguous invoice ledger");
  return rows[0];
}

const ukDay = value => new Date(value).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "Europe/London" });

async function checkAccount(page, request, settings, paid, refunded) {
  let row;
  await waitForEvidence(page, async () => {
    row = await ledgerPayment(settings, paid.invoice);
    const sub = row.billing_subscriptions;
    return row.refunded === refunded && (refunded ? sub.status === "canceled" && !!sub.ended_at :
      isRunningSubscriptionStatus(sub.status) && sub.ended_at === null);
  }, "billing_payments and subscription did not settle");
  const bound = row.billing_subscriptions;
  const contract = Date.parse(bound.contract_made);
  check(paid.startRequestedAt <= contract && contract <= Date.parse(row.paid_at) &&
    Date.parse(row.cancel_info_at) >= Date.parse(row.paid_at), "missing or inconsistent start or confirmation evidence");
  check(bound.intent_id === paid.client_reference_id && bound.provider_subscription === paid.subscription &&
    row.payment_id === paid.payment_intent && row.amount_pence === paid.amount_total && row.currency === offer.currency &&
    row.renewal === false && Date.parse(row.period_end) === firstRenewal(new Date(row.paid_at)).getTime() &&
    (refunded ? Number.isFinite(Date.parse(row.refunded_at)) : row.refunded_at === null), "ledger disagrees with checkout");

  const { purchases, subscriptions, payments, refunds } = await accountExport(request, settings);
  const purchase = purchases[0], sub = subscriptions[0], payment = payments[0];
  check(purchases.length === 1 && purchase.id === bound.intent_id && purchase.session_id === paid.id &&
    purchase.paid_at === row.paid_at && purchase.period_end === row.period_end &&
    purchase.amount_pence === row.amount_pence && purchase.currency === row.currency && purchase.refunded === refunded &&
    subscriptions.length === 1 && sub.id === row.subscription_id && sub.intent_id === bound.intent_id &&
    sub.status === bound.status && sub.ended_at === bound.ended_at &&
    payments.length === 1 && ["subscription_id", "invoice_id", "payment_id", "amount_pence", "renewal", "paid_at",
      "period_end", "refunded", "refunded_at", "cancel_info_at"].every(k => payment[k] === row[k]) &&
    refunds.length === Number(refunded) && (!refunded || ["subscription_id", "invoice_id", "payment_id", "amount_pence",
      "refunded_at"].every(k => refunds[0][k] === row[k])), "account export disagrees with the invoice ledger");

  const url = `${settings.appUrl}/account`;
  const account = await page.goto(url);
  const line = `${gbpPence(row.amount_pence)} on ${ukDay(row.paid_at)}, first year.${refunded ? " Refunded." : ""}`;
  check(account?.ok() && page.url() === url &&
    await page.locator(`[data-membership="${refunded ? "ended" : "renews"}"]`).isVisible() &&
    await page.getByText(line, { exact: true }).isVisible() &&
    (refunded || await page.locator(`form[action="/api/account/membership"] input[name="invoice"][value="${paid.invoice}"]`).count() === 1),
  "account membership or payment disagrees with the ledger");
  await checkReceipt(page, settings, paid, row, refunded ? "Refund confirmed" : "Paid");
}

async function checkReceipt(page, settings, paid, row, status) {
  const url = `${settings.appUrl}/account/receipt?purchase=${paid.client_reference_id}`;
  const receipt = await page.goto(url);
  check(receipt?.ok() && page.url() === url &&
    await page.getByRole("heading", { name: "Purchase receipt", exact: true }).isVisible() &&
    await page.getByText(`Account: ${settings.email.toLowerCase()}`, { exact: true }).isVisible() &&
    await page.getByText(`Reference: ${paid.client_reference_id}`, { exact: true }).isVisible() &&
    await page.getByText(`KeepWise Family · ${gbpPence(paid.amount_total)} GBP`, { exact: true }).isVisible() &&
    await page.getByText(`Paid: ${ukDay(row.paid_at)} · Paid until: ${ukDay(row.period_end)}`).isVisible() &&
    await page.getByText(`Status: ${status}`, { exact: true }).isVisible(),
  `the matching account receipt did not show ${status.toLowerCase()}`);
}

function stripeField(form, label, name) {
  return form.getByLabel(label, { exact: true }).or(form.locator(`[name="${name}"]`)).filter({ visible: true }).first();
}

async function stripePaymentForm(page) {
  const embedded = page.frameLocator('iframe[title="Secure embedded form frame"]');
  return Promise.any([page, embedded].map(async form => {
    await stripeField(form, "Card number", "cardNumber").waitFor({ state: "visible" });
    return form;
  }));
}

async function pollMemberHome(page, appUrl, present) {
  const deadline = Date.now() + 90000;
  while (true) {
    const url = new URL(page.url());
    check(url.origin === appUrl && url.pathname === "/library", "library navigation failed");
    if ((await page.locator("[data-member-home]").count() > 0) === present) return;
    const remaining = deadline - Date.now();
    check(remaining > 0, "membership did not update within 90 seconds");
    await page.waitForTimeout(Math.min(5000, remaining));
    check(Date.now() < deadline, "membership did not update within 90 seconds");
    const reload = await page.reload({ timeout: Math.min(30000, deadline - Date.now()) });
    check(reload?.ok(), "library reload failed");
  }
}

// Checkout creates its own customer. Use separate, already bound TEST customers for clock journeys.
const starts = { december: "2026-12-31T23:59:00Z", midnight: "2027-01-01T00:00:00Z", january: "2027-01-02T12:00:00Z" };

async function bindClock(page, settings, subscription, start) {
  const id = process.env.REHEARSAL_CLOCK_ID;
  requireTest(/^clock_[A-Za-z0-9]+$/.test(id) && subscription.test_clock === id, "subscription is not on the requested clock");
  const path = `test_helpers/test_clocks/${id}`;
  function verified(clock) {
    requireTest(clock?.object === "test_helpers.test_clock" && clock.id === id && clock.livemode === false,
      "Stripe clock is not confirmed test mode");
    return clock;
  }
  const clock = verified(await stripe(path, settings.key));
  requireTest(clock.status === "ready" && clock.frozen_time === start, "clock is not ready at the cohort start");
  return async frozen => {
    const response = await fetch(`https://api.stripe.com/v1/${path}/advance`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${settings.key}`, "Stripe-Version": STRIPE_API_VERSION },
      body: new URLSearchParams({ frozen_time: String(frozen) }),
    });
    check(response.ok, "Stripe test clock advance failed");
    verified(await response.json());
    await waitForEvidence(page, async () => {
      const current = verified(await stripe(path, settings.key));
      return current.status === "ready" && current.frozen_time === frozen;
    }, "Stripe clock did not settle at the requested time");
  };
}

async function clockJourney(page, request, settings, cohort) {
  const start = new Date(starts[cohort]);
  const due = firstRenewal(start).getTime() / 1000;
  const initial = await accountExport(request, settings);
  const first = initial.payments[0], sub = initial.subscriptions[0];
  requireTest(initial.subscriptions.length === 1 && initial.payments.length === 1 && !initial.refunds.length &&
    first.subscription_id === sub.id && sub.plan === "family-year" && first.renewal === false && first.refunded === false &&
    first.amount_pence === offer.systemPence && Date.parse(first.paid_at) === start.getTime() && Date.parse(first.period_end) === due * 1000,
  "use the matching fresh annual Family test-clock account");
  const row = await ledgerPayment(settings, first.invoice_id);
  const id = row.billing_subscriptions.provider_subscription;
  const provider = await stripeSubscription(id, settings.key);
  requireTest(row.subscription_id === sub.id && row.payment_id === first.payment_id && row.billing_subscriptions.intent_id === sub.intent_id &&
    isRunningSubscriptionStatus(provider.status) && provider.cancel_at_period_end === false &&
    provider.items?.data?.[0]?.current_period_end === due, "membership does not match the test-clock ledger");
  const advance = await bindClock(page, settings, provider, start.getTime() / 1000);
  const action = (action, result) => membershipAction(request, settings.appUrl, { action, membership: sub.id }, result);
  async function access(open) {
    const url = `${settings.appUrl}/library`;
    const response = await page.goto(url + "/first-phone");
    check(response?.ok() && page.url() === (open ? url + "/first-phone" : url), "test-clock member access disagrees");
  }
  async function settled(status, cancel, count) {
    let account;
    await waitForEvidence(page, async () => {
      const current = await stripeSubscription(id, settings.key);
      account = await accountExport(request, settings);
      const recorded = account.subscriptions[0];
      return current.test_clock === provider.test_clock && current.status === status && recorded?.id === sub.id &&
        recorded.status === status && (cancel === null || (recorded.cancel_at_period_end === cancel && current.cancel_at_period_end === cancel)) &&
        account.payments.length === count && !account.refunds.length;
    }, "clock change did not reconcile at Stripe and in the account");
    return account;
  }

  await access(true);
  if (cohort === "december") {
    await advance(Date.parse(starts.midnight) / 1000);
    await access(true);
    await action("cancel", "cancelled");
    await settled(provider.status, true, 1);
    await access(true);
    await action("resume", "resumed");
    await settled(provider.status, false, 1);
  }
  if (cohort === "midnight") {
    await action("cancel", "cancelled");
    await settled(provider.status, true, 1);
  }
  await advance(due - 1);
  await access(true);
  await advance(due);
  if (cohort !== "midnight") {
    // A renewal invoice can still be a draft at the boundary. Give collection two simulated hours.
    await advance(due + 7200);
  }
  if (cohort === "january") {
    await settled("past_due", false, 1);
    await access(false);
    const failed = await stripeSubscription(id, settings.key);
    check(/^in_[A-Za-z0-9]+$/.test(failed.latest_invoice), "missing failed renewal");
    const read = () => stripe(`invoices/${failed.latest_invoice}`, settings.key);
    const unpaid = await read();
    check(unpaid.livemode === false && unpaid.id === failed.latest_invoice && unpaid.status === "open" &&
      unpaid.parent?.subscription_details?.subscription === id, "no open renewal invoice");
    await action("end-now", "ended");
    const voided = await read();
    check(voided.livemode === false && voided.id === unpaid.id && voided.status === "void", "failed renewal was not voided");
  }
  if (cohort === "december") {
    const account = await settled("active", false, 2);
    const renewal = account.payments.find(p => p.renewal);
    const end = Date.parse("2028-12-31T23:59:00Z") / 1000;
    check(renewal?.subscription_id === sub.id && renewal.invoice_id !== first.invoice_id && renewal.payment_id !== first.payment_id &&
      renewal.amount_pence === offer.systemPence && renewal.refunded === false && Date.parse(renewal.period_end) === end * 1000,
    "expected exactly one paid renewal covering leap day");
    await advance(Date.parse("2028-02-29T12:00:00Z") / 1000);
    await access(true);
    await action("cancel", "cancelled");
    await settled("active", true, 2);
    await advance(end - 1);
    await access(true);
    await advance(end);
  }
  await settled("canceled", null, cohort === "december" ? 2 : 1);
  await access(false);
}

async function run(settings, authOnly, cohort, steps) {
  let browser;
  let step = 0;
  let reason = "browser or sign-in controls unavailable";
  try {
    if (!authOnly) {
      settings.dbUrl = process.env.REHEARSAL_SUPABASE_URL;
      settings.dbKey = process.env.REHEARSAL_SUPABASE_KEY;
      requireTest(/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(settings.dbUrl) && settings.dbKey,
        "sandbox Supabase origin and ledger read key required");
    }
    const accessSignIn = process.env.REHEARSAL_ACCESS_SIGN_IN === "1";
    const { chromium } = await import("playwright-core");
    browser = await chromium.launch({ headless: !accessSignIn,
      ...(process.env.REHEARSAL_CHROME ? { executablePath: process.env.REHEARSAL_CHROME } : {}),
    });
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-GB" });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(30000);
    await page.goto(`${settings.appUrl}/sign-in?next=/checkout/system`);
    if (accessSignIn) {
      console.log("Complete the sandbox access sign-in in this browser. The rehearsal waits for the app sign-in page.");
      reason = "sandbox access sign-in did not return to the app";
      await page.waitForURL(url => isRehearsalSignIn(url, settings.appUrl), { timeout: 180000 });
    }
    check(isRehearsalSignIn(new URL(page.url()), settings.appUrl), "browser did not reach the sandbox sign-in page");
    // Yearly and monthly, before and after signing in.
    const closedCheckout = async () => {
      reason = "closed checkout could not be confirmed";
      for (const path of ["/checkout/system", "/checkout/system?plan=family-month"]) {
        const checkout = await context.request.get(`${settings.appUrl}${path}`, { maxRedirects: 0 });
        requireTest(checkout.ok() && isClosedCheckoutPage(await checkout.text()), "sign-in-only rehearsal requires a closed checkout");
      }
    };
    if (authOnly) await closedCheckout();
    reason = "app sign-in controls unavailable";
    await page.locator("#adult-email").fill(settings.email);
    await page.locator('input[name="adult"]').check();
    await Promise.all([
      page.waitForURL(url => isRehearsalSignIn(url, settings.appUrl) && url.searchParams.get("sent") === "1"),
      page.getByRole("button", { name: "Email me a sign-in link", exact: true }).click(),
    ]);
    reason = "emailed credential or signed-in return could not be confirmed";
    if (authOnly === "code") {
      const code = (await signInCredential("Enter the one-time code from the email: ")).replace(/\s+/g, "");
      check(/^[0-9]{6,10}$/.test(code), "the sign-in code must have six to ten digits");
      const form = page.locator('form[data-sign-in-code][action="/auth/code"]');
      await form.locator("#sign-in-code").fill(code);
      await form.getByRole("button", { name: "Sign in with the code", exact: true }).click();
    } else {
      const link = new URL(await signInCredential("Paste the sign-in link from the email: "));
      check(link.origin === settings.appUrl && !link.username && !link.password, "sign-in link has a different origin");
      check(link.pathname === "/auth/callback", "sign-in link does not use the app callback");
      await page.goto(link.href);
    }
    await page.waitForURL(url => url.origin === settings.appUrl && url.pathname === "/checkout/system");
    const account = await context.request.get(`${settings.appUrl}/sign-in`, { maxRedirects: 0 });
    check(account.ok() && (await account.text()).includes('action="/auth/sign-out"'), "signed-in account was not confirmed");
    report("PASS", steps[step++], `email ${authOnly === "code" ? "code" : "link"} authenticated the sandbox account`);
    if (authOnly) {
      await closedCheckout();
      console.log("Closed wording found. Payment blocking has not been verified.");
      while (step < steps.length) report("SKIP", steps[step++], "sign-in-only rehearsal");
      return;
    }

    if (cohort) {
      reason = "test clock journey failed";
      await clockJourney(page, context.request, settings, cohort);
      report("PASS", steps[step++], {
        december: "UK midnight, cancel and undo, one renewal, 29 February access and expiry",
        midnight: "UK midnight start, cancel and expiry without renewal",
        january: "failed renewal, end now, void and closed access",
      }[cohort]);
      return;
    }

    reason = "checkout controls or Stripe payment fields unavailable; confirm selectors on the first hosted run";
    check(await page.locator("[data-standing]").count() === 0,
      "this address already has a purchase or refund; use a new address");
    const before = await accountExport(context.request, settings);
    requireTest([before.purchases, before.payments, before.refunds, before.subscriptions].every(rows => rows.length === 0),
      "use a fresh sandbox account with no billing history");
    const unpaidReturnUrl = `${settings.appUrl}/library?checkout=returned`;
    const unpaidReturn = await page.goto(unpaidReturnUrl);
    check(unpaidReturn?.ok() && page.url() === unpaidReturnUrl, "the unpaid return page did not load");
    check(await page.locator("[data-member-home]").count() === 0, "a return marker alone opened the member library");
    await page.goto(`${settings.appUrl}/checkout/system`);
    requireTest(isTestCheckoutPage(await page.locator("body").innerText()), "checkout lacks the test-mode line");
    // The buyer's express request to start straight away: required before checkout continues (CCR 2013 reg 36).
    const start = page.locator("[data-start-now]");
    const wording = await start.inputValue();
    await start.check();
    await Promise.all([
      page.waitForURL(url => url.origin !== settings.appUrl),
      page.getByRole("button", { name: "Continue to test checkout", exact: true }).click(),
    ]);
    const sessionId = isTestStripeCheckout(page.url());
    requireTest(sessionId, "payment page is not a test Stripe checkout");
    // No form input until all four test-mode checks, including this fresh lookup, pass.
    const open = await stripeSession(sessionId, settings.key);
    requireTest(open.status === "open", "Stripe session is not open");
    // An annual Family subscription: Stripe's own page must show the renewal summary before anything is paid.
    requireTest(open.amount_total === offer.systemPence && open.currency === "gbp", "unexpected checkout price");
    const startRequestedAt = await recordedStart(settings, open.client_reference_id, wording);
    check((await page.locator("body").innerText()).includes(`It renews automatically at ${gbpPence(offer.systemPence)} a year, 365 days after the day you pay`),
      "Stripe's page did not show the renewal summary");
    const form = await stripePaymentForm(page);
    requireTest(isTestStripeCheckout(page.url()) === sessionId, "the Stripe test session changed before card entry");
    await stripeField(form, "Email", "email").fill("keepwise-checkout@example.com");
    await stripeField(form, "Card number", "cardNumber").fill("4242 4242 4242 4242");
    await stripeField(form, "Expiry (MM/YY)", "cardExpiry").fill(`12${String(new Date().getUTCFullYear() + 2).slice(-2)}`);
    await stripeField(form, "Security code", "cardCvc").fill("123");
    await stripeField(form, "Name on card", "billingName").fill("Rehearsal Adult");
    await stripeField(form, "Country/Territory", "billingCountry").selectOption("GB");
    const postal = stripeField(form, "Postal code", "billingPostalCode");
    if (await postal.isVisible()) await postal.fill("SW1A 1AA");
    const pay = form.getByRole("button", { name: "Pay", exact: true });
    const submit = await pay.isVisible() ? pay : form.locator('button[type="submit"]');
    requireTest(isTestStripeCheckout(page.url()) === sessionId, "the Stripe test session changed before submitting payment");
    await submit.click();
    report("PASS", steps[step++], "test payment submitted");

    reason = "paid return or member home did not appear";
    await page.waitForURL(url => url.origin === settings.appUrl && url.pathname === "/library" && url.searchParams.get("checkout") === "returned",
      { timeout: 30000 });
    await pollMemberHome(page, settings.appUrl, true);
    const completed = await stripeSession(sessionId, settings.key);
    requireTest(completed.status === "complete" && completed.payment_status === "paid", "Stripe did not confirm payment");
    const paid = { ...completed, startRequestedAt, payment_intent: await sessionPayment(completed, settings.key) };
    requireTest(
      typeof paid.payment_intent === "string" && /^pi_[A-Za-z0-9]+$/.test(paid.payment_intent) &&
      paid.amount_total === open.amount_total && paid.client_reference_id === open.client_reference_id && paid.currency === "gbp",
      "Stripe did not confirm a completed GBP payment with a matching account reference");
    const end = await page.locator("[data-membership-end]").isVisible();
    const refundLink = await page.getByRole("link", { name: "Ask for a refund", exact: true }).isVisible();
    const memberRoute = `${settings.appUrl}/library/first-phone`;
    const paidGate = await page.goto(memberRoute);
    check(paidGate?.ok() && page.url() === memberRoute, "the paid account was refused a member page");
    await checkAccount(page, context.request, settings, paid, false);
    report("PASS", steps[step++], `paid receipt and member access verified; membership end ${end ? "shown" : "not shown"}; Ask for a refund link ${refundLink ? "shown" : "not shown"}`);

    reason = "refund request or membership removal failed";
    await membershipAction(context.request, settings.appUrl, { action: "refund", invoice: paid.invoice }, "refunded");
    await checkProviderRefund(page, settings, paid);
    await checkAccount(page, context.request, settings, paid, true);
    const library = await page.goto(`${settings.appUrl}/library`);
    check(library?.ok(), "library did not load after the refund");
    await pollMemberHome(page, settings.appUrl, false);
    check(await page.locator("[data-refund-help]").isVisible(), "the signed-in library did not acknowledge the refund");
    const refundedGate = await page.goto(memberRoute);
    check(refundedGate?.ok() && page.url() === `${settings.appUrl}/library`, "the refunded account could still open a member page");
    report("PASS", steps[step++], "account refund verified against Stripe, billing_payments, membership card, receipt, export and closed access");

    reason = "erasure controls or signed-out library could not be confirmed";
    const deletion = await page.goto(`${settings.appUrl}/account/delete`);
    check(deletion?.ok() && deletion.status() === 200 && page.url() === `${settings.appUrl}/account/delete`, "erasure page did not load");
    await page.locator('input[name="confirm"]').check();
    await Promise.all([
      page.waitForURL(url => url.href === `${settings.appUrl}/account/delete?state=done`),
      page.locator('form:has(input[name="confirm"]) button[type="submit"]').click(),
    ]);
    check(await page.getByRole("heading", { name: "Your account has been deleted", exact: true }).isVisible(),
      "erasure receipt missing");
    const signedOut = await page.goto(`${settings.appUrl}/library`);
    const exported = await context.request.get(`${settings.appUrl}/api/account/export`, { maxRedirects: 0 });
    const retained = await ledgerPayment(settings, paid.invoice);
    check(signedOut?.ok() && page.url() === `${settings.appUrl}/library` && exported.status() === 401 &&
      await page.locator("[data-member-home]").count() === 0 &&
      await page.getByRole("link", { name: "Sign in with your email", exact: true }).isVisible() &&
      retained.billing_subscriptions.user_id === null && retained.billing_subscriptions.auth_subject === null &&
      retained.payment_id === paid.payment_intent && retained.refunded === true && retained.amount_pence === paid.amount_total,
    "erasure did not close the account and retain only unlinked payment evidence");
    report("PASS", steps[step++], "erasure completed, signed out and financial record unlinked");
  } catch (error) {
    // Never print browser/API errors: they can contain URLs, cookies or credentials.
    if (error instanceof Refusal) {
      console.log(`REFUSED: ${error.message}`);
      process.exitCode = 2;
      report("SKIP", steps[step++], "test billing evidence refused");
    } else {
      report("FAIL", steps[step++], error instanceof Failure ? error.message : reason);
      process.exitCode = 1;
    }
    while (step < steps.length) report("SKIP", steps[step++], "an earlier required step did not pass");
  } finally {
    if (browser) await browser.close().catch(() => { process.exitCode ||= 1; });
    summary();
  }
}

export async function main(args = process.argv.slice(2)) {
  results.length = 0;
  const authOnly = args[0] === "--auth-only=link" ? "link" : args[0] === "--auth-only=code" ? "code" : null;
  const cohort = Object.keys(starts).find(name => args[0] === "--clock=" + name);
  const steps = cohort ? ["sign-in", cohort + " clock"] : checkoutSteps;
  if (args.length > 1 || (args.length === 1 && !authOnly && !cohort)) {
    console.error("Usage: npm run rehearse:hosted [-- --auth-only=link|--auth-only=code|--clock=december|--clock=midnight|--clock=january]");
    process.exitCode = 2;
    return;
  }
  const settings = rehearsalSettings(process.env, authOnly !== null);
  if (!settings.ok) {
    for (const reason of settings.reasons) console.log(`REFUSED: ${reason}`);
    for (const step of steps) report("SKIP", step, "settings refused");
    summary();
    process.exitCode = 2;
  } else {
    await run(settings, authOnly, cohort, steps);
  }
  const mode = process.env.VITEST ? "fake" : authOnly ? "sign-in" : "hosted-test";
  const dir = ".local-stack/hosted-rehearsal";
  const file = `${dir}/${mode}-${randomUUID()}.json`;
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(file, JSON.stringify({ mode, steps: results }, null, 2) + "\n", { flag: "wx", mode: 0o600 });
    console.log(`Redacted evidence: ${file}`);
    return file;
  } catch {
    console.error("Could not write rehearsal evidence");
    process.exitCode ||= 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
