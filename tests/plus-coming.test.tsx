import { createHash } from "node:crypto";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PricingPage from "../app/pricing/page";
import { POST } from "../app/api/billing/checkout/route";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { offer } from "../lib/offer";
import { startNowWording } from "../lib/checkout";
import { checkRenderedClaims } from "../scripts/gate/rendered-claims.mjs";
import { PlusForm } from "../app/pricing/PlusInterest";
import { registerInterest, withdrawInterest } from "../app/pricing/plus-actions";
import { plusCopy, sendAvailability, withdrawalCopy } from "../lib/plus-interest";
import { getDb } from "../lib/db";

vi.mock("../lib/access", () => ({ getCurrentUser: async () => null }));
const page = async () => renderToStaticMarkup(await PricingPage());
const original = claims.slice();
function simulateApproval() {
  claims.forEach((claim, i) => {
    if (claim.owner === "KW-PLUS-C1") claims[i] = {
      ...claim, status: "approved", approvedBy: "Ben", approvedOn: new Date().toISOString().slice(0, 10),
    } as typeof claim;
  });
}
beforeEach(() => {
  vi.stubEnv("APP_URL", "https://example.test");
  vi.stubEnv("PLUS_IN_DEVELOPMENT", "1");
});
afterEach(() => {
  claims.splice(0, claims.length, ...original);
  vi.unstubAllEnvs();
});

it("requires the runtime flag, two-tier pricing and approval of every line", async () => {
  simulateApproval();
  vi.stubEnv("PLUS_IN_DEVELOPMENT", undefined);
  expect(await page()).not.toContain("Family Plus");
  vi.stubEnv("PLUS_IN_DEVELOPMENT", "1");
  vi.stubEnv("PRICING_VARIANT", "family-only");
  expect(await page()).not.toContain("Family Plus");
  vi.stubEnv("PRICING_VARIANT", "two-tier");
  for (const claim of claims.filter(c => c.owner === "KW-PLUS-C1" && c.surfaces.includes("/pricing"))) {
    claim.status = "pending-ben";
    expect(await page(), claim.id).not.toContain("Family Plus");
    claim.status = "approved";
  }
});

