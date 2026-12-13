/**
 * Where a signed-in adult's household membership purchase stands, for what the pages say (KW-A9).
 * Display only: it never grants access (lib/access.ts does) and never changes a purchase. Read-only
 * provider lookups; any doubt answers "none", and the checkout route still refuses a duplicate itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccessUser } from "../access";
import { getDb } from "../db";
import { stripeConfig, stripeRequest } from "./fulfilment";
import { memberSubscription } from "./membership-account";
import { membershipMessages, membershipState, type MembershipState } from "./membership-state";

/**
 * member: paid. ended: paid, but the access period (MEMBERSHIP_ACCESS_DAYS, KW-A8D) has passed; renewal is offered.
 * refunded: closed, cannot buy again here. confirming: paid, notice not stored yet. pending: still being processed.
 */
export type Standing = "member" | "ended" | "refunded" | "confirming" | "pending" | "none" | "closed" | "past_due" | "waiting";

/** Checkout wording is a projection of the adult's own membership, never their household cover. */
function standingFor(state: MembershipState): Standing {
  switch (state.kind) {
    case "unpaid": return "none";
    case "active": case "cancelling": return "member";
    case "expired": return state.source === "manual" ? "ended" : "closed";
    case "ended": return "closed";
    case "waiting": return state.source === "covered" ? "member" : "waiting";
    default: return state.kind;
  }
}

export async function purchaseStanding(adult: AccessUser | null, db: SupabaseClient | null = getDb(),
  fetcher: typeof fetch = fetch): Promise<Standing> {
  if (!adult) return "none";
  const own = membershipState(adult, null, { own: true });
  if (!db || (own.kind === "active" && !adult.accessStartsAt)) return standingFor(own);
  // A subscription can be waiting for confirmation or closed even without an open session window.
  const sub = await memberSubscription(db, adult).catch(() => undefined);
  if (sub === undefined && own.kind === "expired") return "closed"; // No manual renewal on a failed read.
  const state = sub ? membershipState(adult, sub, { own: true }) : own;
  if (state.kind !== "unpaid") return standingFor(state);
  try {
    const rows = await db.from("billing_intents").select("id,session_id,refunded,retired_at,paid_at")
      .eq("user_id", adult.id).eq("tier", "system");
    if (rows.error || !rows.data) return "none";
    const purchase = rows.data.find(row => row.refunded || (row.paid_at && !row.retired_at));
    if (purchase) return standingFor(membershipState(adult, sub ?? null, { purchase, own: true }));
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

/** Locked pages describe household access too. Checkout itself always uses the adult's own billing. */
export async function lockedStanding(adult: AccessUser | null): Promise<Standing> {
  const own = await purchaseStanding(adult);
  if (!adult?.viaHousehold || own === "waiting" || own === "confirming" || own === "pending") return own;
  return standingFor(membershipState(adult, null));
}

/** Plain words for each standing, shared by the locked library and the checkout page. */
export const STANDING_WORDS: Record<Exclude<Standing, "none">, string> = {
  closed: membershipMessages.ended,
  past_due: membershipMessages.past_due,
  waiting: membershipMessages.waiting,
  member: "This account already has the membership. There is nothing more to pay.",
  ended: "This account's membership has ended. You can start it again with one payment.",
  refunded: "This account's membership was refunded, so the members' pages are closed. It cannot be bought again here.",
  confirming: "We are confirming your payment. This page opens as soon as it is confirmed; reload in a moment. There is no need to pay again.",
  pending: "Your payment is still being processed. Some payment types take a few working days. The members' pages open as soon as it clears. There is no need to pay again.",
};
