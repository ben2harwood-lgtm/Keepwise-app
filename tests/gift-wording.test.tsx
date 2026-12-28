/** What a gift buyer reads once the corrected lines are approved (outside checks C05 and C08). Until then the earlier words show. */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ approved: true, gifts: [] as Record<string, unknown>[], purchase: {} as Record<string, unknown>, listed: true }));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: "keepwise.test" }), cookies: async () => ({ get: () => undefined }) }));
vi.mock("../lib/trust/claims", async original => ({ ...await original<typeof import("../lib/trust/claims")>(), claimSignedOff: () => f.approved }));
vi.mock("../lib/account-release.mjs", async original => ({ ...await original<typeof import("../lib/account-release.mjs")>(), SUBSCRIPTION_BILLING_READY: true }));
vi.mock("../lib/auth/session", () => ({ getAdultSession: async () => ({ status: "authenticated", signedInAt: Math.floor(Date.now() / 1000), user: { id: "adult", email: "a@example.test" } }) }));
vi.mock("../lib/billing/membership-account", async original => ({ ...await original<typeof import("../lib/billing/membership-account")>(), memberSubscription: async () => null }));
vi.mock("../lib/billing/account", () => ({ accountPurchases: async () => [f.purchase] }));
vi.mock("../lib/db", () => ({ getDb: () => ({ rpc: async (name: string) => name === "kwe_deletion_state" ? { data: { due: null, pending: false }, error: null }
  : f.listed ? { data: f.gifts, error: null } : { data: null, error: {} } }) }));
vi.mock("../components/SiteHeader", () => ({ SiteHeader: () => null }));
vi.mock("../components/SiteFooter", () => ({ SiteFooter: () => null }));
import { giftConfirmation, giftDeadlines } from "../lib/billing/gift";
import { giftContract, MEMBERSHIP_INCLUDES } from "../lib/legal";
import { giftCancelled, giftPurchaseConfirmation } from "../lib/notices/templates";
import DeleteAccountPage from "../app/account/delete/page";
import GiftPage from "../app/gift/page";
import ReceiptPage from "../app/account/receipt/page";

const intent = "12345678-1234-4234-8234-123456789abc";
const gift = { intent, paid_at: "2027-01-05T11:00:00Z", amount_pence: 9900, refund_until: null, refundable: true, redeemed: false, refunded: false, pending: false };
const email = (more = {}) => giftPurchaseConfirmation({ origin: "https://keepwise.test", reference: intent, pence: 9900, paidAt: new Date("2027-01-13T00:01:00Z"),
  orderedAt: new Date("2027-01-12T23:58:00Z"), refundUntil: new Date("2027-01-28T00:00:00Z"), asOf: new Date("2027-01-13T00:02:00Z"), ...more }).text;
/** The database hands back what it stored: the new file, or nothing once the gift is cancelled. */
const file = (row: Record<string, unknown>, cancelled_at: string | null = null) => giftConfirmation({ rpc: async (name: string, args: Record<string, unknown>) => name === "kws_gifts_for"
  ? { data: [row], error: null } : { data: { copy: cancelled_at ? null : args.receipt, cancelled_at, refunded: false }, error: null } } as never,
  "adult", intent, "test", "https://keepwise.test", "Fixture Seller Ltd", giftContract());

