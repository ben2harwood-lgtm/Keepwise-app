import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { companyDisclosure, stubCompany } from "./helpers/company";
import { SiteHeader } from "../components/SiteHeader";

const verified = vi.hoisted(() => ({ value: true }));
vi.mock("../lib/privacy-verification", async (original) => ({
  ...await original<typeof import("../lib/privacy-verification")>(),
  verificationComplete: () => verified.value,
}));

vi.mock("react", async (original) => ({
  ...await original<typeof import("react")>(),
  useEffect: (effect: () => void) => effect(),
}));
vi.mock("../lib/auth/session", () => ({
  getAdultSession: async () => ({ status: "authenticated", user: { id: "adult", email: "adult@example.test" } }),
}));

const text = (html: string) => html.replace(/<[^>]*>/g, " ")
  .replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const fixture = () => {
  stubCompany();
  verified.value = true;
  vi.stubEnv("NEXT_PUBLIC_BRAND_NAME", "Fixture Brand");
};
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); });

describe("launch legal settings and copy", () => {
  it("fails closed for each missing seller detail and placeholder email", async () => {
    for (const setting of ["NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER", "NEXT_PUBLIC_REGISTERED_OFFICE",
      "NEXT_PUBLIC_LEGAL_ADDRESS", "NEXT_PUBLIC_SUPPORT_EMAIL"]) {
      fixture(); vi.stubEnv(setting, " ");
      const { legalReady, canSell } = await import("../lib/legal");
      expect(legalReady()).toBe(false); expect(canSell()).toBe(false);
      for (const path of ["../app/terms/page", "../app/privacy/page"]) {
        const Page = (await import(path)).default;
        const html = renderToStaticMarkup(Page());
        expect(html).toContain("Draft. These terms are not yet in force.");
        expect(html).toContain("to be confirmed");
      }
    }
    fixture(); vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "hello@example.com");
    expect((await import("../lib/legal")).canSell()).toBe(false);
  });

  it("renders the drafted sections with fixture settings and price substituted", async () => {
    fixture();
    vi.stubEnv("NEXT_PUBLIC_HOSTING_PROVIDER", "Fixture Hosting");
    vi.stubEnv("NEXT_PUBLIC_DATA_PROVIDER", "Fixture Data");
    vi.stubEnv("NEXT_PUBLIC_EMAIL_SENDER", "Fixture Mail");
    const { legalReady, canSell } = await import("../lib/legal");
    expect(legalReady()).toBe(true); expect(canSell()).toBe(true);
    const { gbp, pricing } = await import("../lib/pricing");
    const draft = readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8");
    for (const [path, start, end] of [
      ["../app/terms/page", "## Terms, in plain English", "## Privacy notice"],
      ["../app/privacy/page", "## Privacy notice, in plain English", "## Before this is published"],
    ]) {
      const Page = (await import(path)).default;
      const html = renderToStaticMarkup(Page());
      expect(html).not.toContain("Draft. These terms are not yet in force.");
      expect(text(html)).toContain(companyDisclosure);
      let expected = draft.split(start)[1].split(end)[0]
        .replace(/\[TO CONFIRM AT BUILD:.*?\]/s, "").replace(/ \[Confirm.*?\]/gs, "")
        .split("**").join("").replace(/^-/gm, "");
      for (const [key, value] of Object.entries({
        // The drafts name the product Keepwise since 14 Nov (7786e97); the page still reads brand.name.
        "[NAME]": "Fixture Brand", "Keepwise": "Fixture Brand", "[LEGAL NAME]": "Fixture Seller Ltd", "[ADDRESS]": "1 Example Street, Test Town",
        "[COMPANY NUMBER]": "TEST0001", "[REGISTERED IN]": "Scotland", "[REGISTERED OFFICE]": "2 Example Lane, Test City",
        "[EMAIL]": "support@fixture.example", "[ICO NUMBER]": "FIXTURE-ICO", "[VAT LINE]": "Fixture VAT wording",
        "[HOSTING PROVIDER]": "Fixture Hosting", "[DATABASE AND SIGN-IN PROVIDER]": "Fixture Data",
        "[EMAIL SENDER]": "Fixture Mail", "£79": gbp(pricing.system), "£99": gbp(pricing.foundingRenewal),
      })) expected = expected.split(key).join(value);
      expect(text(html)).toContain(expected.replace(/\s+/g, " ").trim());
    }
  });

  it("defaults to England and Wales and Cloudflare, uses generic names for the other providers, and omits optional VAT without blocking readiness", async () => {
    fixture();
    vi.stubEnv("NEXT_PUBLIC_REGISTERED_IN", undefined);
    for (const key of ["NEXT_PUBLIC_VAT_LINE", "NEXT_PUBLIC_HOSTING_PROVIDER", "NEXT_PUBLIC_DATA_PROVIDER", "NEXT_PUBLIC_EMAIL_SENDER"]) vi.stubEnv(key, "");
    const { legal, canSell } = await import("../lib/legal");
    expect(canSell()).toBe(true); expect(legal.vatLine).toBe("");
    const Page = (await import("../app/privacy/page")).default;
    const html = text(renderToStaticMarkup(Page()));
    expect(html).toContain("registered in England and Wales under company number TEST0001");
    expect(html).not.toContain("VAT");
    for (const name of ["Cloudflare", "our database and sign-in provider", "our email sender"]) expect(html).toContain(name);
    expect(html).not.toMatch(/visits|counted|TO CONFIRM|\[Confirm/);
  });

  it("has a section written for children, linkable at #children, that matches what the course and guides do", async () => {
    fixture();
    const Page = (await import("../app/privacy/page")).default;
    const html = renderToStaticMarkup(Page());
    expect(html).toContain('id="children"');
    const kids = text(html.split('id="children"')[1].split("</section>")[0]);
    for (const phrase of ["without an account", "We don't save them or send them anywhere", "Forget progress on this device",
      "Cloudflare", "same rights over your information", "Childline for free on 0800 1111"]) expect(kids).toContain(phrase);
    expect(text(html)).not.toContain("is for adults. We do not knowingly collect");
    expect(kids).toContain("You can leave the certificate blank"); expect(text(html)).not.toMatch(/never ask for/);
  });

  it("keeps the notice in draft, and marks retention and transfers provisional, until the provider checks are done", async () => {
    fixture(); verified.value = false;
    const Page = (await import("../app/privacy/page")).default;
    const html = text(renderToStaticMarkup(Page()));
    expect(html).toContain("Draft. These terms are not yet in force.");
    expect(html).toContain("provisional until we have checked them with each provider");
    expect(html.match(/Provisional until checked:/g)).toHaveLength(2);
    verified.value = true; vi.resetModules();
    const checked = text(renderToStaticMarkup((await import("../app/privacy/page")).default()));
    expect(checked).not.toMatch(/Draft\.|[Pp]rovisional/);
  });

  it("keeps the privacy notice in draft while the ICO number alone is missing", async () => {
    fixture(); verified.value = true; vi.stubEnv("NEXT_PUBLIC_ICO_NUMBER", "");
    const html = text(renderToStaticMarkup((await import("../app/privacy/page")).default()));
    expect(html).toContain("Draft. These terms are not yet in force."); expect(html).not.toMatch(/[Pp]rovisional/);
  });

  async function checkout() {
    // Keep the seller checks independent of the New Year's Eve checkout pause.
    vi.useFakeTimers({ now: Date.parse("2026-12-13T12:00:00Z"), toFake: ["Date"] });
    vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_" + "f".repeat(40));
    vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_fixture");
    const Page = (await import("../app/checkout/[tier]/page")).default;
    return renderToStaticMarkup(await Page({ params: Promise.resolve({ tier: "system" }) }));
  }

  it.each(["NEXT_PUBLIC_LEGAL_NAME", "NEXT_PUBLIC_COMPANY_NUMBER", "NEXT_PUBLIC_REGISTERED_OFFICE"])(
    "hides the payment form even with test credentials when %s is missing", async setting => {
      fixture(); vi.stubEnv(setting, "");
      expect(await checkout()).not.toContain("<form");
    });

  it("shows the company details before the checkout form", async () => {
    fixture();
    const html = await checkout();
    expect(html).toContain('action="/api/billing/checkout"');
    expect(text(html.split("<form")[0])).toContain(`Seller: ${companyDisclosure}`);
  });
});

