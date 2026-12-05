/**
 * Where a signed-in adult's household membership purchase stands, for what the pages say (KW-A9).
 * Display only: it never grants access (lib/access.ts does) and never changes a purchase. Read-only
 * provider lookups; any doubt answers "none", and the checkout route still refuses a duplicate itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../access";
import { getDb } from "../db";
import { stripeConfig, stripeRequest } from "./fulfilment";
import { accessOpen } from "../membership";

/**
 * member: paid. ended: paid, but the access period (MEMBERSHIP_ACCESS_DAYS, KW-A8D) has passed; renewal is offered.
 * refunded: closed, cannot buy again here. confirming: paid, notice not stored yet. pending: still being processed.
 */
export type Standing = "member" | "ended" | "refunded" | "confirming" | "pending" | "none";

export async function purchaseStanding(adult: AccessUser | null, db: SupabaseClient | null = getDb(),
  fetcher: typeof fetch = fetch): Promise<Standing> {
  if (!adult) return "none";
  if (adult.hasPaidPurchase) return accessOpen(adult.accessEndsAt) ? "member" : "ended";
  if (!db) return "none";
  try {
    const rows = await db.from("billing_intents").select("id,session_id,refunded,retired_at,paid_at")
      .eq("user_id", adult.id).eq("tier", "system");
    if (rows.error || !rows.data) return "none";
    if (rows.data.some(row => row.refunded)) return "refunded";
    const open = rows.data.find(row => !row.retired_at && !row.paid_at && typeof row.session_id === "string");
    const config = stripeConfig();
    if (!open || !config || !open.session_id.startsWith(`cs_${config.mode}_`)) return "none";
    const session = await stripeRequest(config, `/v1/checkout/sessions/${open.session_id}`, undefined, undefined, fetcher);
    const live = config.mode === "live";
    if (session.object !== "checkout.session" || session.livemode !== live || session.id !== open.session_id ||
        session.client_reference_id !== open.id || session.status !== "complete") return "none";
    if (session.payment_status === "paid") return "confirming";
    if (session.payment_status !== "unpaid" || typeof session.payment_intent !== "string" || !/^pi_[A-Za-z0-9_]{1,120}$/.test(session.payment_intent)) return "none";
    const payment = await stripeRequest(config, `/v1/payment_intents/${session.payment_intent}`, undefined, undefined, fetcher);
    return payment.object === "payment_intent" && payment.livemode === live && payment.id === session.payment_intent &&
      payment.status === "processing" ? "pending" : "none";
  } catch { return "none"; }
}

/** Plain words for each standing, shared by the locked library and the checkout page. */
export const STANDING_WORDS: Record<Exclude<Standing, "none">, string> = {
  member: "This account already has the membership. There is nothing more to pay.",
  ended: "This account's membership has ended. You can renew it with one payment. It does not renew by itself.",
  refunded: "This account's membership was refunded, so the members' pages are closed. It cannot be bought again here.",
  confirming: "We are confirming your payment. This page opens as soon as it is confirmed; reload in a moment. There is no need to pay again.",
  pending: "Your payment is still being processed. Some payment types take a few working days. The members' pages open as soon as it clears. There is no need to pay again.",
};
