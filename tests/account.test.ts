import { afterEach, describe, expect, it, vi } from "vitest";
import { refundEligible, type AccountPurchase } from "../lib/billing/account";
import { localBillingUrl } from "../lib/billing/local";
import { isLaunchPath } from "../lib/launch";
const purchase: AccountPurchase = { id: "intent", tier: "system", amount_pence: 7900, currency: "GBP",
  paid_at: "2026-11-01T12:00:00.000Z", period_end: "2027-11-01T12:00:00.000Z", refunded: false, session_id: null };
afterEach(() => vi.unstubAllEnvs());
describe("refund window from the captured purchase", () => {
  it("runs to the end of the 14th UK day (or next working day), denies future captures, refunds and the next millisecond", () => {
    // Paid Sunday 1 Nov 2026 at noon: the 14th day is Sunday 15 Nov, so it runs to the end of Monday 16 Nov (GMT).
    const paid = Date.parse(purchase.paid_at!); const end = Date.parse("2026-11-17T00:00:00Z");
    expect(refundEligible(purchase, paid + 14 * 86400000 + 6 * 3600000)).toBe(true);
    expect(refundEligible(purchase, end - 1)).toBe(true);
    expect(refundEligible(purchase, end)).toBe(false);
    expect(refundEligible(purchase, paid - 1)).toBe(false);
    expect(refundEligible({ ...purchase, refunded: true }, paid)).toBe(false);
    expect(refundEligible({ ...purchase, paid_at: null }, paid)).toBe(false);
  });
});
describe("explicit loopback synthetic billing", () => {
  it("requires development, explicit off mode, the stand-in key and exact loopback URL", () => {
    vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("LOCAL_BILLING", "1"); vi.stubEnv("BILLING_MODE", "off");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "local-stack-service-role-key"); vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:54321");
    expect(localBillingUrl()).toBe("http://127.0.0.1:54321");
    for (const [key, value] of [["NODE_ENV", "production"], ["BILLING_MODE", "live"], ["LOCAL_BILLING", ""],
      ["SUPABASE_SERVICE_ROLE_KEY", "real-key"], ["SUPABASE_URL", "https://example.test"], ["SUPABASE_URL", "http://127.0.0.1:54321/other"]]) {
      const previous = process.env[key]; vi.stubEnv(key, value); expect(localBillingUrl(), key).toBeNull(); vi.stubEnv(key, previous);
    }
  });
  it("allows exact account APIs and partner roots without opening held route families", () => {
    for (const path of ["/account", "/account/receipt", "/api/account/refund", "/api/account/membership", "/api/account/export", "/api/billing/local", "/checklist", "/sample", "/library/courses", "/library/practice"]) expect(isLaunchPath(path)).toBe(true);
    for (const path of ["/api/account/delete", "/api/billing/other", "/api/account/refund/anything", "/api/account/membership/x", "/account/admin", "/library/ai-safety", "/library/conversations", "/admin", "/checkout/stay-current"]) expect(isLaunchPath(path), path).toBe(false);
  });
});
