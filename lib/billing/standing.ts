/**
 * Where a signed-in adult's household membership purchase stands, for what the pages say (KW-A9).
 * Display only: it never grants access (lib/access.ts does) and never changes a purchase. Read-only
 * provider lookups; any doubt answers "unavailable", which offers no purchase, and the checkout route still refuses a duplicate itself.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CheckoutTier } from "../checkout";
import type { AccessUser } from "../access";
import { getDb } from "../db";
import { salesOpen } from "../sales-open";
import { claimSignedOff } from "../trust/claims";
import { stripeConfig, stripeRequest, unpaidCheckout } from "./fulfilment";
import { accountPurchases } from "./account";
import { memberSubscription, type MemberPayment } from "./membership-account";
import { membershipMessages, membershipState, subscriptionThatCounts, type MembershipState } from "./membership-state";

/**
 * member: paid. ended: paid, but the access period (MEMBERSHIP_ACCESS_DAYS, KW-A8D) has passed; renewal is offered.
 * refunded: closed, cannot buy again here. confirming: paid, notice not stored yet. pending: still being processed.
 * unavailable: we could not find out, so nothing says they have not paid.
 */
export type Standing = "member" | "ended" | "refunded" | "confirming" | "pending" | "none" | "closed" | "past_due" | "waiting" | "unavailable";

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
  return (await purchaseDetails(adult, db, fetcher)).standing;
}

export interface StandingDetails {
  standing: Standing;
  state?: MembershipState;
  payment?: MemberPayment | string;
  /** The membership is over and this adult may buy a new one now. */
  rejoin?: boolean;
}

/** The database's own answer, the same one checkout uses. Any doubt means no offer. */
export async function canRejoin(db: SupabaseClient, adult: Pick<AccessUser, "id">): Promise<boolean> {
  try { return await salesOpen() && (await db.rpc("kws_can_rejoin", { adult: adult.id })).data === true; }
  catch { return false; }
}

function details(state: MembershipState, payment?: MemberPayment | string): StandingDetails {
  return { standing: standingFor(state), state, payment };
}

/** Both open and locked pages need the buyer's own checkout while the first invoice is missing. */
export async function readOwnMembership(db: SupabaseClient, adult: AccessUser) {
  const sub = await memberSubscription(db, adult);
  // If the checkout cannot be read, keep the binding without guessing a payment date.
  const purchase = sub && !sub.payments.length
    ? (await accountPurchases(db, adult).catch(() => [])).find(p => p.tier === "system" && p.id === sub.intentId)
    : undefined;
  const counts = subscriptionThatCounts(adult, sub, { purchase });
  return { sub: counts, state: membershipState(adult, counts, { own: true, purchase }) };
}

export async function purchaseDetails(adult: AccessUser | null, db: SupabaseClient | null = getDb(), fetcher: typeof fetch = fetch): Promise<StandingDetails> {
  if (!adult) return { standing: "none" };
  const own = membershipState(adult, null, { own: true });
  if (own.kind === "active" && !adult.accessStartsAt) return details(own);
  if (!db) {
    // Nothing could be read, which is not the same as nothing paid. Keep what the session proves, without an offer.
    const known = details(own);
    return known.standing === "none" || known.standing === "ended" ? { ...known, standing: "unavailable" } : known;
  }
  // A subscription can be waiting for confirmation or closed even without an open session window.
  const { sub, state } = await readOwnMembership(db, adult).catch(() => ({ sub: undefined, state: own }));
  if (sub === undefined && own.kind === "expired") return { standing: "closed", state: own }; // No manual renewal on a failed read.
  if (state.kind !== "unpaid") {
    const payment = state.kind === "waiting" ? sub?.payments.find(p => !p.renewal)
      : state.kind === "refunded" ? sub?.payments.find(p => p.refunded) : sub?.payments[0];
    const found = details(state, payment);
    if (found.standing === "ended") {
      const next = await renewalUnderway(db, adult, fetcher);
      // Not knowing about a renewal takes away the offer, never what is known about the one that ended.
      return next === "none" ? found : next === "unavailable" ? { ...found, standing: next } : { standing: next };
    }
    if (state.kind !== "ended" || !await canRejoin(db, adult)) return found;
    // They may already have paid for the next one. If that can't be read, make no offer.
    const next = await openCheckout(db, adult, fetcher).catch(() => null);
    if (next === null || next === "unavailable") return found;
    return next === "none" ? { ...found, rejoin: true } : { standing: next };
  }
  try {
    const rows = await db.from("billing_intents").select("id,session_id,refunded,retired_at,paid_at")
      .eq("user_id", adult.id).eq("tier", "system");
    if (rows.error || !rows.data) return { standing: "unavailable" };
    const purchase = rows.data.find(row => row.refunded || (row.paid_at && !row.retired_at));
    if (purchase) return details(membershipState(adult, sub ?? null, { purchase, own: true }),
      sub === null ? purchase.paid_at : undefined);
    const standing = await openCheckout(db, adult, fetcher, "system", rows.data);
    if (standing !== "none") return { standing };
    return sub === undefined ? { standing: "unavailable" } : details(state);
  } catch { return { standing: "unavailable" }; }
}

type Underway = "confirming" | "pending" | "none" | "unavailable";

