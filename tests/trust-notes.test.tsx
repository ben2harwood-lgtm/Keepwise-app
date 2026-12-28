import React from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { icoRegistration, KeepAnswersNote } from "../components/TrustNotes";
import { LibraryLockedView } from "../components/LibraryLocked";
import { salesShown } from "../lib/release";
import HowItWorks from "../app/how-it-works/page";
import WhatYouGet from "../app/what-you-get/page";
import Home from "../app/page";
import Pricing from "../app/pricing/page";
import Privacy from "../app/privacy/page";
import Checkout from "../app/checkout/[tier]/page";
import { getCurrentUser } from "../lib/access";
import { claims } from "../lib/trust/claims-slim.generated.json";
import { configureTestSales } from "./setup/legal-sales";
import { addPendingClaims } from "./setup/pending-claims";
import { lintText } from "../lib/content-lint.mjs";

// These pages are imported before any company setting is stubbed, so the notice's own company name is still blank.
const registration = vi.hoisted(() => ({ icoRef: undefined as string | undefined, legalName: "TO BE CONFIRMED", icoFrom: "2026-01-01", icoUntil: "2099-12-31" }));
// Pages read an empty database here: no earlier checkout is open.
vi.mock("../lib/db", async () => { const { emptyDb } = await import("./helpers/empty-db"); return { getDb: () => emptyDb() }; });
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("../lib/company", () => ({ company: registration }));
vi.mock("../lib/access", async original => ({
  ...await original<typeof import("../lib/access")>(), getCurrentUser: vi.fn(async () => null),
}));
vi.mock("../lib/auth/session", () => ({
  getAdultSession: async () => ({ status: "authenticated", user: { id: "adult" } }),
}));
vi.mock("../lib/legal", async original => ({
  ...await original<typeof import("../lib/legal")>(), canSell: () => true,
}));

addPendingClaims(claims);
const original = claims.slice();
const stripe = "Payments are handled by Stripe. We never see or store your card number.";
const renewal = "Your plan renews automatically unless you cancel in your account.";
const refund = "You can ask for a full refund within 14 days of each payment.";
const ico = "Registered with the ICO, reference";
const ads = "We do not show ads.";
const sale = "We do not sell your data.";
const phone = "The first-phone questions never ask for child names or screenshots.";
const device = "Your first-phone answers and plan stay on your device.";
const visits = "We use your internet address, the page you visit and the time to run the site.";
const account = "If you have an account, we keep your email address and sign-in details.";
const payments = "If you pay for membership, we keep a record of your payments.";
const privacy = async () => render(await Privacy());
const pricing = async () => render(await Pricing());
const checkout = async () => render(await Checkout({ params: Promise.resolve({ tier: "system" }) }));

function approve(...lines: string[]) {
  for (const wording of lines) {
    const i = claims.findIndex(c => c.owner === "KW-TRUST-B" && c.wording === wording);
    expect(i, wording).toBeGreaterThan(-1);
    claims[i] = Object.assign({}, claims[i], { status: "approved", approvedBy: "Ben", approvedOn: "2026-12-12" });
  }
  // The phone line also needs the claim it rests on.
  const base = claims.findIndex(c => c.id === "CLM-1227-024");
  if (lines.includes(phone)) claims[base] = Object.assign({}, claims[base], { status: "approved", approvedBy: "Ben", approvedOn: "2026-12-12" });
}

// Start every test from pending, so each one proves its own approval gate,
// whatever Ben has already approved in the register.
function pendAll() {
  claims.forEach((c, i) => {
    if (c.owner !== "KW-TRUST-B") return;
    const { approvedBy: _by, approvedOn: _on, ...rest } = c as typeof c & { approvedBy?: string; approvedOn?: string };
    claims[i] = Object.assign({}, rest, { status: "pending-ben" }) as typeof c;
  });
}

beforeEach(() => {
  pendAll();
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_PREVIEW", "");
  vi.stubEnv("BILLING_MODE", "off");
});
afterEach(() => {
  claims.splice(0, claims.length, ...original);
  registration.icoRef = undefined;
  vi.unstubAllEnvs();
});

it("shows a line Astra approved, and never one a Claude review approved", async () => {
  approve(device);
  const i = claims.findIndex(c => c.owner === "KW-TRUST-B" && c.wording === device);
  claims[i] = Object.assign({}, claims[i], { approvedBy: "Astra" });
  expect(await privacy()).toContain(device);
  claims[i] = Object.assign({}, claims[i], { approvedBy: "Claude" });
  expect(await privacy()).not.toContain(device);
});

it("keeps the new lines, registration and empty box out while awaiting Ben", async () => {
  configureTestSales();
  registration.icoRef = "ZB123456";
  const html = render(<Home />) + await pricing() + await privacy() + await checkout();
  for (const line of [stripe, renewal, refund, ico, ads, sale, phone, device, visits, account, payments, "Privacy at a glance"]) {
    expect(html).not.toContain(line);
  }
  const drafts = claims.filter(c => c.owner === "KW-TRUST-B");
  expect(drafts.some(c => c.wording === "FRM SYSTEMS LTD is registered in England and Wales.")).toBe(true);
});

