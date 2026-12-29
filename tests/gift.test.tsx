import { createHash } from "node:crypto";
import { stubSender } from "./helpers/sender-env";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import GiftPage from "../app/gift/page";
import { adultTag } from "../lib/household/adult-tag";
import { POST } from "../app/api/billing/gift/route";
import { GIFT_CANCEL_LAW, GIFT_CANCEL_SENT, GIFT_TERMS, giftDeadlines, giftRefunds } from "../lib/billing/gift";
import { giftContract } from "../lib/legal";
import { giftWordingReady } from "../lib/notices/wording";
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
  get SUBSCRIPTION_BILLING_READY() { return fixture.ready; }, GIFT_SALES_READY: true,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "keepwise.test" }) }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: vi.fn(async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult" } })) }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: fixture.rpc }) }));
vi.mock("../lib/legal", async original => ({ ...await original<typeof import("../lib/legal")>(), canSell: () => fixture.canSell, sellerDisclosure: "Fixture Seller Ltd, help@example.test" }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));

const intent = "12345678-1234-4234-8234-123456789abc";
const origin = "https://keepwise.test";
const post = (body: string, from = origin) => POST(new Request(origin + "/api/billing/gift", {
  method: "POST", body: body.replace(/^action=(buy|redeem)&/, `action=$1&owner=${adultTag("adult")}&`), headers: { origin: from, "content-type": "application/x-www-form-urlencoded" },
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
  it("keeps the page and every action closed while the switch and the payment settings are both off", async () => {
    fixture.ready = false; vi.stubEnv("BILLING_MODE", "off");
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

  it("closes only buying when the main switch goes off after gifts were sold (H03 J01-4)", async () => {
    fixture.ready = false; stubSender();
    fixture.rpc.mockResolvedValue({ data: [{ intent, paid_at: "2026-12-11T09:00Z", amount_pence: offer.giftPence, refund_until: "2027-12-30T00:00Z", refundable: true }], error: null });
    // Live settings: test keys are for rehearsing, which the switch doesn't close.
    vi.stubEnv("BILLING_MODE", "live"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Refund this unused gift"); expect(html).toContain('value="redeem"'); expect(html).not.toContain('value="buy"');
    const start = startNowWording().version;
    expect((await post(`action=buy&start_now=${start}`)).headers.get("location")).toBe("/gift?result=held");
    expect(fixture.rpc.mock.calls.every(([name]) => name === "kws_gifts_for")).toBe(true); expect(fetch).not.toHaveBeenCalled();
    fixture.rpc.mockResolvedValue({ data: null, error: null });
    expect((await post(`action=redeem&start_now=${start}&code=${"a".repeat(32)}`)).headers.get("location")).toBe("/library");
    expect(fixture.rpc).toHaveBeenLastCalledWith("kws_redeem_gift", expect.objectContaining({ adult: "adult", mode: "live" }));
    await post("action=refund&intent=" + intent); expect(fixture.rpc).toHaveBeenLastCalledWith("kws_refund_gift", expect.objectContaining({ intent }));
    // Signed out: the same words as before, with the way in.
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null } as never);
    const out = renderToStaticMarkup(await page()); expect(out).toContain("currently unavailable"); expect(out).toContain('href="/sign-in"'); expect(out).not.toContain("<form");
  });
  it("is marked for the adult it was drawn for (G02 J01-9)", async () => {
    expect(renderToStaticMarkup(await page())).toContain(`data-kw-adult="${adultTag("adult")}"`);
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
    vi.setSystemTime(new Date("2026-12-20T12:00Z")); stubSender();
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
    stubSender();
    const gift = { intent, paid_at: "2026-12-11T09:00Z", amount_pence: offer.giftPence,
      refund_until: "2026-12-30T00:00Z", refundable: true };
    fixture.rpc.mockResolvedValueOnce({ data: [gift], error: null });
    const locked = renderToStaticMarkup(await page());
    expect(locked).toContain("Give a year for £99");
    expect(locked).toContain(`<strong>${GIFT_TERMS}</strong>`);
    expect(locked.indexOf(GIFT_TERMS)).toBeLessThan(locked.indexOf("Continue to checkout for £99"));
    expect(locked).toContain("Gift locked");
    expect(locked).toContain("30 December 2026");
    expect(locked).toContain("Refund this unused gift");
    expect(locked).not.toMatch(/value="(issue|replace)"/);
    fixture.rpc.mockResolvedValueOnce({ data: [{ ...gift, refundable: false }], error: null });
    const open = renderToStaticMarkup(await page());
    expect(open).toContain("Download gift code");
    expect(open).not.toContain("Refund this unused gift");
  });

  it("holds a gift without a saved confirmation even after the ordinary payment window", async () => {
    fixture.rpc.mockResolvedValueOnce({ data: [{ intent, paid_at: "2026-12-11T09:00Z",
      amount_pence: 9900, refundable: true, refund_until: null }], error: null });
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Save gift confirmation");
    expect(html).toContain("Refund this unused gift");
    expect(html).not.toMatch(/1970|Invalid Date|value="(issue|replace)"/);
  });

  it("counts a late one-off correction from receipt even in 2027 and keeps the longer working-day promise", () => {
    const paid = new Date("2027-01-05T11:00Z");
    const late = giftDeadlines(paid, new Date("2027-01-23T14:00Z"));
    expect(late.statutory).toEqual(new Date("2027-02-07T00:00Z"));
    expect(late.promised).toEqual(new Date("2027-02-09T00:00Z"));
    expect(giftDeadlines(paid, paid).promised).toEqual(new Date("2027-01-20T00:00Z"));
    expect(giftDeadlines(paid, new Date("2028-01-06T14:00Z")).statutory).toEqual(new Date("2028-01-20T00:00Z"));
  });

  it("works out a release that is always a UK midnight, so the time shown is never early", () => {
    // Saved at odd seconds, across bank holidays, clock changes and late saves: every one is a UK midnight. (The database can only keep a later moment that has already passed, and an unlocked gift shows no time.)
    for (let day = 0; day < 800; day += 1) {
      const paid = new Date(Date.UTC(2026, 11, 20 + (day % 370), 15, 4, 50, 123));
      const { promised } = giftDeadlines(paid, new Date(paid.getTime() + day * 86_400_000 + 4_321));
      expect(promised.toLocaleTimeString("en-GB", { timeZone: "Europe/London" })).toBe("00:00:00");
      expect(promised.getTime() % 60_000).toBe(0);
    }
  });

  it("supplies the buyer a private, durable copy with both deadlines and no payment or code", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2027-01-23T14:00Z"));
    const form = "action=confirm&intent=" + intent;
    expect((await post(form + "&saved_at=2026-01-01")).status).toBe(400);
    expect((await post(form)).headers.get("location")).toContain("held");
    expect(fixture.rpc).toHaveBeenCalledTimes(1);
    fixture.rpc.mockResolvedValueOnce({ data: [{ intent, paid_at: "2027-01-05T11:00Z",
      amount_pence: 9900, refund_until: null, refundable: true }], error: null })
      .mockImplementationOnce(async (_, args) => ({ data: { copy: args.receipt }, error: null }));
    const response = await post(form);
    expect(response.headers.get("content-disposition")).toContain("attachment");
    expect(response.headers.get("cache-control")).toContain("no-store");
    const copy = await response.text();
    for (const phrase of ["Fixture Seller Ltd", intent, "£99", "365 days", "The gift doesn’t renew. Any existing subscription continues separately.",
      "8 February 2027", "9 February 2027", "Refund this unused gift", "I hereby give notice", "Complaints: if something is wrong"]) {
      expect(copy).toContain(phrase);
    }
    if (!giftWordingReady()) {
      for (const phrase of ["6 February 2027", "What the recipient gets: One membership for your household", "You need an up-to-date web browser"]) {
        expect(copy).toContain(phrase);
      }
    } else {
      // Approved gift wording (lib/notices/wording.ts GIFT): the file gives our own deadline, counted from the save, and says
      // when the law can give longer, never a statutory date it can't know. Each approved block appears whole, once, in order.
      expect(copy).not.toContain("6 February 2027");
      expect(copy).not.toContain("What the recipient gets:");
      const blocks = [giftContract().service, GIFT_TERMS, giftRefunds(), "Confirmation saved on 23 January 2027. All dates are UK dates.",
        "You can cancel and get all your money back until the end of 8 February 2027 (UK time). Our refund promise gives you at least 14 days after the date shown on this confirmation.",
        GIFT_CANCEL_LAW, GIFT_CANCEL_SENT, "The code stays locked until you tell us on your gift page that this file has arrived.", "Unless cancelled or refunded, the code is available from the start of 9 February 2027 at "];
      let at = -1;
      for (const block of blocks) {
        expect(copy.split(block), block.slice(0, 60)).toHaveLength(2);
        expect(copy.indexOf(block), block.slice(0, 60)).toBeGreaterThan(at);
        at = copy.indexOf(block);
      }
    }
    expect(fixture.rpc).toHaveBeenLastCalledWith("kws_gift_confirmation_downloaded", expect.objectContaining({
      buyer: "adult", mode: "test", intent, saved_at: "2027-01-23T14:00:00.000Z",
      release_at: "2027-02-09T00:00:00.000Z", receipt: copy,
    }));
    expect(fetch).not.toHaveBeenCalled();
  });

  it("takes the buyer's word that the file arrived as its own step", async () => {
    const saved = () => post("action=saved&day=2027-01-23&intent=" + intent);
    const held = { data: [{ intent, paid_at: "2027-01-05T11:00:00Z" }], error: null };
    fixture.rpc.mockResolvedValueOnce(held).mockResolvedValueOnce({ data: true, error: null });
    expect((await saved()).headers.get("location")).toBe("/gift");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_gift_confirmation_saved", { buyer: "adult", mode: "test", intent, day: "2027-01-23",
      late_release: "2027-02-09T00:00:00.000Z", late_note: null });
    fixture.rpc.mockResolvedValueOnce(held).mockResolvedValueOnce({ data: false, error: null }); // Nothing was downloaded that day.
    expect((await saved()).headers.get("location")).toBe("/gift?result=nofile");
    for (const day of ["", "&day=23-01-2027", "&day=2027-13-41"]) expect((await post("action=saved&intent=" + intent + day)).status).toBe(400);
    for (const version of ["", "&version=-1", "&version=x"]) expect((await post("action=replace&intent=" + intent + version)).status).toBe(400);
  });

  it("does not backdate availability when the first save follows the correction backstop", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2028-03-01T14:00Z"));
    fixture.rpc.mockResolvedValueOnce({ data: [{ intent, paid_at: "2027-01-05T11:00Z",
      amount_pence: 9900, refund_until: null, refundable: true }], error: null })
      .mockImplementationOnce(async (_, args) => ({ data: { copy: args.receipt }, error: null }));
    const copy = await (await post("action=confirm&intent=" + intent)).text();
    // Our 14 days after the file hold however old the purchase is (roll-80 Q05 J01-2).
    expect(copy).toContain("becomes available no earlier than the start of 16 March 2028");
    expect(fixture.rpc).toHaveBeenLastCalledWith("kws_gift_confirmation_downloaded", expect.objectContaining({ release_at: "2028-03-16T00:00:00.000Z" }));
  });

  it("gives a dated cancellation record even when the buyer cancelled before saving a copy", async () => {
    fixture.rpc.mockResolvedValueOnce({ data: [{ intent, paid_at: "2027-01-05T11:00Z", amount_pence: 9900,
      pending: true, refund_until: null }], error: null }).mockResolvedValueOnce({
      data: { copy: null, cancelled_at: "2027-01-07T18:00Z", refunded: false }, error: null,
    });
    const copy = await (await post("action=confirm&intent=" + intent)).text();
    expect(copy).toContain("You asked us to cancel this gift on 7 January 2027");
    expect(copy).not.toContain("has been refunded");
    expect(copy).not.toContain("available from");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("offers previously saved records even if seller configuration later becomes unavailable", async () => {
    fixture.canSell = false;
    fixture.rpc.mockResolvedValueOnce({ data: [{ intent, paid_at: "2027-01-05T11:00Z",
      amount_pence: 9900, refund_until: "2027-01-20T00:00Z" }], error: null })
      .mockResolvedValueOnce({ data: { copy: "Original gift confirmation" }, error: null });
    expect(await (await post("action=confirm&intent=" + intent)).text()).toBe("Original gift confirmation");
    expect(fixture.rpc).toHaveBeenLastCalledWith("kws_gift_confirmation_downloaded", expect.objectContaining({ receipt: null }));
  });

  it("requires the same origin, a verified adult and server-owned purchase details", async () => {
    expect((await post("action=refund&intent=" + intent, "https://elsewhere.test")).status).toBe(403);
    expect((await post("action=issue&version=2&intent=" + intent + "&buyer=other")).status).toBe(400);
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "absent", user: null });
    expect((await post("action=issue&version=2&intent=" + intent)).headers.get("location")).toContain("/sign-in");
    fixture.canSell = false;
    expect((await post("action=buy&start_now=" + startNowWording().version)).headers.get("location")).toContain("held");
    expect(fixture.rpc).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["issue", "replace"])("asks for a new emailed code before it will %s a gift code", async action => {
    vi.mocked(getAdultSession).mockResolvedValueOnce({ status: "authenticated", expiresAt: 0,
      signedInAt: Math.floor(Date.now() / 1000) - 3600, user: { id: "adult" } } as never);
    expect((await post(`action=${action}&intent=${intent}&version=2`)).headers.get("location")).toBe("/sign-in?reason=pay&next=%2Fgift");
    expect(fixture.rpc).not.toHaveBeenCalled();
  });

  it("downloads a random code privately and sends only its digest to the database in both directions", async () => {
    const download = await post("action=issue&version=2&intent=" + intent);
    expect(download.headers.get("cache-control")).toContain("no-store");
    expect(download.headers.get("content-disposition")).toContain("attachment");
    const code = (await download.text()).split("\n")[2];
    expect(code).toMatch(/^[a-f0-9]{4}(-[a-f0-9]{4}){7}$/);
    const digest = createHash("sha256").update(code.replace(/-/g, "")).digest("hex");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_issue_gift", { buyer: "adult", mode: "test", intent, digest, replacing: false, version: 2 });
    const wording = startNowWording().version;
    const redeem = () => post(`action=redeem&code=${code.toUpperCase()}&start_now=${wording}`);
    expect((await redeem()).headers.get("location")).toBe("/library");
    expect(fixture.rpc).toHaveBeenCalledWith("kws_redeem_gift", { adult: "adult", mode: "test", digest, wording });
    fixture.rpc.mockResolvedValueOnce({ error: {} });
    expect((await redeem()).headers.get("location")).toBe("/gift?result=invalid");
    fixture.rpc.mockResolvedValueOnce({ error: { message: "deletion_scheduled" } });
    expect((await redeem()).headers.get("location")).toBe("/gift?result=deletion");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("never sells to, or uses a code on, the adult who signed in after the page was opened (Astra roll-96 Q01 J01-2)", async () => {
    const raw = (body: string) => POST(new Request(origin + "/api/billing/gift", { method: "POST", body, headers: { origin, "content-type": "application/x-www-form-urlencoded" } }));
    const wording = startNowWording().version; const code = "ab".repeat(16);
    for (const owner of ["", adultTag("another")]) for (const action of ["buy", `redeem&code=${code}`]) {
      expect((await raw(`action=${action}&start_now=${wording}&owner=${owner}`)).headers.get("location")).toBe("/gift?result=held");
    }
    expect((await raw(`action=redeem&code=${code}&start_now=${wording}`)).status).toBe(400);
    expect(fixture.rpc).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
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
    expect(fixture.rpc).toHaveBeenCalledWith("kws_refund_gift", { buyer: "adult", intent, mode: "test", asked_at: expect.any(String) });
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url, init] of vi.mocked(fetch).mock.calls) {
      expect(url).toBe("https://api.stripe.com/v1/refunds");
      expect(new Headers(init?.headers).get("Idempotency-Key")).toBe("kws-gift-refund-pi_test");
      expect(new URLSearchParams(String(init?.body)).get("amount")).toBe(String(offer.giftPence));
    }
  });
});
