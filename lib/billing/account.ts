import type { SupabaseClient } from "@supabase/supabase-js";
import type { BillingTier } from "../checkout";
import type { AccessUser } from "../access";
import { commercialRefundEnds } from "./subscription";

/** Display uses original bound purchase terms, never today's price. No entitlement writes. */
export interface AccountPurchase {
  id: string; tier: BillingTier; amount_pence: number; currency: "GBP";
  paid_at: string | null; period_end: string; refunded: boolean; session_id: string | null;
  /** Set when the checkout began a subscription. Its period_end is then only an estimate until the first invoice is recorded. */
  plan?: string;
}
async function readPurchases(db: SupabaseClient, adult: AccessUser) {
  const identity = await db.from("users").select("id,auth_subject").eq("id", adult.id).single();
  if (identity.error || identity.data?.id !== adult.id || !identity.data.auth_subject) throw new Error("account_unavailable");
  const subject = identity.data.auth_subject;
  const result = await db.from("billing_intents").select("id,user_id,auth_subject,tier,amount_pence,currency,paid_at,period_end,refunded,session_id,payment_id,retired_at,plan")
    .eq("user_id", adult.id);
  if (result.error || !result.data || result.data.some(row => row.user_id !== adult.id || row.auth_subject !== subject)) {
    throw new Error("account_unavailable");
  }
  const purchases: AccountPurchase[] = result.data.filter(row => !row.retired_at).map(row => ({ id: row.id, tier: row.tier, amount_pence: row.amount_pence,
    currency: row.currency, paid_at: row.paid_at, period_end: row.period_end, refunded: row.refunded, session_id: row.session_id,
    ...(row.plan ? { plan: row.plan } : {}) }));
  const paymentIds = new Map(result.data.map(row => [row.id, row.payment_id]));
  return { subject, purchases, paymentIds };
}

export async function accountPurchases(db: SupabaseClient, adult: AccessUser): Promise<AccountPurchase[]> {
  return (await readPurchases(db, adult)).purchases;
}

/** Include past memberships too. Household access never establishes ownership of a checkout. */
export async function accountExport(db: SupabaseClient, adult: AccessUser) {
  const { subject, purchases, paymentIds } = await readPurchases(db, adult);
  const subs = await db.from("billing_subscriptions")
    .select("id,user_id,auth_subject,intent_id,plan,status,cancel_at_period_end,access_starts,current_period_end,ended_at")
    .eq("user_id", adult.id);
  if (subs.error || !Array.isArray(subs.data)) throw new Error("account_unavailable");
  const subscriptions = [];
  const payments = [];
  for (const sub of subs.data) {
    const purchase = purchases.find(p => p.id === sub.intent_id);
    if (sub.user_id !== adult.id || sub.auth_subject !== subject || !purchase) {
      throw new Error("account_unavailable");
    }
    subscriptions.push({ id: sub.id, intent_id: sub.intent_id, plan: sub.plan, status: sub.status,
      cancel_at_period_end: sub.cancel_at_period_end, access_starts: sub.access_starts,
      current_period_end: sub.current_period_end, ended_at: sub.ended_at });

    const result = await db.from("billing_payments")
      .select("subscription_id,invoice_id,payment_id,amount_pence,renewal,paid_at,period_end,refunded,refunded_at,cancel_info_at")
      .eq("subscription_id", sub.id);
    if (result.error || !Array.isArray(result.data) || result.data.some(p => p.subscription_id !== sub.id)) {
      throw new Error("account_unavailable");
    }
    // A binding can precede the first payment. Once paid, kws_apply_event records both sides together.
    const paymentId = paymentIds.get(purchase.id);
    if (!result.data.length && !purchase.paid_at && !paymentId && !purchase.refunded) continue;
    const initial = result.data.filter(p => !p.renewal);
    const first = initial[0];
    if (initial.length !== 1 || !purchase.paid_at || !paymentId || first.payment_id !== paymentId ||
        first.amount_pence !== purchase.amount_pence || first.refunded !== purchase.refunded) {
      throw new Error("account_unavailable");
    }
    // Match the receipt when the checkout's calendar-year estimate differs from the paid period.
    purchase.paid_at = first.paid_at;
    purchase.period_end = first.period_end;
    payments.push(...result.data);
  }
  payments.sort((a, b) => Date.parse(b.paid_at) - Date.parse(a.paid_at));

  // A first-invoice refund also marks the checkout refunded. Count it only against the invoice.
  const subscriptionIntents = new Set(subscriptions.map(s => s.intent_id));
  const refunds = [
    ...payments.filter(p => p.refunded).map(p => ({ subscription_id: p.subscription_id, invoice_id: p.invoice_id,
      payment_id: p.payment_id, amount_pence: p.amount_pence, refunded_at: p.refunded_at })),
    ...purchases.filter(p => p.refunded && !subscriptionIntents.has(p.id))
      .map(p => ({ intent_id: p.id, amount_pence: p.amount_pence, refunded_at: null })),
  ];
  // Held for as long as the account is, whether or not invitations are open.
  const founding = await db.from("kw_founding_grants").select("recipient_id,label,redeemed_at,ends_at,revoked_at").eq("recipient_id", adult.id);
  if (founding.error || !Array.isArray(founding.data) || founding.data.some(row => row.recipient_id !== adult.id)) {
    throw new Error("account_unavailable");
  }
  const apple = await db.rpc("kwa_export", { adult: adult.id });
  if (apple.error || !Array.isArray(apple.data)) throw new Error("account_unavailable");
  return { purchases, subscriptions, payments, refunds, apple: apple.data as unknown[], founding: founding.data.map(row => ({
    label: row.label, redeemed_at: row.redeemed_at, ends_at: row.ends_at, revoked_at: row.revoked_at })) };
}

/** Legacy one-off purchases: the same 14 days as every payment, to the end of the 14th UK day after the payment day. */
export function refundEligible(purchase: AccountPurchase, now = Date.now()): boolean {
  const paid = Date.parse(purchase.paid_at ?? "");
  return purchase.tier !== "gift" && !purchase.refunded && Number.isFinite(paid) && paid <= now && now < commercialRefundEnds(new Date(paid)).getTime();
}
