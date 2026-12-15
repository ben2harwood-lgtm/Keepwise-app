import type { SupabaseClient } from "@supabase/supabase-js";

export const GIFT_TERMS = "You cannot download or use the gift code until your 14-day refund window closes. You can request a full refund on the gift page during that time. This cancels the gift. The recipient gets 365 days from first use. The gift never renews automatically.";
export const GIFT_REFUNDS = "Your refund window ends at the end of the 14th day after payment, UK time, or at the end of the next working day if that day is a weekend or UK bank holiday. A later refund does not end a gift membership that has already started. Your legal rights are unaffected.";

/** The intent tier and the UK start-now version together identify the words shown.
 * Only the recipient asks for immediate access. */
export function giftWording(action: "buy" | "redeem", digitalAcknowledgement: boolean): string {
  if (action === "buy") return "I understand that the gift stays locked until my refund window closes.";
  return "Please start my membership straight away." + (digitalAcknowledgement
    ? " I understand that once the library and downloads open, the legal right to cancel does not apply to that digital content."
    : " This does not affect legal cancellation rights.");
}

export interface Gift {
  intent: string;
  paid_at: string;
  refund_until: string;
  amount_pence: number;
  issued: boolean;
  redeemed: boolean;
  refunded: boolean;
  pending: boolean;
  refundable: boolean;
}

export async function buyerGifts(db: SupabaseClient, buyer: string, mode: "test" | "live"): Promise<Gift[]> {
  const { data, error } = await db.rpc("kws_gifts_for", { buyer, mode });
  if (error || !Array.isArray(data)) throw new Error("gift_unavailable");
  return data;
}
