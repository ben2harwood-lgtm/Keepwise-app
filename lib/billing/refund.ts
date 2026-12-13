/**
 * KW-REFUND-REQ: the "Ask for a refund" email link on the member's home. Display only: the refund itself is made
 * in the payment provider's dashboard, and the existing refund notice closes access. The email carries only our
 * own purchase reference and the purchase date: never card details and nothing about the child.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../access";
import { getDb } from "../db";
import { cancelDeadlines, ukDate } from "./subscription";

export { COMMERCIAL_REFUND_DAYS as REFUND_DAYS } from "./subscription";

export interface RefundablePurchase { reference: string; paidAt: string }
interface PurchaseRow { id: string; billing_intent_id: string | null; status: string; purchased_at: string | null }

/**
 * The paid, unrefunded household purchase still inside its UK refund window, or null. Any refunded purchase, any
 * doubt or any read failure answers null, so the link never shows when it should not.
 */
export async function refundablePurchase(adult: AccessUser | null, db: SupabaseClient | null = getDb(),
  now = Date.now()): Promise<RefundablePurchase | null> {
  if (!adult?.hasPaidPurchase || !db) return null;
  try {
    const result = await db.from("purchases").select("id,billing_intent_id,status,purchased_at")
      .eq("user_id", adult.id).eq("tier", "system");
    const rows = (result.data ?? []) as PurchaseRow[];
    if (result.error || rows.some(row => row.status !== "paid")) return null;
    const fresh = rows
      .map(row => ({ row, paid: typeof row.purchased_at === "string" ? Date.parse(row.purchased_at) : NaN }))
      .filter(({ paid }) => Number.isFinite(paid) && paid <= now)
      .sort((a, b) => b.paid - a.paid)[0];
    if (!fresh) return null;
    // Legacy one-off payments have no separate subscription notice. Use the payment-day promise.
    const paidAt = new Date(fresh.paid);
    if (now >= cancelDeadlines({ paidAt, cancelInfoAt: paidAt }).promised.getTime()) return null;
    return { reference: fresh.row.billing_intent_id ?? fresh.row.id, paidAt: paidAt.toISOString() };
  } catch { return null; }
}

/** The prefilled email: subject "Refund request", body with the purchase reference and date only. */
export function refundMailto(email: string, purchase: RefundablePurchase): string {
  const body = `Purchase reference: ${purchase.reference}\nPurchase date: ${ukDate(new Date(purchase.paidAt))}`;
  return `mailto:${email}?subject=${encodeURIComponent("Refund request")}&body=${encodeURIComponent(body)}`;
}
