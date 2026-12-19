/**
 * Does this signed-in adult hold an active KeepWise Family Plus membership of their own?
 *
 * The one shared answer for Plus-only features. Inert until a feature calls it. Billing rules are not
 * repeated here: the membership's state comes from lib/billing/membership-state.ts, and this only adds
 * that the adult's own subscription is on the Plus plan with a paid, unrefunded Plus invoice.
 * Anything unclear fails closed. Plus is not on sale yet, so today nobody can hold it.
 *
 * Holds: own Plus subscription active, or cancelling within its paid period (with or without gift cover).
 * Refused: signed out; household cover; no subscription (including gift only); Family or unknown plan;
 * no matching checkout record; refunded; past due; ended; expired; waiting; no paid, unrefunded Plus invoice.
 * The server wrapper also refuses on any read error or missing database.
 */
import type { AccessUser } from "../access";
import type { AccountPurchase } from "../billing/account";
import type { MemberSubscription } from "../billing/membership-account";
import { membershipState, type MembershipState } from "../billing/membership-state";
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
  // Household cover is another adult's membership, never this adult's Plus. Gift cover grants nothing either,
  // but an adult who also pays for Plus keeps it: membershipState reads their own paid window, not the gift's.
  if (adult.viaHousehold) return deny("household");
  if (!sub) return deny("no_subscription");
  if (!isPlan(sub.plan) || plans[sub.plan].tier !== "plus") return deny("not_plus");
  const purchase = facts.purchase?.id === sub.intentId ? facts.purchase : undefined;
  if (!purchase) return deny("no_purchase");

  const state = membershipState(adult, sub, { purchase, own: true, now: facts.now });
  // Cancelling still runs to the paid period end.
  if (state.kind !== "active" && state.kind !== "cancelling") return deny(state.kind);
  // A manual or covered window here is the Family period left after a Plus refund, never Plus.
  if (state.source !== "automatic") return deny("not_plus");
  if (!sub.payments.some(p => !p.refunded && p.plan === "plus-year")) return deny("no_plus_payment");
  return { holds: true };
}

export function holdsFamilyPlus(
  adult: AccessUser | null | undefined, sub: MemberSubscription | null | undefined, facts: FamilyPlusFacts = {},
): boolean {
  return familyPlusEntitlement(adult, sub, facts).holds;
}
