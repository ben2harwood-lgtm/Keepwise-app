import { describe, expect, it } from "vitest";
import { rehearsalSettings, isClosedCheckoutPage, isRehearsalSignIn, isTestCheckoutPage, isTestStripeCheckout } from "../scripts/hosted-rehearsal/settings.mjs";

const valid = {
  REHEARSAL_APP_URL: "https://rehearsal.example",
  REHEARSAL_EMAIL: "adult@example.invalid",
  REHEARSAL_STRIPE_TEST_KEY: "sk_test_MadeUp123",
};

describe("hosted rehearsal settings", () => {
  it("accepts a test key, adult email and HTTPS origin", () => {
    expect(rehearsalSettings(valid)).toEqual({ ok: true, appUrl: valid.REHEARSAL_APP_URL,
      email: valid.REHEARSAL_EMAIL, key: valid.REHEARSAL_STRIPE_TEST_KEY });
  });
  it("accepts sign-in-only settings without keeping a payment key", () => {
    const result = { ok: true, appUrl: valid.REHEARSAL_APP_URL, email: valid.REHEARSAL_EMAIL, key: "" };
    expect(rehearsalSettings({ ...valid, REHEARSAL_STRIPE_TEST_KEY: "" }, true)).toEqual(result);
    expect(rehearsalSettings(valid, true)).toEqual(result);
    expect(rehearsalSettings({ ...valid, REHEARSAL_EMAIL: "" }, true).ok).toBe(false);
  });
  it("refuses missing settings with plain reasons", () => {
    const result = rehearsalSettings({});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reasons).toHaveLength(3);
  });
  it.each(Object.keys(valid))("refuses missing %s", (setting) => {
    const result = rehearsalSettings({ ...valid, [setting]: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reasons.length).toBeGreaterThan(0);
  });
  it.each(["http://rehearsal.example", "https://rehearsal.example/path", "https://rehearsal.example?x=1",
    "https://rehearsal.example#x", "https://rehearsal.example?", "https://user@rehearsal.example",
    "https://rehearsal.example/a/..", "not a URL"])("refuses origin %s", (url) => {
    expect(rehearsalSettings({ ...valid, REHEARSAL_APP_URL: url }).ok).toBe(false);
  });
  it.each(["sk_live_MadeUp123", "rk_live_MadeUp123", "rk_test_MadeUp123", "sk_test_", "sk_test_bad-key", ""])(
    "refuses unsupported key without echoing it (%s)", (key) => {
      const result = rehearsalSettings({ ...valid, REHEARSAL_STRIPE_TEST_KEY: key });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reasons.length).toBeGreaterThan(0);
        if (key) expect(result.reasons.join(" ")).not.toContain(key);
      }
    });
  it.each([" ", "not-an-email"])("refuses invalid email %s", (email) => {
    expect(rehearsalSettings({ ...valid, REHEARSAL_EMAIL: email }).ok).toBe(false);
  });
});

describe("test billing evidence", () => {
  it("requires the closed-checkout message and no payment forms for the sign-in rehearsal", () => {
    const closed = "<h1 class=\"page-title\">KeepWise Family<!-- --> checkout</h1>Checkout is closed. We plan to offer membership, but you cannot buy it here yet.";
    expect(isClosedCheckoutPage(closed)).toBe(true);
    expect(isClosedCheckoutPage("Test mode. No real money is taken.")).toBe(false);
    for (const action of ["/api/billing/checkout", "/api/billing/local"]) {
      expect(isClosedCheckoutPage(`${closed}<form action="${action}">`)).toBe(false);
      expect(isClosedCheckoutPage(`${closed}<form method='post' action='${action}'>`)).toBe(false);
      expect(isClosedCheckoutPage(`${closed}<form action=https://rehearsal.example${action}>`)).toBe(false);
    }
    expect(isClosedCheckoutPage(`${closed}<a href='https://checkout.stripe.com/c/pay/cs_test_1'>Pay</a>`)).toBe(false);
    // The free terms carry the same sentence.
    expect(isClosedCheckoutPage(closed.replace(/<h1.*<\/h1>/, "<h1>Terms</h1>"))).toBe(false);
  });
  it("waits for the sandbox sign-in page and rejects an access portal or other return path", () => {
    const sandbox = valid.REHEARSAL_APP_URL;
    expect(isRehearsalSignIn(new URL(`${sandbox}/sign-in?next=%2Fcheckout%2Fsystem`), sandbox)).toBe(true);
    for (const page of [
      "https://access.example/sign-in?next=/checkout/system",
      `${sandbox}/sign-in?next=/library`,
      `${sandbox}/sign-in?next=/checkout/system&next=/library`,
      `${sandbox}/checkout/system`,
    ]) {
      expect(isRehearsalSignIn(new URL(page), sandbox)).toBe(false);
    }
  });

  it("requires the exact app test-mode words", () => {
    expect(isTestCheckoutPage("Test mode. No real money is taken.")).toBe(true);
    expect(isTestCheckoutPage("Continue to payment for your household membership.")).toBe(false);
    expect(isTestCheckoutPage("Test mode. No real money is taken")).toBe(false);
  });
  it("returns the test session ID", () => {
    expect(isTestStripeCheckout("https://checkout.stripe.com/c/pay/cs_test_MadeUp123#fixture")).toBe("cs_test_MadeUp123");
    expect(isTestStripeCheckout("https://checkout.stripe.com/g/pay/cs_test_MadeUp123#fixture")).toBe("cs_test_MadeUp123");
  });
  it.each(["https://checkout.stripe.com/c/pay/cs_live_MadeUp123",
    "https://other.example/c/pay/cs_test_MadeUp123", "http://checkout.stripe.com/c/pay/cs_test_MadeUp123",
    "https://checkout.stripe.com/?session=cs_test_MadeUp123", "https://checkout.stripe.com.evil.example/cs_test_MadeUp123",
    "https://checkout.stripe.com/help/cs_test_MadeUp123", "https://checkout.stripe.com/g/pay/cs_test_MadeUp123/extra",
    "https://user@checkout.stripe.com/cs_test_MadeUp123", "not a URL"])("refuses non-test Stripe URL %s", (url) => {
    expect(isTestStripeCheckout(url)).toBe(false);
  });
});