it("links only a confirmed ICO reference, with no placeholder or empty link", async () => {
  approve(ico);
  for (const value of [undefined, "", " ", "to be confirmed", "X", "../other"]) {
    registration.icoRef = value;
    expect(await privacy()).not.toMatch(/Registered with the ICO|ESDWebPages/i);
  }
  registration.icoRef = "ZB123456";
  const html = await privacy();
  expect(html).toContain('href="https://ico.org.uk/ESDWebPages/Entry/ZB123456"');
  expect(html).toContain(ico + " ZB123456");
  expect(icoRegistration("ZB123457")).toBeNull();
  expect(render(icoRegistration("ZB123456")!)).toContain(ico + " ZB123456");
  // Another company's reference, or one out of date, never shows.
  expect(icoRegistration("ZB123456", "Another Company Ltd")).toBeNull();
  registration.icoUntil = "2026-01-02";
  try { expect(icoRegistration("ZB123456")).toBeNull(); } finally { registration.icoUntil = "2099-12-31"; }
});

it("requires Stripe configuration as well as approval and keeps the payment line alongside the actions", async () => {
  approve(stripe);
  expect(await pricing()).not.toContain(stripe);
  configureTestSales();
  expect(render(<Home />).split("data-buy-box")[1]).toContain(stripe);
  expect((await pricing()).split("data-offer")[1]).toContain(stripe);
  expect((await checkout()).split('action="/api/billing/checkout"')[1]).toContain(stripe);
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(render(<Home />) + await pricing()).not.toContain(stripe);
});

it("keeps renewal and refund together, links the terms and avoids repeating pricing disclosures", async () => {
  approve(renewal);
  expect(render(<Home />)).not.toContain(renewal);
  approve(refund);
  const box = render(<Home />).split("data-buy-box")[1];
  expect(box).toContain(renewal + " " + refund);
  expect(box).toContain('href="/terms#cancelling"');
  const card = (await pricing()).split("data-offer")[1];
  expect(card).toContain('href="/terms#cancelling"');
  expect(card.match(/14 days/g)).toHaveLength(1);
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  expect(render(<Home />)).not.toContain(refund);
});

it("gates each privacy line independently, following the release and the scope of CLM-001 and CLM-1227-024", async () => {
  vi.stubEnv("KEEPWISE_RELEASE", "r0");
  approve(visits, account, payments, phone, device, ads);
  const free = await privacy();
  expect(free.indexOf("Privacy at a glance")).toBeGreaterThan(free.indexOf("</h1>"));
  expect(free.indexOf("Privacy at a glance")).toBeLessThan(free.indexOf("When you visit"));
  for (const line of [visits, ads, phone, device]) expect(free).toContain(line);
  for (const line of [account, payments, sale]) expect(free).not.toContain(line);
  approve(sale);
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  expect(await privacy()).toContain(account);
  expect(await privacy()).not.toContain(payments);
  vi.mocked(getCurrentUser).mockResolvedValueOnce({
    id: "adult", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false,
  });
  const paid = await privacy();
  for (const line of [account, payments, sale]) expect(paid).toContain(line);
  for (const [id, line] of [["CLM-001", device], ["CLM-1227-024", phone]]) {
    const i = claims.findIndex(c => c.id === id);
    claims[i] = { ...claims[i], status: "withdrawn" };
    expect(await privacy()).not.toContain(line);
  }
});

it("only explains what the plan never saves alongside the corresponding question and both approvals", async () => {
  const storage = "We never save either in your first-phone plan.";
  approve(storage);
  expect(await privacy()).not.toContain(storage);
  approve(phone);
  expect(await privacy()).toContain(phone + " " + storage);
  const i = claims.findIndex(c => c.id === "CLM-1227-024");
  claims[i] = { ...claims[i], status: "withdrawn" };
  expect(await privacy()).not.toContain(storage);
});

it("does not reuse an approval on another surface, after expiry or without Ben", () => {
  approve(refund, renewal);
  const i = claims.findIndex(c => c.wording === refund);
  const approved = claims[i];
  for (const change of [{ surfaces: ["/pricing"] }, { approvedBy: "someone else" },
    { approvedOn: "2099-01-01" }, { endsOn: "2026-01-01" }, { status: "withdrawn" }]) {
    claims[i] = Object.assign({}, approved, change);
    expect(render(<Home />)).not.toContain(refund);
  }
});

it("keeps approved terms with the buy action and out of a pending purchase", () => {
  approve(refund, renewal);
  for (const page of [HowItWorks(), WhatYouGet(), <LibraryLockedView sales={salesShown()} email={null} />]) {
    const html = render(page);
    expect(html).toContain(refund);
    expect(html).toMatch(/data-kw-buy="true"[^>]*>Your plan renews/);
  }
  expect(render(<LibraryLockedView sales={salesShown()} email="adult@example.test" standing="pending" />)).not.toContain(refund);
});

it.each(["accredited", "Approved by", "CERTIFIED", "endorsed", "NCSC-approved", "<StripeLogo />", "<svg>", '<img src="ico.svg" />'])(
  "rejects %s in the plain-text trust components", text => {
    expect(lintText(text, { filePath: "components/TrustNotes.tsx" }).length).toBeGreaterThan(0);
  },
);

it("warns that answers can be lost unless they're kept, only once approved", async () => {
  const wording = "Leaving this page can clear answers you have not kept. To keep them, tick “Keep my answers on this device” first.";
  expect(render(<KeepAnswersNote />)).toBe("");
  approve(wording);
  expect(render(<KeepAnswersNote />)).toContain(wording);
});
