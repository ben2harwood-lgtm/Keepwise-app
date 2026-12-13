import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GiftPage from "../app/gift/page";
import { POST } from "../app/api/billing/gift/route";
import { GIFT_TERMS } from "../lib/billing/gift";
import { offer } from "../lib/pricing";
import { startNowWording } from "../lib/checkout";
import { safeReturnPath } from "../lib/auth/policy";
import { isStoreAppBlockedPath } from "../lib/store-app";
import { isFreeSitePath } from "../lib/release";
import { isLaunchPath } from "../lib/launch";
import { getAdultSession } from "../lib/auth/session";

const fixture = vi.hoisted(() => ({ ready: false, rpc: vi.fn(), canSell: true }));
vi.mock("../lib/checkout", async original => ({
  ...await original<typeof import("../lib/checkout")>(),
  get SUBSCRIPTION_BILLING_READY() { return fixture.ready; },
}));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", user: { id: "adult" } })) }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: fixture.rpc }) }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => fixture.canSell }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));

const intent = "12345678-1234-4234-8234-123456789abc";
const origin = "https://keepwise.test";
const post = (body: string, from = origin) => POST(new Request(origin + "/api/billing/gift", {
  method: "POST", body, headers: { origin: from, "content-type": "application/x-www-form-urlencoded" },
}));
const page = () => GiftPage({ searchParams: Promise.resolve({}) });
beforeEach(() => {
  fixture.ready = true;
  fixture.canSell = true;
  fixture.rpc.mockReset().mockResolvedValue({ data: [], error: null });
  vi.stubEnv("APP_URL", origin);
  vi.stubEnv("BILLING_MODE", "test");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_system");
  vi.stubEnv("STRIPE_PRICE_GIFT", "price_gift");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("gift page and server actions", () => {
  it("keeps all gift actions closed, including test mode, until the billing gate passes", async () => {
    fixture.ready = false;
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Gift memberships are currently unavailable");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("/api/billing/gift");
    for (const action of ["buy", "issue", "replace", "redeem", "refund"]) {
      expect((await post("action=" + action)).status).toBe(404);
    }
    expect(getAdultSession).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(fixture.rpc).not.toHaveBeenCalled();
  });

  it("keeps exact web routes out of the free release and store apps and drops sign-in query data", () => {
    for (const path of ["/gift", "/api/billing/gift"]) {
      expect(isLaunchPath(path)).toBe(true);
      expect(isLaunchPath(path + "/extra")).toBe(false);
      expect(isFreeSitePath(path)).toBe(false);
      expect(isStoreAppBlockedPath(path)).toBe(true);
    }
    expect(safeReturnPath("/gift?code=private")).toBe("/gift");
  });

  it("shows separate unticked versioned requests and refuses stale or ambiguous terms", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T12:00Z"));
    const old = startNowWording().version;
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("legal right to cancel does not apply to that digital content");
    expect(html.split('type="checkbox"')).toHaveLength(3);
    expect(html).not.toContain("checked=");
    expect(html).toContain("No automatic renewal");
    expect((await post("action=buy")).status).toBe(400);
    expect((await post(`action=buy&start_now=${old}&start_now=${old}`)).status).toBe(400);
    vi.setSystemTime(new Date("2026-12-31T23:40Z"));
    expect((await post(`action=buy&start_now=${old}`)).headers.get("location")).toContain("changed");
    vi.setSystemTime(new Date("2027-01-01T12:00Z"));
    expect(renderToStaticMarkup(await page())).not.toContain("does not apply to that digital content");
    for (const action of ["buy", "redeem&code=1234"]) {
      expect((await post(`action=${action}&start_now=${old}`)).headers.get("location")).toContain("changed");
    }
    expect(fetch).not.toHaveBeenCalled();
    expect(fixture.rpc.mock.calls.every(([name]) => name === "kws_gifts_for")).toBe(true);
  });

  it("shows the lock before payment and offers only a refund until the deadline", async () => {
    const gift = { intent, paid_at: "2026-12-11T09:00Z", amount_pence: offer.giftPence,
      refund_until: "2026-12-30T00:00Z", refundable: true };
    fixture.rpc.mockResolvedValueOnce({ data: [gift], error: null });
    const locked = renderToStaticMarkup(await page());
    expect(locked).toContain("Give a year for £99");
    expect(locked).toContain(`<strong>${GIFT_TERMS}</strong>`);
    expect(locked.indexOf(GIFT_TERMS)).toBeLessThan(locked.indexOf("Continue to checkout for £99"));
    expect(locked).toContain("Gift locked");
    expect(locked).toContain("30/12/2026");
    expect(locked).toContain("Refund this unused gift");
    expect(locked).not.toMatch(/value="(issue|replace)"/);
    fixture.rpc.mockResolvedValueOnce({ data: [{ ...gift, refundable: false }], error: null });
    const open = renderToStaticMarkup(await page());
    expect(open).toContain("Download gift code");
    expect(open).not.toContain("Refund this unused gift");
  });

  it("requires the same origin, a verified adult and server-owned purchase details", async () => {
    expect((await post("action=refund&intent=" + intent, "https://elsewhere.test")).status).toBe(403);
    expect((await post("action=issue&intent=" + intent + "&buyer=other")).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    expect((await post("action=issue&intent=" + intent)).headers.get("location")).toContain("/sign-in");
    fixture.canSell = false;
    expect((await post("action=buy&start_now=" + startNowWording().version)).headers.get("location")).toContain("held");
    expect(fixture.rpc).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("downloads a random code privately and sends only its digest to the database in both directions", async () => {
    const download = await post("action=issue&intent=" + intent);
    expect(download.headers.get("cache-control")).toContain("no-store");
    expect(download.headers.get("content-disposition")).toContain("attachment");
    const code = (await download.text()).split("\n")[2];
    expect(code).toMatch(/^[a-f0-9]{4}(-[a-f0-9]{4}){7}$/);
    const digest = createHash("sha256").update(code.replace(/-/g, "")).digest("hex");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_issue_gift", { buyer: "adult", mode: "test", intent, digest, replacing: false });
    const wording = startNowWording().version;
    const redeem = () => post(`action=redeem&code=${code.toUpperCase()}&start_now=${wording}`);
    expect((await redeem()).headers.get("location")).toBe("/library");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_redeem_gift", { adult: "adult", mode: "test", digest, wording });
    fixture.rpc.mockResolvedValueOnce({ error: {} });
    expect((await redeem()).headers.get("location")).toBe("/gift?result=invalid");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reserves the refund first and retries a provider fault with the same full amount and key", async () => {
    const refund = () => post("action=refund&intent=" + intent);
    fixture.rpc.mockResolvedValueOnce({ error: {} });
    expect((await refund()).headers.get("location")).toContain("held");
    expect(fetch).not.toHaveBeenCalled();
    fixture.rpc.mockResolvedValue({ data: { payment: "pi_test", amount: offer.giftPence }, error: null });
    vi.mocked(fetch).mockRejectedValueOnce(Error("timeout")).mockResolvedValueOnce(Response.json({
      object: "refund", payment_intent: "pi_test", currency: "gbp", status: "pending", amount: offer.giftPence,
    }));
    expect((await refund()).headers.get("location")).toContain("held");
    expect((await refund()).headers.get("location")).toBe("/gift?result=refund");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_refund_gift", { buyer: "adult", intent, mode: "test" });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of vi.mocked(fetch).mock.calls) {
      expect(url).toBe("https://api.stripe.com/v1/refunds");
      expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("kws-gift-refund-pi_test");
      expect(new URLSearchParams(String(init?.body)).get("amount")).toBe(String(offer.giftPence));
    }
  });
});
