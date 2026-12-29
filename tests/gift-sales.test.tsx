/** Gift buying has its own switch. Memberships can be on sale while it is off, and nothing a gift holder needs depends on it. */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { stubSender } from "./helpers/sender-env";

const f = vi.hoisted(() => ({ gifts: false, approved: true, rpc: vi.fn(), from: vi.fn(), email: "a@example.test" }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "keepwise.test" }) }));
vi.mock("next/server", async original => ({ ...await original<typeof import("next/server")>(), after: vi.fn() }));
vi.mock("../lib/account-release.mjs", async original => ({ ...await original<typeof import("../lib/account-release.mjs")>(),
  SUBSCRIPTION_BILLING_READY: true, get GIFT_SALES_READY() { return f.gifts; } }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => f.approved }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => true, sellerDisclosure: "Fixture Seller Ltd" }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult", email: f.email } }) }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: f.rpc, from: f.from }) }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));
import GiftPage from "../app/gift/page";
import { adultTag } from "../lib/household/adult-tag";
import { POST } from "../app/api/billing/gift/route";
import { GIFT_DELIVERY, giftOffer } from "../lib/billing/gift";
import { paymentMethod, supplyLimits } from "../lib/legal";
import * as release from "../lib/account-release.mjs";
import { paymentsAvailable, giftSalesAvailable } from "../lib/billing/available";
import { prepareCheckout, startNowWording, type CheckoutIo } from "../lib/checkout";

const intent = "12345678-1234-4234-8234-123456789abc"; const HOST = "keepwise.test";
const post = async (body: string) => (await POST(new Request(`https://${HOST}/api/billing/gift`, { method: "POST", body: body.replace(/^action=(buy|redeem)&/, `action=$1&owner=${adultTag("adult")}&`),
  headers: { origin: `https://${HOST}`, host: HOST, "content-type": "application/x-www-form-urlencoded" } }))).headers.get("location");
const page = async () => renderToStaticMarkup(await GiftPage({ searchParams: Promise.resolve({}) }));
const buy = () => post(`action=buy&start_now=${startNowWording().version}`);

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse("2027-02-01T12:00:00Z"), toFake: ["Date"] });
  f.gifts = false; f.approved = true; f.email = "a@example.test";
  f.from.mockReset().mockReturnValue({ select: () => ({ eq: () => ({ single: async () => ({ data: { auth_subject: "subject" }, error: null }) }) }) });
  f.rpc.mockReset().mockImplementation(async (name: string) => name === "kws_gifts_for"
    ? { data: [{ intent, paid_at: "2027-01-20T09:00:00Z", amount_pence: 9900, refund_until: null, refundable: true }], error: null }
    : name === "kws_refund_gift" ? { data: { payment: "pi_1", amount: 9900 }, error: null } : { data: null, error: null });
  for (const [key, value] of Object.entries({ KEEPWISE_RELEASE: "r1", APP_URL: `https://${HOST}`, BILLING_MODE: "test", STRIPE_SECRET_KEY: "sk_test_fixture",
    STRIPE_PRICE_SYSTEM: "price_year", STRIPE_PRICE_GIFT: "price_gift", STRIPE_WEBHOOK_SECRET: `whsec_${"f".repeat(40)}` })) vi.stubEnv(key, value);
  stubSender();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ object: "refund", payment_intent: "pi_1", currency: "gbp", status: "pending", amount: 9900 })));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("the gift switch", () => {
  it("is off in the code", async () => {
    expect((await vi.importActual<typeof release>("../lib/account-release.mjs")).GIFT_SALES_READY).toBe(false);
  });

  it("keeps gifts off the page, the POST and checkout itself while memberships are on sale", async () => {
    expect(paymentsAvailable(HOST)).not.toBeNull();
    expect(giftSalesAvailable(HOST)).toBeNull();
    expect(await page()).not.toMatch(/value="buy"|Give a year for/);
    expect(await buy()).toBe("/gift?result=held");
    await expect(prepareCheckout("gift", { adult: vi.fn() } as unknown as CheckoutIo)).rejects.toThrow("checkout_denied");
    expect(f.rpc.mock.calls.every(([name]) => name === "kws_gifts_for")).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("still lets someone who holds a gift redeem it, get their code, cancel it and keep their record", async () => {
    const html = await page();
    for (const action of ["redeem", "confirm", "refund"]) expect(html).toContain(`value="${action}"`);
    expect(await post(`action=redeem&code=${"a".repeat(32)}&start_now=${startNowWording().version}`)).toBe("/library");
    expect(await post(`action=refund&intent=${intent}`)).toBe("/gift?result=refund");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await post(`action=issue&intent=${intent}&version=0`)).toBeNull(); // The code itself, not a redirect.
    expect(f.rpc).toHaveBeenCalledWith("kws_issue_gift", expect.objectContaining({ intent }));
  });

  it("says what is included, how to pay and how the code arrives before the order button", async () => {
    f.gifts = true;
    const html = await page();
    const order = html.indexOf('value="buy"');
    for (const part of [giftOffer(), GIFT_DELIVERY, paymentMethod, supplyLimits]) {
      expect(html).toContain(part);
      expect(html.indexOf(part)).toBeLessThan(order);
    }
    // Checkout itself is limited to cards for every tier.
    expect(paymentMethod).toContain("card payments only");
    expect(readFileSync("lib/billing/fulfilment.ts", "utf8")).toContain('"allowed_payment_method_types[0]": "card"');
  });

  it("opens the page and the POST together, only where payments are open", async () => {
    f.gifts = true;
    expect(await page()).toContain('value="buy"');
    await buy();
    expect(f.rpc.mock.calls.some(([name]) => name === "kwa8b_create_intent")).toBe(true);
    vi.stubEnv("NOTICES_SENDER", "");
    expect(await page()).not.toContain('value="buy"');
    expect(await buy()).toBe("/gift?result=held");
  });

  it("never lets a store-reviewer account buy a gift, review sign-in on or off (Q06 J01-16)", async () => {
    f.gifts = true; vi.stubEnv("REVIEWER_EXPIRED_EMAIL", "review-expired4821@keepwise.uk");
    for (const signIn of ["1", ""]) {
      vi.stubEnv("REVIEWER_SIGN_IN", signIn); f.email = "review-expired4821@keepwise.uk";
      expect(await buy()).toBe("/gift?result=held");
    }
    expect(f.rpc.mock.calls.some(([name]) => name === "kwa8b_create_intent")).toBe(false);
    f.email = "a@example.test"; await buy();
    expect(f.rpc.mock.calls.some(([name]) => name === "kwa8b_create_intent")).toBe(true);
  });

  it("takes no real money for a gift until its wording is approved", () => {
    f.gifts = true; f.approved = false;
    expect(giftSalesAvailable(HOST)).not.toBeNull();
    vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    expect(giftSalesAvailable(HOST)).toBeNull();
    f.approved = true;
    expect(giftSalesAvailable(HOST)).not.toBeNull();
  });
});
