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
import { giftConfirmation, giftDeadlines, unusedGift } from "../lib/billing/gift";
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
        "disappear when they reload or close the tab unless they choose “Keep my answers on this device”", "The recipient needs an up-to-date web browser"]) expect(text).toContain(part);
      expect(text).not.toMatch(/your household|your answers|your plan|while you are a member/);
    }
    // The same list as the membership's own, so a change to one is noticed in the other.
    const list = (s: string) => s.slice(s.indexOf("with set-up steps"), s.indexOf("what has changed."));
    expect(list(giftContract().service)).toBe(list(MEMBERSHIP_INCLUDES));
  });

  it("keep the legal period apart from our promise, and say a cancellation sent in time counts", async () => {
    for (const text of [email(), await file(gift)]) for (const part of ["the law can give you longer. Our full refund promise also covers the whole time your gift is locked.",
      "The confirmation file shows our full refund deadline", "It still counts if we receive it later."]) expect(text).toContain(part);
    expect(email()).not.toContain("Your confirmation shows both deadlines");
  });

  it("date the cancellation form by the order, and never say an old purchase was just made", () => {
    expect(email()).toContain("You paid £99 on 13 January 2027");
    expect(email()).toContain("Ordered on: 12 January 2027.");
    expect(email()).toContain("because you bought a KeepWise gift on 13 January 2027");
    expect(email()).not.toContain("just bought");
  });

  it("leave the order date blank when we don't know it, and never pass the payment date off as it", async () => {
    expect(email({ orderedAt: null })).toContain("Ordered on: ______.");
    const cancelled = giftCancelled({ reference: intent, askedAt: new Date("2027-01-07T18:00:00Z"), pence: 9900, paidAt: new Date(gift.paid_at) }).text;
    for (const text of [cancelled, await file(gift)]) expect(text).toContain("Ordered on ______.");
    expect(cancelled).not.toContain("Ordered on 5 January 2027");
  });

  it("count the law from the delivered email and our promise from the file", async () => {
    const paid = new Date(gift.paid_at); const saved = new Date("2027-01-23T14:00:00Z");
    const both = giftDeadlines(paid, saved, new Date("2027-01-05T11:05:00Z"));
    expect(both).toMatchObject({ statutory: new Date("2027-01-20T00:00:00Z"), extended: false, promised: giftDeadlines(paid, saved).promised });
    const text = await file({ ...gift, emailed_at: "2027-01-05T11:05:00Z" });
    // A delivered email can't prove when the law's period began, so the file gives only our own date (Q07 J01-2).
    for (const copy of [text, await file(gift)]) {
      expect(copy).toContain("You can cancel and get all your money back until the end of 8 February 2027 (UK time). Our refund promise gives you at least 14 days after the date shown on this confirmation.");
      expect(copy).toContain("the law can give you longer");
      expect(copy).not.toContain("Your legal cancellation period");
    }
  });

  it("allow for a file that finishes arriving after midnight", async () => {
    vi.setSystemTime(new Date("2027-01-26T23:58:00Z")); // A Tuesday. Counted from Wednesday 27 January.
    const text = await file(gift);
    expect(text).toContain("Confirmation saved on 27 January 2027.");
    expect(text).toContain("until the end of 10 February 2027 (UK time)");
  });

  it("give a buyer who cancelled first the whole contract, without inviting them to use it", async () => {
    const text = await file({ ...gift, pending: true, refundable: false }, "2027-01-07T18:00:00Z");
    for (const part of ["You asked us to cancel this gift on 7 January 2027. The code cannot be used.", "The contract as it stood when you paid", "one membership for their household", "Complaints:",
      "Fixture Seller Ltd", "You could cancel until at least the end of 19 January 2027 (UK time).", "To cancel without giving a reason", "I hereby give notice", "It still counts if we receive it later."])
      expect(text).toContain(part);
    expect(text).not.toMatch(/the code is available/);
  });

  it("say a cancelled gift's refund was accepted, not that it has gone", () => {
    const { text } = giftCancelled({ reference: intent, askedAt: new Date("2027-01-07T18:00:00Z"), pence: 9900 });
    expect(text).toContain("We have accepted your request for a full refund of £99 to your original card.");
    expect(text).not.toContain("We are refunding");
    // A gift cancelled early never gets its purchase email, so this one carries the contract too (Q07 J01-3).
    for (const part of ["The contract as it stood when you paid, for your records:", "The recipient gets one membership", "I hereby give notice", "Complaints:"]) expect(text).toContain(part);
    // With the purchase's own dates, and no pointer to a file that shows them.
    const dated = giftCancelled({ reference: intent, askedAt: new Date("2027-01-07T18:00:00Z"), pence: 9900, orderedAt: new Date("2027-01-04T23:30:00Z"), paidAt: new Date("2027-01-05T00:05:00Z") }).text;
    for (const part of ["You could cancel until at least the end of 19 January 2027 (UK time).", "Ordered on 4 January 2027."]) expect(dated).toContain(part);
    expect(dated).not.toMatch(/confirmation file shows our|confirmation shows both deadlines/);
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
    f.gifts = [{ ...gift, copy_days: ["2027-01-21"] }];
    expect(await giftPage()).toMatch(/If the download fails.*same date as “Confirmation saved on”.*value="2027-01-21">I have my gift confirmation.*21 January 2027.*value="2027-01-23">I have my gift confirmation.*23 January 2027/);
    f.approved = false;
    expect(await giftPage()).toContain('value="saved"');
    f.gifts = [{ ...gift, refund_until: "2027-02-09T00:00:00Z" }];
    expect(await giftPage()).not.toContain('value="saved"');
    f.gifts = [{ ...gift, pending: true }];
    expect(await giftPage()).not.toContain('value="saved"');
  });

  it("say unknown, never no, when the list of gifts can't be read", async () => {
    const db = (data: unknown, error: unknown = null) => ({ rpc: async () => ({ data, error }) }) as never;
    expect(await unusedGift(db([gift]), "adult", "test")).toBe("refunded");
    expect(await unusedGift(db([{ ...gift, issued: true }]), "adult", "test")).toBe("refunded");
    expect(await unusedGift(db([{ ...gift, issued: true, code_kept: true }]), "adult", "test")).toBe("kept");
    expect(await unusedGift(db([gift, { ...gift, issued: true, code_kept: true }]), "adult", "test")).toBe("both");
    expect(await unusedGift(db([{ ...gift, issued: true, redeemed: true }]), "adult", "test")).toBe("no");
    expect(await unusedGift(db(null, {}), "adult", "test")).toBe("unknown");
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
