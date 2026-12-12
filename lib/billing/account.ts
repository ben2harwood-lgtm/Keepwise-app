import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingTier } from "../checkout";
import type { AccessUser } from "../access";
import { commercialRefundEnds } from "./subscription";

/** Display uses original bound purchase terms, never today's price. No entitlement writes. */
export interface AccountPurchase {
  id: string; tier: BillingTier; amount_pence: number; currency: "GBP";
  paid_at: string | null; period_end: string; refunded: boolean; session_id: string | null;
}
export async function accountPurchases(db: SupabaseClient, adult: AccessUser): Promise<AccountPurchase[]> {
  const identity = await db.from("users").select("id,auth_subject").eq("id", adult.id).single();
  if (identity.error || identity.data?.id !== adult.id || !identity.data.auth_subject) throw new Error("account_unavailable");
  const subject = identity.data.auth_subject;
  const result = await db.from("billing_intents").select("id,user_id,auth_subject,tier,amount_pence,currency,paid_at,period_end,refunded,session_id,retired_at")
    .eq("user_id", adult.id);
  if (result.error || !result.data || result.data.some(row => row.user_id !== adult.id || row.auth_subject !== subject)) {
    throw new Error("account_unavailable");
  }
  return result.data.filter(row => !row.retired_at).map(row => ({ id: row.id, tier: row.tier, amount_pence: row.amount_pence,
    currency: row.currency, paid_at: row.paid_at, period_end: row.period_end, refunded: row.refunded, session_id: row.session_id }));
}
/** Legacy one-off purchases: the same 14 days as every payment, to the end of the 14th UK day after the payment day. */
export function refundEligible(purchase: AccountPurchase, now = Date.now()): boolean {
  const paid = Date.parse(purchase.paid_at ?? "");
  return purchase.tier !== "gift" && !purchase.refunded && Number.isFinite(paid) && paid <= now && now < commercialRefundEnds(new Date(paid)).getTime();
}
