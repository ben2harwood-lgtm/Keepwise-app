/**
 * Does this signed-in adult hold an active KeepWise Family Plus membership of their own?
 *
 * The one shared answer for Plus-only features. Inert until a feature calls it. Alongside membership
 * state, require both the adult's verified access window and a paid Plus invoice to cover now.
 * Anything unclear fails closed. Plus is not on sale yet, so today nobody can hold it.
 *
 * Holds: own Plus subscription active, or cancelling within its paid period (with or without gift cover).
 * Refused: signed out; household cover; no subscription (including gift only); Family or unknown plan;
 * no matching checkout record; refunded; past due; ended; expired; waiting; no paid, unrefunded Plus invoice.
 * The server wrapper also refuses on any read error or missing database.
 */
import { accessStarted, ownEndsAt, type AccessUser } from "../access";
import type { AccountPurchase } from "../billing/account";
import type { MemberSubscription } from "../billing/membership-account";
import { membershipState, type MembershipState } from "../billing/membership-state";
import { accessOpen } from "../membership";
import { isPlan, plans } from "../pricing";

export type FamilyPlusDenied =
  | "signed_out" | "household" | "no_subscription" | "not_plus" | "no_purchase" | "no_plus_payment"
  | Exclude<MembershipState["kind"], "active" | "cancelling">;
export type FamilyPlusEntitlement = { holds: true } | { holds: false; reason: FamilyPlusDenied };

export interface FamilyPlusFacts {
  /** The checkout record behind the subscription (billing_intents row whose id is sub.intentId). */
  purchase?: Pick<AccountPurchase, "id" | "paid_at" | "refunded">;
  now?: number;
}

const deny = (reason: FamilyPlusDenied): FamilyPlusEntitlement => ({ holds: false, reason });

export function familyPlusEntitlement(
  adult: AccessUser | null | undefined, sub: MemberSubscription | null | undefined, facts: FamilyPlusFacts = {},
): FamilyPlusEntitlement {
  if (!adult) return deny("signed_out");
  // Household cover is another adult's membership. A gift can coexist with the adult's own Plus.
  if (adult.viaHousehold) return deny("household");
  if (!sub) return deny("no_subscription");
  if (!isPlan(sub.plan) || plans[sub.plan].tier !== "plus") return deny("not_plus");
  const purchase = facts.purchase?.id === sub.intentId ? facts.purchase : undefined;
  if (!purchase) return deny("no_purchase");

  const now = facts.now ?? Date.now();
  const state = membershipState(adult, sub, { purchase, own: true, now });
  // Cancelling still runs to the paid period end.
  if (state.kind !== "active" && state.kind !== "cancelling") return deny(state.kind);
  // A manual or covered window here is the Family period left after a Plus refund, never Plus.
  if (state.source !== "automatic") return deny("not_plus");
  // The displayed subscription end can advance before the renewal invoice arrives.
  const end = ownEndsAt(adult);
  if (!end || !accessOpen(end, now)) return deny("expired");
  if (!accessStarted(adult, now)) return deny("waiting");
  if (!sub.payments.some(p => !p.refunded && p.plan === "plus-year" &&
    Date.parse(p.paidAt) <= now && now < Date.parse(p.periodEnd))) return deny("no_plus_payment");
  return { holds: true };
}

export function holdsFamilyPlus(
  adult: AccessUser | null | undefined, sub: MemberSubscription | null | undefined, facts: FamilyPlusFacts = {},
): boolean {
  return familyPlusEntitlement(adult, sub, facts).holds;
}
