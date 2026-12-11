import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { STRIPE_API_VERSION } from "../../lib/billing/stripe-api-version.mjs";
import { rehearsalSettings, isClosedCheckoutPage, isRehearsalSignIn, isTestCheckoutPage, isTestStripeCheckout } from "./settings.mjs";

const steps = ["sign-in", "checkout", "paid home", "refund", "erasure"];
const counts = { PASS: 0, FAIL: 0, SKIP: 0 };
function report(result, step, reason) {
  counts[result]++;
  console.log(`${result} ${step} - ${reason}`);
}
function summary() {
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

async function stripeSession(id, key) {
  const response = await fetch(`https://api.stripe.com/v1/checkout/sessions/${id}`, {
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": STRIPE_API_VERSION },
    redirect: "error", signal: AbortSignal.timeout(30000),
  });
  check(response.ok, "Stripe session lookup failed");
  const session = await response.json();
  requireTest(session?.object === "checkout.session" && session.id === id && session.livemode === false, "Stripe session is not confirmed test mode");
  return session;
}

/**
 * The payment behind a completed checkout. A one-off (payment-mode) session names its PaymentIntent; a founding
 * subscription session has none (payment_intent is null) and is paid through the subscription's first invoice, so the
 * PaymentIntent is read from that invoice's payments (Stripe API 2026-10-28: invoice_payments). Read-only lookups.
 */
async function sessionPayment(session, key) {
  if (session.mode !== "subscription") return session.payment_intent;
  requireTest(session.payment_intent === null && typeof session.subscription === "string" && /^sub_[A-Za-z0-9]+$/.test(session.subscription),
    "Stripe did not confirm a subscription checkout");
  const get = async path => {
    const response = await fetch(`https://api.stripe.com/v1/${path}`, {
      headers: { Authorization: `Bearer ${key}`, "Stripe-Version": STRIPE_API_VERSION }, redirect: "error", signal: AbortSignal.timeout(30000),
    });
    check(response.ok, "Stripe subscription payment lookup failed");
    return response.json();
  };
  // The checkout's own first invoice, never the subscription's latest: once the founding renewal date is moved
  // (trial_end), a £0 update invoice becomes the latest one.
  requireTest(typeof session.invoice === "string" && /^in_[A-Za-z0-9]+$/.test(session.invoice), "Stripe did not name the checkout's first invoice");
  const subscription = await get(`subscriptions/${session.subscription}`);
  requireTest(subscription?.object === "subscription" && subscription.livemode === false, "Stripe subscription is not confirmed test mode");
  const payments = await get(`invoice_payments?invoice=${session.invoice}&limit=2`);
  const paidOnes = Array.isArray(payments?.data) ? payments.data.filter(p => p?.status === "paid") : [];
  requireTest(paidOnes.length === 1 && paidOnes[0].payment?.type === "payment_intent", "Stripe did not confirm one paid first invoice");
  return paidOnes[0].payment.payment_intent;
}

function matchesFullRefund(refund, paid) {
  return refund?.object === "refund" && typeof refund.id === "string" && /^re_[A-Za-z0-9]+$/.test(refund.id) &&
    (refund.livemode === undefined || refund.livemode === false) &&
    refund.payment_intent === paid.payment_intent && refund.amount === paid.amount_total && refund.currency === paid.currency;
}

async function checkReceipt(page, settings, paid, status) {
  const url = `${settings.appUrl}/account/receipt?purchase=${paid.client_reference_id}`;
  const receipt = await page.goto(url);
  check(receipt?.ok() && page.url() === url &&
    await page.getByRole("heading", { name: "Purchase receipt", exact: true }).isVisible() &&
    await page.getByText(`Account: ${settings.email.toLowerCase()}`, { exact: true }).isVisible() &&
    await page.getByText(`Reference: ${paid.client_reference_id}`, { exact: true }).isVisible() &&
    await page.getByText(`Household membership · £${paid.amount_total / 100} GBP`, { exact: true }).isVisible() &&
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

async function run(settings, authOnly) {
  let browser;
  let step = 0;
  let reason = "browser or sign-in controls unavailable";
  let sessionId;
  try {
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
    if (authOnly) {
      reason = "closed checkout could not be confirmed";
      const checkout = await context.request.get(`${settings.appUrl}/checkout/system`, { maxRedirects: 0 });
      requireTest(checkout.ok() && isClosedCheckoutPage(await checkout.text()), "sign-in-only rehearsal requires a closed checkout");
    }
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
      while (step < steps.length) report("SKIP", steps[step++], "sign-in-only rehearsal");
      return;
    }

    reason = "checkout controls or Stripe payment fields unavailable; confirm selectors on the first hosted run";
    check(await page.locator("[data-standing]").count() === 0,
      "this address already has a purchase or refund; use a new address");
    const unpaidReturnUrl = `${settings.appUrl}/library?checkout=returned`;
    const unpaidReturn = await page.goto(unpaidReturnUrl);
    check(unpaidReturn?.ok() && page.url() === unpaidReturnUrl, "the unpaid return page did not load");
    check(await page.locator("[data-member-home]").count() === 0, "a return marker alone opened the member library");
    await page.goto(`${settings.appUrl}/checkout/system`);
    requireTest(isTestCheckoutPage(await page.locator("body").innerText()), "checkout lacks the test-mode line");
    // The buyer's express request to start straight away: required before checkout continues (CCR 2013 reg 36).
    await page.locator("[data-start-now]").check();
    await Promise.all([
      page.waitForURL(url => url.origin !== settings.appUrl),
      page.getByRole("button", { name: "Continue to test checkout", exact: true }).click(),
    ]);
    sessionId = isTestStripeCheckout(page.url());
    requireTest(sessionId, "payment page is not a test Stripe checkout");
    // No form input until all four test-mode checks, including this fresh lookup, pass.
    const open = await stripeSession(sessionId, settings.key);
    requireTest(open.status === "open", "Stripe session is not open");
    // A founding subscription: Stripe's own page must show the renewal summary before anything is paid.
    if (open.mode === "subscription") {
      check((await page.locator("body").innerText()).includes("It renews automatically at £99 a year, 365 days after the day you pay"),
        "Stripe's page did not show the renewal summary");
    }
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
    const paid = { ...completed, payment_intent: completed.status === "complete" && completed.payment_status === "paid" ? await sessionPayment(completed, settings.key) : completed.payment_intent };
    requireTest(paid.status === "complete" && paid.payment_status === "paid" &&
      typeof paid.payment_intent === "string" && /^pi_[A-Za-z0-9]+$/.test(paid.payment_intent) &&
      typeof paid.client_reference_id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(paid.client_reference_id) &&
      Number.isSafeInteger(paid.amount_total) && paid.amount_total > 0 && paid.currency === "gbp",
      "Stripe did not confirm a completed GBP payment with a matching account reference");
    const end = await page.locator("[data-membership-end]").isVisible();
    const refundLink = await page.getByRole("link", { name: "Ask for a refund", exact: true }).isVisible();
    const memberRoute = `${settings.appUrl}/library/first-phone`;
    const paidGate = await page.goto(memberRoute);
    check(paidGate?.ok() && page.url() === memberRoute, "the paid account was refused a member page");
    await checkReceipt(page, settings, paid, "Paid");
    report("PASS", steps[step++], `paid receipt and member access verified; membership end ${end ? "shown" : "not shown"}; Ask for a refund link ${refundLink ? "shown" : "not shown"}`);

    reason = "refund request or membership removal failed";
    const refund = await fetch("https://api.stripe.com/v1/refunds", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
      headers: { Authorization: `Bearer ${settings.key}`, "Stripe-Version": STRIPE_API_VERSION,
        "Content-Type": "application/x-www-form-urlencoded",
        "Idempotency-Key": `kw-rehearsal-refund-${sessionId}` },
      body: new URLSearchParams({ payment_intent: paid.payment_intent }),
    });
    check(refund.ok, "Stripe refund request failed");
    const acknowledgement = await refund.json();
    check(matchesFullRefund(acknowledgement, paid) && ["pending", "succeeded"].includes(acknowledgement.status),
      "Stripe did not acknowledge a full refund for this payment");
    const library = await page.goto(`${settings.appUrl}/library`);
    check(library?.ok(), "library did not load after the refund");
    await pollMemberHome(page, settings.appUrl, false);
    check(await page.locator("[data-refund-help]").isVisible(), "the signed-in library did not acknowledge the refund");
    if (acknowledgement.status === "pending") {
      const final = await fetch(`https://api.stripe.com/v1/refunds/${acknowledgement.id}`, {
        headers: { Authorization: `Bearer ${settings.key}`, "Stripe-Version": STRIPE_API_VERSION },
        redirect: "error", signal: AbortSignal.timeout(30000),
      });
      check(final.ok, "Stripe refund confirmation lookup failed");
      const confirmed = await final.json();
      check(matchesFullRefund(confirmed, paid) && confirmed.id === acknowledgement.id && confirmed.status === "succeeded",
        "Stripe did not confirm the full refund succeeded");
    }
    const refundedGate = await page.goto(memberRoute);
    check(refundedGate?.ok() && page.url() === `${settings.appUrl}/library`, "the refunded account could still open a member page");
    await checkReceipt(page, settings, paid, "Refund confirmed");
    report("PASS", steps[step++], "full test refund, account receipt and closed member access verified");

    reason = "erasure controls or signed-out library could not be confirmed";
    const deletion = await page.goto(`${settings.appUrl}/account/delete`);
    if (deletion?.status() === 404) {
      report("SKIP", steps[step++], "not on this build");
    } else {
      check(deletion?.ok(), "erasure page did not load");
      await page.locator('input[name="confirm"]').check();
      await Promise.all([
        page.waitForURL(url => url.origin === settings.appUrl && url.searchParams.get("state") === "done"),
        page.locator('form:has(input[name="confirm"]) button[type="submit"]').click(),
      ]);
      await page.goto(`${settings.appUrl}/library`);
      check(await page.locator("[data-member-home]").count() === 0 &&
        await page.getByRole("link", { name: "Sign in with your email", exact: true }).isVisible(), "library still shows a signed-in account");
      report("PASS", steps[step++], "erasure completed and library is signed out");
    }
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

const args = process.argv.slice(2);
const authOnly = args[0] === "--auth-only=link" ? "link" : args[0] === "--auth-only=code" ? "code" : null;
if (args.length > 1 || (args.length === 1 && !authOnly)) {
  console.error("Usage: npm run rehearse:hosted [-- --auth-only=link|--auth-only=code]");
  process.exit(2);
}
const settings = rehearsalSettings(process.env, authOnly !== null);
if (!settings.ok) {
  for (const reason of settings.reasons) console.log(`REFUSED: ${reason}`);
  for (const step of steps) report("SKIP", step, "settings refused");
  summary();
  process.exitCode = 2;
} else {
  await run(settings, authOnly);
}
