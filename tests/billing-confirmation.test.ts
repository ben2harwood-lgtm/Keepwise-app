import { afterEach, describe, expect, it, vi } from "vitest";
import { confirmBilling, type ConfirmationContext } from "../lib/billing/confirmation";
import { eventHash, type BillingEvent } from "../lib/billing/fulfilment";
import { brand } from "../lib/brand";
import { offer, gbp } from "../lib/pricing";
import { FakeConfirmationSender } from "./helpers/fake-confirmation-sender";

const event: BillingEvent = { version: 1, id: "evt_confirmation", intentId: "12345678-1234-4234-8234-123456789abc",
  sessionId: "cs_test_confirmation", paymentId: "pi_test_confirmation", tier: "system", amountPence: offer.systemPence,
  currency: "GBP", kind: "paid", occurredAt: "2026-11-01T12:00:00.000Z", capturedAt: "2026-11-01T12:00:00.000Z" };
function fixture(e = event) {
  const refunded = e.kind === "refunded";
  const context: ConfirmationContext = {
    adult: { id: "adult-one", authSubject: "subject-one", email: "adult-one@example.test" },
    intent: { id: e.intentId, userId: "adult-one", authSubject: "subject-one", sessionId: e.sessionId,
      paymentId: e.paymentId!, tier: e.tier, amountPence: e.amountPence, currency: e.currency, paidAt: e.capturedAt, refunded },
    receipt: { id: e.id, intentId: e.intentId, kind: e.kind, digest: eventHash(e) },
    purchase: { intentId: e.intentId, userId: "adult-one", status: refunded ? "refunded" : "paid",
      amountPence: e.amountPence, paidAt: e.capturedAt! },
    membership: { endsAt: "2027-11-01T12:00:00.000Z", closed: refunded },
  };
  const sender = new FakeConfirmationSender();
  return { context, sender, load: vi.fn(async () => context as ConfirmationContext | null) };
}
afterEach(() => vi.unstubAllGlobals());
describe("offline household confirmations", () => {
  it("records the confirmed adult, reference, actual amount and end date without automatic charging", async () => {
    const io = fixture();
    await expect(confirmBilling(event, io)).resolves.toBe("recorded");
    expect(io.sender.messages).toEqual([{ key: `${event.intentId}:purchase`, to: "adult-one@example.test",
      subject: `${brand.name}: purchase confirmation`, text: `${brand.name}\nPurchase reference: ${event.intentId}\nYour purchase is complete.\nAmount paid: ${gbp(offer.systemPence / 100)} GBP\nPurchase date: 1 November 2026\nYour household membership ends on 1 November 2027.\nIt does not renew by itself and we will not charge you again. If you want another year you can choose to renew at the price shown then.` }]);
    // Historical confirmed amounts must remain facts, even when today's price differs.
    const historical = { ...event, amountPence: offer.systemPence - 100 };
    const old = fixture(historical);
    await confirmBilling(historical, old);
    expect(old.sender.messages[0].text).toContain(`${gbp(historical.amountPence / 100)} GBP`);
  });
  it("confirms a completed refund and closure, deduplicating retries separately from purchase", async () => {
    const io = fixture();
    await Promise.all([confirmBilling(event, io), confirmBilling(event, io)]);
    const refund = { ...event, id: "evt_refund", kind: "refunded" as const, occurredAt: "2026-11-02T12:00:00.000Z" };
    const closed = fixture(refund);
    closed.sender = io.sender;
    expect(await confirmBilling(refund, closed)).toBe("recorded");
    expect(await confirmBilling(refund, closed)).toBe("duplicate");
    expect(io.sender.messages).toHaveLength(2);
    expect(io.sender.messages[1]).toEqual({ key: `${event.intentId}:refund`, to: "adult-one@example.test",
      subject: `${brand.name}: refund confirmation`, text: `${brand.name}\nPurchase reference: ${event.intentId}\nYour refund is complete.\nAmount refunded: ${gbp(offer.systemPence / 100)} GBP\nRefund date: 2 November 2026\nYour household membership is closed.` });
    await expect(confirmBilling(event, { ...closed, load: async () => closed.context })).rejects.toThrow();
    expect(io.sender.messages).toHaveLength(2);
  });
  it.each(["failed", "abandoned", "canceled", "reactivated", "pending", "invalid", "rejected"])("never confirms %s", async kind => {
    const io = fixture();
    const result = confirmBilling({ ...event, kind }, io);
    if (["failed", "abandoned", "canceled", "reactivated"].includes(kind)) await expect(result).resolves.toBe("ignored");
    else await expect(result).rejects.toThrow();
    expect(io.load).not.toHaveBeenCalled();
    expect(io.sender.messages).toEqual([]);
  });
  it("rejects missing context and a rejected billing application without a committed receipt", async () => {
    const io = fixture();
    io.load.mockResolvedValue(null);
    await expect(confirmBilling(event, io)).rejects.toThrow("confirmation_context");
    io.load.mockRejectedValue(new Error("billing_rejected"));
    await expect(confirmBilling(event, io)).rejects.toThrow("billing_rejected");
    expect(io.sender.messages).toEqual([]);
  });
  it.each<(c: ConfirmationContext) => void>([
    (c: ConfirmationContext) => { c.intent.userId = "other"; },
    c => { c.intent.authSubject = "other"; }, c => { c.purchase.userId = "other"; },
    c => { c.receipt.digest = "uncommitted"; }, c => { c.receipt.kind = "failed"; },
    c => { c.intent.paymentId = "pi_other"; }, c => { c.intent.amountPence++; },
    c => { c.purchase.intentId = "other"; }, c => { c.intent.paidAt = null; },
    c => { c.membership.endsAt = null; }, c => { c.purchase.status = "pending"; },
    c => { c.adult.email = "adult-one@example.test\nBcc: other@example.test"; },
  ])("fails closed for mismatched or incomplete facts %#", async change => {
    const io = fixture(); change(io.context);
    await expect(confirmBilling(event, io)).rejects.toThrow();
    expect(io.sender.messages).toEqual([]);
  });
  it.each([false, true])("requires completed refund and membership closure (closed=%s)", async closed => {
    const refund = { ...event, kind: "refunded" as const };
    const io = fixture(refund);
    io.context.membership.closed = closed;
    if (closed) io.context.intent.refunded = false;
    await expect(confirmBilling(refund, io)).rejects.toThrow("confirmation_state");
    expect(io.sender.messages).toEqual([]);
  });
  it("propagates sender failure without changing billing facts or inventing a recorded success", async () => {
    const io = fixture(); const before = structuredClone(io.context);
    const broken = { send: vi.fn(async () => { throw new Error("fake_failure"); }) };
    await expect(confirmBilling(event, { ...io, sender: broken })).rejects.toThrow("fake_failure");
    expect(io.context).toEqual(before);
    expect(io.sender.messages).toEqual([]);
    await expect(confirmBilling(event, io)).resolves.toBe("recorded");
  });
  it("requires injection; metadata cannot add recipients, tokens or household answers", async () => {
    const io = fixture();
    await expect(confirmBilling({ ...event, metadata: { email: "other@example.test", child: "made-up" } }, io)).rejects.toThrow();
    await expect(confirmBilling(event, { load: io.load } as never)).rejects.toThrow();
    expect(io.sender.messages).toEqual([]);
  });
  it("records only made-up test recipients, performs no fetch and rejects conflicting retries", async () => {
    const network = vi.fn(() => { throw new Error("network_forbidden"); });
    vi.stubGlobal("fetch", network);
    const io = fixture();
    await confirmBilling(event, io);
    const message = io.sender.messages[0];
    for (const to of ["real@gmail.com", "adult@example.test", "adult-one@example.test.evil", "adult-one@localhost"]) {
      await expect(io.sender.send({ ...message, key: to, to })).rejects.toThrow("fake_recipient_only");
    }
    await expect(io.sender.send({ ...message, text: "different" })).rejects.toThrow("confirmation_conflict");
    io.sender.messages[0].text = "mutated copy";
    expect(io.sender.messages[0]).toEqual(message);
    expect(io.sender.messages).toHaveLength(1);
    expect(network).not.toHaveBeenCalled();
  });
});
