import type { SupabaseClient } from "@supabase/supabase-js";

export const GIFT_PRICE_PENCE = 7900;

/** The intent tier and the UK start-now version together identify the words shown.
 * A gift supplies the code now. Only its recipient can ask for the library to open. */
export function giftWording(action: "buy" | "redeem", digitalAcknowledgement: boolean): string {
  const start = action === "redeem"
    ? "Please start my membership straight away. I understand that once I use this code, the buyer can no longer get a refund under the unused gift promise."
    : "Please supply the gift code straight away. I agree the recipient can start during my 14 days to cancel. I can get a full refund during those 14 days while the code is unused.";
  return start + (digitalAcknowledgement
    ? " I understand that once the library and downloads open, the legal right to cancel does not apply to that digital content."
    : " This does not affect legal cancellation rights.");
}

export interface Gift {
  intent: string;
  paid_at: string;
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