/** The same question for a one-off renewal, asked before one is offered or its page speaks of payment. Any doubt offers none. */
export async function renewalUnderway(db: SupabaseClient | null, adult: AccessUser, fetcher: typeof fetch = fetch): Promise<Underway> {
  if (!db) return "unavailable";
  return openCheckout(db, adult, fetcher, "stay-current").catch(() => "unavailable" as const);
}

/** What the payment provider says about a checkout with no payment on record yet. Read only. "none" only when that is known. */
async function openCheckout(db: SupabaseClient, adult: AccessUser, fetcher: typeof fetch, tier: CheckoutTier = "system",
  known?: { id: string; session_id: string | null; retired_at: string | null; paid_at: string | null }[]): Promise<Underway> {
  let rows = known;
  if (!rows) {
    const read = await db.from("billing_intents").select("id,session_id,refunded,retired_at,paid_at").eq("user_id", adult.id).eq("tier", tier);
    if (read.error || !read.data) throw new Error("billing_unavailable"); // Not the same as nothing paid for.
    rows = read.data;
  }
  const open = rows.find(row => !row.retired_at && !row.paid_at && typeof row.session_id === "string");
  const config = stripeConfig();
  if (!open?.session_id) return "none";
  // They were sent to pay, and we can't ask Stripe what happened.
  if (!config || !open.session_id.startsWith(`cs_${config.mode}_`)) return "unavailable";
  const session = await stripeRequest(config, `/v1/checkout/sessions/${open.session_id}`, undefined, undefined, fetcher);
  const live = config.mode === "live";
  if (session.object !== "checkout.session" || session.livemode !== live || session.id !== open.session_id ||
      session.client_reference_id !== open.id) return "unavailable";
  if (session.status === "open" || session.status === "expired") return "none";
  if (session.payment_status === "paid") return "confirming";
  const outcome = await unpaidCheckout(session, null, config, fetcher);
  return outcome === "paid" ? "confirming" : outcome === "processing" ? "pending" : outcome === "over" ? "none" : "unavailable";
}

/** Locked pages describe household access too. Checkout itself always uses the adult's own billing. */
export async function lockedMembership(adult: AccessUser | null): Promise<StandingDetails> {
  const db = getDb();
  const found = await purchaseDetails(adult, db, fetch);
  if (adult?.viaHousehold && !["waiting", "confirming", "pending"].includes(found.standing)) {
    return details(membershipState(adult, null));
  }
  // A missing billing row cannot turn a verified subscription into a one-off purchase.
  if (adult?.hasSubscriptionWindow && found.standing === "ended") return { standing: "closed", state: found.state };
  if (adult && db && (found.standing === "ended" || (found.standing === "unavailable" && found.state?.kind === "expired"))) {
    // Only a one-off membership can renew manually. Use its most recent unrefunded payment.
    const purchases = await accountPurchases(db, adult).catch(() => []);
    const paid = purchases.flatMap(p => p.tier !== "gift" && p.paid_at && !p.refunded ? [p.paid_at] : []);
    found.payment = paid.sort((a, b) => Date.parse(b) - Date.parse(a))[0];
  }
  return found;
}

export async function lockedStanding(adult: AccessUser | null): Promise<Standing> {
  return (await lockedMembership(adult)).standing;
}

/** The words for a standing, or null for none. A renewal that is still being taken has not ended the membership. */
export function standingWords({ standing, state }: StandingDetails, sales: boolean): string | null {
  if (standing === "none") return null;
  // Nobody is told they can start again while nothing can be bought (Astra R75 J01-3).
  if (standing === "ended" && !sales && state?.kind !== "expired") return membershipMessages.ended;
  // Until these are approved: a payment Stripe calls paid has been received, and nothing approved is true of one it is
  // still processing. Either way the page offers no second purchase.
  if (standing === "confirming" && !claimSignedOff("CLM-400-011")) return claimSignedOff("CLM-043") ? membershipMessages.waiting : null;
  if (standing === "pending" && !claimSignedOff("CLM-400-012")) return null;
  if (standing === "unavailable" && !claimSignedOff("CLM-400-100")) return null;
  if (standing === "past_due" && state) return state.message || null; // A paused membership is not a failed payment.
  return state?.kind === "expired" && state.source === "automatic" ? state.message : STANDING_WORDS[standing];
}

/** Plain words for each standing, shared by the locked library, /plan and checkout. Pages use standingWords, which
 * leaves out any still waiting for approval. */
export const STANDING_WORDS: Record<Exclude<Standing, "none">, string> = {
  closed: membershipMessages.ended,
  past_due: membershipMessages.past_due,
  waiting: membershipMessages.waiting,
  member: "This account already has the membership. There is nothing more to pay.",
  ended: "This account's membership has ended. You can start it again with one payment.",
  refunded: "This account's membership was refunded, so the members' pages are closed. It cannot be bought again here.",
  confirming: "We are confirming your payment. Reload in a moment to see your confirmation. There is no need to pay again.",
  pending: "Your payment is still being processed. The library opens once the payment has gone through and your confirmation has reached you. There is no need to pay again.",
  unavailable: "We can’t check your payment just now. Please don’t pay again. Reload your account in a few minutes.",
};