it("separates the two proposed features from the fixed Family list and both checkout links", async () => {
  simulateApproval();
  const html = await page();
  expect(html).toContain("Family Plus: in development");
  const [cards, panel] = html.split('<section aria-labelledby="plus-heading"');
  for (const line of offer.youGet.slice(1)) expect(cards.replace(/&#x27;/g, "'")).toContain(line);
  expect(cards).toContain("Buying Family does not give you a Family Plus membership.");
  expect(cards.match(/href="\/checkout\//g)).toHaveLength(2);
  expect(panel).toContain('<h2 id="plus-heading">Family Plus: in development</h2>');
  expect(panel).toContain("We are building this. It is not available yet, may change and may not be released.");
  expect(panel).toContain("Planned price £199 a year, annual only. This may change before launch.");
  const body = panel.split("</section>")[0];
  expect(body).toContain("We’re considering these features for Family Plus.");
  expect(body.match(/<li>.*?<\/li>/g)).toEqual([
    "<li>A family Circle where adults in different households can agree to share selected tasks.</li>",
    "<li>App cards showing sources and when the information was last checked.</li>",
  ]);
  expect(body).not.toMatch(/\b(soon|guaranteed?|always|protects|worth|save|founding|safe|protected)\b|checkout|plus-year|<input|<form/i);
  expect(body).toContain("I am 18 or over");
  expect(checkRenderedClaims("/pricing", html.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
});

it("disables a direct Plus checkout even when development and sale settings conflict", async () => {
  simulateApproval();
  for (const sale of [undefined, "1"]) {
    vi.stubEnv("PLUS_ON_SALE", sale);
    const response = await POST(new Request("https://example.test/api/billing/checkout", {
      method: "POST", headers: { origin: "https://example.test" },
      body: new URLSearchParams({ tier: "system", plan: "plus-year", start_now: startNowWording(new Date(), "plus-year").version }),
    }));
    expect(response.status).toBe(400);
    expect(await response.text()).toBe("Invalid checkout");
    expect(await page()).not.toContain("plan=plus-year");
  }
});

vi.mock("next/headers", () => ({ headers: async () => new Headers({ origin: "https://example.test" }) }));
vi.mock("../lib/db", () => ({ getDb: vi.fn() }));
const rpc = vi.fn();
beforeEach(() => {
  vi.mocked(getDb).mockReturnValue({ rpc } as unknown as ReturnType<typeof getDb>);
  vi.stubEnv("NOTICES_SENDER", "outbox");
  vi.stubEnv("NOTICES_FROM", "test@example.test");
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
});

it("labels both required fields and starts without consent or a prefilled address", () => {
  const html = renderToStaticMarkup(<PlusForm copy={plusCopy} onSubmit={vi.fn()} busy={false} />);
  expect(html).toContain('for="plus-email"');
  expect(html).toMatch(/<input[^>]*id="plus-email"[^>]*type="email"[^>]*required=""/);
  expect(html).toContain('for="plus-consent"');
  expect(html).toMatch(/<input[^>]*id="plus-consent"[^>]*type="checkbox"[^>]*required=""/);
  const consent = "If Family Plus launches, I’d like KeepWise to email me once about it. This does not sign me up for other emails.";
  expect(html).toContain(`value="${consent}"`);
  expect(html).toContain(`/> ${consent}</label>`);
  expect(html).not.toMatch(/ checked=|@|checkout|\b(soon|guaranteed?|always|protects|worth|save|founding)\b/i);
});

it("enforces the panel gate, origin, adult declaration, exact opt-in and a single mailbox server-side", async () => {
  simulateApproval();
  const form = new FormData();
  form.set("email", "parent@example.test");
  expect(await registerInterest(form)).toBeNull();
  form.set("consent", plusCopy.consent);
  expect(await registerInterest(form)).toBeNull();
  form.set("adult", plusCopy.adult);
  form.delete("consent");
  expect(await registerInterest(form)).toBeNull();
  form.set("consent", "yes");
  expect(await registerInterest(form)).toBeNull();
  form.set("consent", plusCopy.consent);
  form.set("email", "a@example.test,b@example.test");
  expect(await registerInterest(form)).toBeNull();
  form.set("email", "parent@example.test");
  vi.stubEnv("APP_URL", "https://different.test");
  expect(await registerInterest(form)).toBeNull();
  vi.stubEnv("APP_URL", "https://example.test");
  vi.stubEnv("PLUS_IN_DEVELOPMENT", undefined);
  expect(await registerInterest(form)).toBeNull();
  vi.stubEnv("PLUS_IN_DEVELOPMENT", "1");
  claims.find(c => c.id === "CLM-788")!.status = "pending-ben";
  expect(await registerInterest(form)).toBeNull();
  expect(rpc).not.toHaveBeenCalled();
});

it("stores the approved words and sender, then honours one-click withdrawal even after hiding the panel", async () => {
  simulateApproval();
  const form = new FormData();
  form.set("email", "Parent@example.test");
  form.set("adult", plusCopy.adult);
  form.set("consent", plusCopy.consent);
  const token = await registerInterest(form);
  expect(token).toMatch(/^[a-f0-9]{64}$/);
  const digest = createHash("sha256").update(token!).digest("hex");
  expect(rpc).toHaveBeenCalledWith("kw_plus_register", {
    address: "parent@example.test", consent: plusCopy.consent, sender: "test@example.test", receipt: digest,
  });
  vi.stubEnv("PLUS_IN_DEVELOPMENT", undefined);
  expect(await withdrawInterest("bad")).toBe(false);
  expect(await withdrawInterest(token!)).toBe(true);
  expect(rpc).toHaveBeenLastCalledWith("kw_plus_withdraw", { receipt: digest });
  expect(rpc).toHaveBeenCalledTimes(2);
});

it("never claims or sends during development or a simulated release without approved email copy", async () => {
  simulateApproval();
  const send = vi.fn().mockResolvedValue({ id: "fixture" });
  const sender = { name: "outbox" as const, send };
  await expect(sendAvailability(getDb()!, sender)).rejects.toThrow("plus_availability_disabled");
  expect(rpc).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  vi.stubEnv("PLUS_IN_DEVELOPMENT", undefined);
  vi.stubEnv("PLUS_ON_SALE", "1");
  rpc.mockResolvedValue({ data: [{ id: "notice", email: "parent@example.test" }] });
  await expect(sendAvailability(getDb()!, sender)).rejects.toThrow("plus_availability_disabled");
  expect(rpc).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it("keeps the panel and withdrawal copy hidden while the revised error is pending", async () => {
  expect(plusCopy.receipt).toBe("Interest registered. Bookmark this link and keep it private. Anyone with it can withdraw the request until we start preparing the email.");
  expect(plusCopy.error).toBe("We couldn’t confirm whether your Family Plus email request was saved or withdrawn.");
  expect(claims.filter(c => ["CLM-794", "CLM-795", "CLM-806"].includes(c.id))).toEqual([]);
  simulateApproval();
  expect(withdrawalCopy()?.error).toBe(plusCopy.error);
  claims.find(c => c.id === "CLM-805")!.status = "pending-ben";
  expect(withdrawalCopy()).toBeNull();
  expect(await page()).not.toContain("Family Plus");
});

it("keeps the details but does not ask for an address without a configured sender", async () => {
  simulateApproval();
  vi.stubEnv("NOTICES_FROM", undefined);
  const html = await page();
  expect(html).toContain("Family Plus: in development");
  expect(html).not.toContain(plusCopy.adult);
});

it("cannot send a live notification under the current billing hold", async () => {
  simulateApproval();
  vi.stubEnv("PLUS_IN_DEVELOPMENT", undefined);
  vi.stubEnv("PLUS_ON_SALE", "1");
  vi.stubEnv("NOTICES_SENDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "re_fixture_only");
  vi.stubEnv("RESEND_WEBHOOK_SECRET", "whsec_" + "a".repeat(32));
  const send = vi.fn();
  await expect(sendAvailability(getDb()!, { name: "resend", send })).rejects.toThrow("plus_availability_disabled");
  expect(rpc).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});
