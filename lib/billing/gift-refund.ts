/** Cancelling an unused gift: the request is recorded first, then refunded, and finished later if either step fails. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendAcknowledgement } from "../notices/quick-send";
import { refundModeMatches, stripeRequest, type StripeConfig } from "./fulfilment";

/** The buyer's own first try. One refund per gift: Stripe replays the same key, and refuses a second full refund after that. */
export async function refundGift(config: StripeConfig, payment: string, amount: number, fetcher: typeof fetch = fetch) {
  const result = await stripeRequest(config, "/v1/refunds", new URLSearchParams({
    payment_intent: payment, amount: String(amount), reason: "requested_by_customer",
  }), `kws-gift-refund-${payment}`, fetcher);
  if (result.object !== "refund" || !refundModeMatches(result, config) || result.payment_intent !== payment ||
      result.amount !== amount || result.currency !== "gbp" || !["succeeded", "pending"].includes(String(result.status))) {
    throw new Error("gift_refund_held");
  }
}

export async function requestGiftRefund(db: SupabaseClient, buyer: string, intent: string, config: StripeConfig, askedAt: Date) {
  // Judged by when the request reached us, not when the database got to it.
  // The database closes the gift and queues its record together (kws_gift_refund.sql).
  const { data, error } = await db.rpc("kws_refund_gift", { buyer, intent, mode: config.mode, asked_at: askedAt.toISOString() });
  if (error || !data?.payment || !Number.isSafeInteger(data.amount)) throw new Error("gift_unavailable");
  // Before Stripe: the request stands even if this first try fails.
  sendAcknowledgement(db, `gift:${intent}`);
  await refundGift(config, data.payment, data.amount);
}
