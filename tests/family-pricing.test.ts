import { expect, it, vi } from "vitest";
import { firstRenewalDate, keyInfo } from "../lib/checkout";
import { followingRenewal } from "../lib/notices/templates";
import { plans, expectedPence, isPlan } from "../lib/pricing";
import { annualComparison, annualSaving, paymentTerms, planPrices, plusBenefits } from "../lib/offer";
import { startNowWording, START_NOW_VERSIONS } from "../lib/checkout";
import register from "../content/claims/register.json";
import { safeReturnPath } from "../lib/auth/policy";
import { setupTestPrices } from "../scripts/hosted-rehearsal/stripe-test-setup.mjs";

const terms = [
  ["family-year", "KeepWise Family", 9900, "year", "family", "keepwise_yearly_9900"],
  ["family-month", "KeepWise Family", 1100, "month", "family", "keepwise_monthly_1100"],
  ["plus-year", "KeepWise Family Plus", 19900, "year", "plus", "keepwise_plus_yearly_19900"],
] as const;

it.each(terms)("prices %s identically on first payment and renewal", (id, name, pence, interval, tier, lookupKey) => {
  expect(plans[id]).toEqual({ name, pence, interval, tier, lookupKey });
  expect(expectedPence(id)).toBe(pence);
});

it("keeps the assembled public prices in the claims register", () => {
  const registered = register.claims.filter(claim => claim.status === "pending-ben" || claim.status === "approved").map(claim => claim.wording);
  expect(registered).toEqual(expect.arrayContaining([planPrices(), annualComparison, annualSaving, paymentTerms, ...plusBenefits]));
  vi.stubEnv("PLUS_ON_SALE", "1");
  try {
    expect(register.claims.find(claim => claim.id === "CLM-062")?.wording).toBe(planPrices());
  } finally { vi.unstubAllEnvs(); }
});

it("has six distinct, storable consent versions and keeps the original words for confirmations", () => {
  const versions = new Set<string>();
  for (const [plan, name, , interval] of terms) {
    for (const date of ["2026-12-31T23:00Z", "2027-01-01T00:00Z"]) {
      const { version, label } = startNowWording(new Date(date), plan);
      expect(version).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
      expect(label).toContain(`I choose ${name} for a ${interval}.`);
      expect(label.includes("does not apply")).toBe(date.startsWith("2026"));
      expect(START_NOW_VERSIONS[version]).toBe(label);
      versions.add(version);
    }
  }
  expect(versions.size).toBe(6);
  for (const old of ["2026-12-11.2", "2027-01-01.1"]) {
    expect(versions.has(old)).toBe(false);
    expect(START_NOW_VERSIONS[old]).toMatch(/^Please start my membership/);
  }
});

it("offers only the approved plans and preserves only known choices across sign-in", () => {
  expect(Object.keys(plans)).toEqual(terms.map(([id]) => id));
  for (const value of ["plus-month", "founding", "constructor", "__proto__", null]) expect(isPlan(value)).toBe(false);
  for (const id of ["family-month", "plus-year"]) {
    const path = `/checkout/system?plan=${id}`;
    expect(safeReturnPath(path)).toBe(path);
    expect(safeReturnPath(path + "&next=https://example.test")).toBe("/checkout/system");
  }
});

it("creates missing test prices, reuses them, and refuses a mismatched lookup or a live key", async () => {
  const prices = new Map();
  const fetcher = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    const key = new URL(url).searchParams.get("lookup_keys[]");
    if (init.method === "GET") return Response.json({ object: "list", has_more: false, data: prices.has(key) ? [prices.get(key)] : [] });
    expect(new URL(url).pathname).toBe("/v1/prices");
    const form = init.body as URLSearchParams;
    const [, name, amount, interval, tier, lookup] = terms[prices.size];
    expect(form.get("unit_amount")).toBe(String(amount));
    expect(form.get("lookup_key")).toBe(lookup);
    expect(form.get("recurring[interval]")).toBe(interval);
    expect(form.get("currency")).toBe("gbp");
    if (prices.size === 1) expect(form.get("product")).toBe("prod_family");
    else expect(form.get("product_data[name]")).toBe(name);
    const price = { object: "price", id: `price_${prices.size}`, active: true, livemode: false, lookup_key: lookup,
      type: "recurring", billing_scheme: "per_unit", transform_quantity: null,
      currency: "gbp", unit_amount: amount, recurring: { interval, interval_count: 1, usage_type: "licensed" },
      product: { id: `prod_${tier}`, name, active: true, livemode: false } };
    prices.set(lookup, price);
    return Response.json(price);
  });
  await expect(setupTestPrices("sk_live_fixture", fetcher)).rejects.toThrow("test key");
  expect(fetcher).not.toHaveBeenCalled();
  const result = await setupTestPrices("sk_test_fixture", fetcher);
  expect(result).toEqual({ "family-year": "price_0", "family-month": "price_1", "plus-year": "price_2" });
  expect(await setupTestPrices("sk_test_fixture", fetcher)).toEqual(result);
  expect(fetcher.mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(3);
  prices.get("keepwise_plus_yearly_19900").unit_amount = 9900;
  await expect(setupTestPrices("sk_test_fixture", fetcher)).rejects.toThrow("Check test price");
});

it.each([
  ["2027-01-31T12:00Z", "28 February 2027", "2027-03-31T12:00:00.000Z"],
  ["2028-01-31T12:00Z", "29 February 2028", "2028-03-31T12:00:00.000Z"],
  ["2027-03-15T23:30Z", "16 April 2027", "2027-05-15T23:30:00.000Z"],
  ["2027-10-15T23:30Z", "15 November 2027", "2027-12-15T23:30:00.000Z"],
  ["2027-08-30T23:30Z", "1 October 2027", "2027-10-30T23:30:00.000Z"],
])("monthly checkout and reminders use the same billing calendar for %s", (instant, first, second) => {
  const start = new Date(instant);
  expect(firstRenewalDate(start, "month")).toBe(first);
  const info = keyInfo(start, "family-month").join(" ");
  expect(info).toContain(first);
  expect(info).toContain("If a month is shorter, we use its last day");
  expect(info).not.toContain("before midnight tonight");
  expect(followingRenewal(followingRenewal(start, true), true, start).toISOString()).toBe(second);
});