beforeEach(() => { vi.useFakeTimers({ now: Date.parse("2027-01-23T14:00:00Z"), toFake: ["Date"] }); vi.stubEnv("KEEPWISE_RELEASE", "r1"); f.approved = true; f.listed = true; f.gifts = [gift]; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("the gift email and file", () => {
  it("speak of the recipient's household, and say where answers are kept and how they are lost", async () => {
    for (const text of [email(), await file(gift)]) {
      for (const part of ["The recipient gets one membership for their household", "a first-phone plan made from their answers", "while their membership lasts",
        "Clearing that browser’s data can delete them. We cannot recover them.", "The recipient needs an up-to-date web browser"]) expect(text).toContain(part);
      expect(text).not.toMatch(/your household|your answers|your plan|while you are a member/);
    }
    // The same list as the membership's own, so a change to one is noticed in the other.
    const list = (s: string) => s.slice(s.indexOf("with set-up steps"), s.indexOf("what has changed."));
    expect(list(giftContract().service)).toBe(list(MEMBERSHIP_INCLUDES));
  });

  it("keep the legal period apart from our promise, and say a cancellation sent in time counts", async () => {
    for (const text of [email(), await file(gift)]) for (const part of ["the law can give you longer. Our full refund promise also covers the whole time your gift is locked.",
      "The confirmation file you download from your gift page shows the cancellation and refund deadlines", "It still counts if we receive it later."]) expect(text).toContain(part);
    expect(email()).not.toContain("Your confirmation shows both deadlines");
  });

  it("date the cancellation form by the order, and never say an old purchase was just made", () => {
    expect(email()).toContain("You paid £99 on 13 January 2027");
    expect(email()).toContain("Ordered on: 12 January 2027.");
    expect(email()).toContain("because you bought a KeepWise gift on 13 January 2027");
    expect(email()).not.toContain("just bought");
  });

  it("count the law from the delivered email and our promise from the file", async () => {
    const paid = new Date(gift.paid_at); const saved = new Date("2027-01-23T14:00:00Z");
    const both = giftDeadlines(paid, saved, new Date("2027-01-05T11:05:00Z"));
    expect(both).toMatchObject({ statutory: new Date("2027-01-20T00:00:00Z"), extended: false, promised: giftDeadlines(paid, saved).promised });
    const text = await file({ ...gift, emailed_at: "2027-01-05T11:05:00Z" });
    expect(text).toContain("Your legal cancellation period ended at the end of 19 January 2027. Our full refund promise runs through 8 February 2027.");
    // No delivered email: the file is the first time they were told, so the law counts from it.
    expect(await file(gift)).toContain("has been extended and ends at the end of 6 February 2027");
  });

  it("give a buyer who cancelled first the whole contract, without inviting them to use it", async () => {
    const text = await file({ ...gift, pending: true, refundable: false }, "2027-01-07T18:00:00Z");
    for (const part of ["We received your gift cancellation on 7 January 2027. The code cannot be used.", "The contract as it stood when you paid", "one membership for their household", "Complaints:"])
      expect(text).toContain(part);
    expect(text).not.toMatch(/the code is available|To cancel without/);
  });

  it("say a cancelled gift's refund was accepted, not that it has gone", () => {
    const { text } = giftCancelled({ reference: intent, askedAt: new Date("2027-01-07T18:00:00Z"), pence: 9900 });
    expect(text).toContain("We have accepted your request for a full refund of £99 to your original card.");
    expect(text).not.toContain("We are refunding");
  });

  it("keep the earlier words until all of the new ones are approved", async () => {
    f.approved = false;
    for (const text of [email(), await file(gift)]) { expect(text).toContain(MEMBERSHIP_INCLUDES); expect(text).not.toContain("The recipient gets one membership"); }
  });
});

describe("the pages a gift buyer uses", () => {
  const giftPage = async () => renderToStaticMarkup(await GiftPage({ searchParams: Promise.resolve({}) }));
  it("ask whether the file arrived, only while the gift waits for it", async () => {
    vi.stubEnv("BILLING_MODE", "test"); vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture"); vi.stubEnv("STRIPE_PRICE_SYSTEM", "price_year"); vi.stubEnv("STRIPE_WEBHOOK_SECRET", `whsec_${"f".repeat(40)}`);
    expect(await giftPage()).toMatch(/If the download fails.*value="saved">I have my gift confirmation/);
    f.approved = false;
    expect(await giftPage()).toContain('value="saved"');
    f.gifts = [{ ...gift, refund_until: "2027-02-09T00:00:00Z" }];
    expect(await giftPage()).not.toContain('value="saved"');
    f.gifts = [{ ...gift, pending: true }];
    expect(await giftPage()).not.toContain('value="saved"');
  });

  it("warn before an account with an unused gift is deleted, and never stop a deletion over it", async () => {
    const page = async () => renderToStaticMarkup(await DeleteAccountPage({ searchParams: Promise.resolve({}) }));
    expect(await page()).toContain("You bought a gift that has not been used.");
    for (const done of [{ redeemed: true }, { refunded: true }]) { f.gifts = [{ ...gift, ...done }]; expect(await page()).not.toContain("You bought a gift"); }
    f.listed = false;
    expect(await page()).toContain("Permanently delete my account");
  });

  it("point a cancelled gift's receipt to its cancellation record", async () => {
    f.purchase = { id: intent, tier: "gift", amount_pence: 9900, currency: "GBP", paid_at: gift.paid_at, refunded: false, session_id: "cs_test_1" };
    expect(renderToStaticMarkup(await ReceiptPage({ searchParams: Promise.resolve({ purchase: intent }) }))).toContain("If you have already cancelled, you can save your cancellation record there.");
  });
});
