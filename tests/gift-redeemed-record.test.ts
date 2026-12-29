import { describe, expect, it } from "vitest";
import { giftConfirmation } from "../lib/billing/gift";

function fakeDb(redeemed: boolean) {
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const db = {
    rpc: async (fn: string, args: Record<string, unknown>) => {
      calls.push({ fn, args });
      if (fn === "kws_gifts_for") {
        return { error: null, data: [{ intent: "in_1", paid_at: new Date(Date.now() - 60 * 86_400_000).toISOString(),
          refund_until: null, amount_pence: 2500, issued: false, redeemed, refunded: false, pending: false, refundable: false }] };
      }
      return { error: null, data: { copy: args.receipt, cancelled_at: null, refunded: false } };
    },
  };
  return { db: db as never, calls };
}

describe("gift confirmation record", () => {
  it("is a purchase-only record for a gift that was already redeemed", async () => {
    const { db, calls } = fakeDb(true);
    const text = await giftConfirmation(db, "buyer", "in_1", "test", "https://example.test", "Seller Ltd, 1 High Street", { service: "What the recipient gets", complaints: "Complaints" });
    expect(text).toContain("Reference in_1");
    expect(text).toContain("already been redeemed");
    expect(text).not.toMatch(/refund promise|Refund this unused gift|the code is available|cancel my contract/i);
    expect(calls.some(c => c.fn === "kws_gift_confirmation_downloaded")).toBe(true);
  });

  it("still carries the refund and release promises for a gift that has not been redeemed", async () => {
    const { db } = fakeDb(false);
    const text = await giftConfirmation(db, "buyer", "in_1", "test", "https://example.test", "Seller Ltd, 1 High Street", { service: "What the recipient gets", complaints: "Complaints" });
    expect(text).toMatch(/Refund this unused gift/);
    expect(text).toMatch(/the code becomes available/);
  });
});