it("renders one native phone menu containing every shared launch link", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  const menu = html.match(/<details.*?<\/details>/s)?.[0] ?? "";
  expect(menu).toContain("<summary>Menu</summary>");
  for (const label of ["Home", "Pricing", "Library", "Free checklist", "Your account", "Emergency", "Start your check"]) expect(menu).toContain(`>${label}</a>`);
  expect(html.match(/<nav /g)).toHaveLength(1);
});

it("analytics touches no storage, network or third-party script when the event route is off", async () => {
  vi.stubEnv("NEXT_PUBLIC_PLAUSIBLE_DOMAIN", "fixture.example");
  const storage = { getItem: vi.fn(), setItem: vi.fn() };
  const fetch = vi.fn();
  vi.stubGlobal("sessionStorage", storage); vi.stubGlobal("fetch", fetch);
  const { isLaunchPath } = await import("../lib/launch");
  expect(isLaunchPath("/api/events")).toBe(false);
  const { Analytics } = await import("../components/Analytics");
  expect(Analytics()).toBeNull();
  expect(storage.getItem).not.toHaveBeenCalled(); expect(storage.setItem).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
});


it("keeps build notes off the public pages and lists the launch conditions the wording depends on", async () => {
  const Terms = (await import("../app/terms/page")).default;
  const Privacy = (await import("../app/privacy/page")).default;
  for (const html of [Terms(), Privacy()].map(page => text(renderToStaticMarkup(page)))) {
    expect(html).not.toMatch(/local candidate|rehearsal|not automated/i);
  }
  const draft = readFileSync("docs/launch/KW-D2_TERMS_PRIVACY_REFUND_DRAFT.md", "utf8");
  expect(draft).toContain("MEMBERSHIP_ACCESS_DAYS=365");
  expect(draft).toContain("(`/account/delete`) is not on the launch list");
});
