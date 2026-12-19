/** KW-REFUND-REQ: the member's "Ask for a refund" email link. Fakes only, no network, no provider. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient } from "@supabase/supabase-js";

import { readFileSync } from "node:fs";
import { refundablePurchase, refundMailto } from "../lib/billing/refund";
import { RefundRequest } from "../components/RefundRequest";

const DAY = 86_400_000;
const NOW = Date.parse("2026-11-20T12:00:00.000Z");
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();
const REF = "11111111-2222-4333-8444-555555555555";
const member = { id: "a1", email: "adult@example.test", hasPaidPurchase: true, isCurrent: true, isAdmin: false };
const paid = (days: number, status = "paid") => ({ id: "p1", billing_intent_id: REF, status, purchased_at: ago(days) });

function dbWith(rows: unknown[]): SupabaseClient {
  const query = { eq: () => query, then: (done: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done) };
  return { from: () => ({ select: () => query }) } as unknown as SupabaseClient;
}

/** What the member home shows for these purchase rows: the same helper and component that /library uses. */
async function memberHome(rows: unknown[], email: string) {
  return renderToStaticMarkup(<RefundRequest purchase={await refundablePurchase(member, dbWith(rows), NOW)} email={email} />);
}

afterEach(() => { vi.useRealTimers(); });

describe("KW-REFUND-REQ ask for a refund", () => {
  it("the signed-in member's home on /library shows it, under the membership heading", () => {
    const src = readFileSync("app/library/page.tsx", "utf8");
    const home = src.slice(src.indexOf("async function MemberHome"), src.indexOf("function LibrarySection"));
    expect(home).toContain("const refund = await refundablePurchase(user);");
    expect(home).toContain("<RefundRequest purchase={refund} />");
  });

  it("a member sees the link within 14 days of paying", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    expect(await refundablePurchase(member, dbWith([paid(13)]), NOW)).toEqual({ reference: REF, paidAt: ago(13) });
    expect(await refundablePurchase(member, dbWith([paid(14)]), NOW)).not.toBeNull();
    const html = await memberHome([paid(3)], "help@keepwise.test");
    expect(html).toContain("data-refund-request");
    expect(html).toContain(">Ask for a refund</a>");
    expect(html).toContain('href="mailto:help@keepwise.test?subject=Refund%20request&amp;body=');
  });

  it("keeps the December refund prompt through the last promised UK day, including the bank holidays", async () => {
    const row = { ...paid(0), purchased_at: "2026-12-11T10:00:00Z" };
    const at = (time: string) => refundablePurchase(member, dbWith([row]), Date.parse(time));
    expect(await at("2026-12-26T12:00:00Z")).not.toBeNull();
    expect(await at("2026-12-29T23:59:59.999Z")).not.toBeNull();
    expect(await at("2026-12-30T00:00:00Z")).toBeNull();
  });

  it("closes at UK midnight after day 14, even when 14 elapsed days have already passed", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const lastDay = dbWith([paid(14.01)]);
    expect(await refundablePurchase(member, lastDay, NOW)).not.toBeNull();
    expect(await refundablePurchase(member, lastDay, Date.parse("2026-11-20T23:59:59.999Z"))).not.toBeNull();
    expect(await refundablePurchase(member, lastDay, Date.parse("2026-11-21T00:00:00Z"))).toBeNull();
    expect(await refundablePurchase(member, dbWith([paid(40)]), NOW)).toBeNull();
    const html = await memberHome([paid(15)], "help@keepwise.test");
    expect(html).toBe("");
  });

  it("a refunded parent does not see it", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    expect(await refundablePurchase({ ...member, hasPaidPurchase: false }, dbWith([paid(2, "refunded")]), NOW)).toBeNull();
    // Even with another paid row, any refunded household purchase hides the link.
    expect(await refundablePurchase(member, dbWith([paid(2, "refunded"), { ...paid(1), id: "p2" }]), NOW)).toBeNull();
    expect(await refundablePurchase(null, dbWith([paid(1)]), NOW)).toBeNull();
    expect(renderToStaticMarkup(<RefundRequest purchase={null} email="help@keepwise.test" />)).toBe("");
    const html = await memberHome([paid(2, "refunded"), { ...paid(1), id: "p2" }], "help@keepwise.test");
    expect(html).not.toContain("data-refund-request");
  });

  it("shows the calm terms fallback when the support email is unset", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
    const html = await memberHome([paid(1)], "to be confirmed");
    expect(html).toContain("data-refund-request");
    expect(html).toContain('data-refund-help="true">To ask about it, use the contact details in our <a href="/terms">terms</a>.');
    expect(html).not.toContain("mailto:");
  });

  it("the email holds only the purchase reference and date: no card details, nothing about the child", () => {
    const href = refundMailto("help@keepwise.test", { reference: REF, paidAt: "2026-11-18T09:30:00.000Z" });
    const url = new URL(href);
    expect(url.protocol).toBe("mailto:");
    expect(url.pathname).toBe("help@keepwise.test");
    expect([...url.searchParams.keys()]).toEqual(["subject", "body"]);
    expect(url.searchParams.get("subject")).toBe("Refund request");
    expect(url.searchParams.get("body")).toBe(`Purchase reference: ${REF}\nPurchase date: 2026-11-18`);
    const summer = new URL(refundMailto("help@keepwise.test", { reference: REF, paidAt: "2027-06-30T23:30:00Z" }));
    expect(summer.searchParams.get("body")).toContain("Purchase date: 2027-07-01");
    expect(href).not.toMatch(/card|last4|cvc|expiry|pi_|ch_|cs_|child|name|age|school|birth/i);
  });
});
