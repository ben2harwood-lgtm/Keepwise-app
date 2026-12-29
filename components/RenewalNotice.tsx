import Link from "next/link";
import type { AccessUser } from "../lib/access";
import { membershipState, renewalMarker, type MembershipState } from "../lib/billing/membership-state";
import { purchaseDetails, readOwnMembership, renewalUnderway } from "../lib/billing/standing";
import { getDb } from "../lib/db";
import { RENEWAL_PATH } from "../lib/launch";
import { endDateWords, renewalOpen } from "../lib/membership";
import { foundingEnds, giftCoversAccess } from "../lib/billing/founding";
import { salesOpen } from "../lib/sales-open";
import { offersAllowed } from "../lib/billing/offers";
import { paymentsHere } from "../lib/billing/available";
import { stripePriceId } from "../lib/billing/fulfilment";

/**
 * Member pages link to the account for changes. Only a confirmed one-off purchase can use checkout.
 * `accountLinked`: the page already shows its own link to /account (the dashboard's "Your account"), so the bare
 * "Go to your account" line would only repeat it underneath.
 */
export async function renewalNotice(user: AccessUser | null, { accountLinked = false }: { accountLinked?: boolean } = {}) {
  if (!user) return null;
  const sales = await salesOpen() && await offersAllowed();
  let state: MembershipState;
  if (user.viaHousehold) {
    state = membershipState(user, null);
  } else {
    const db = getDb();
    if (!db) return null;
    const own = await readOwnMembership(db, user).catch(() => null);
    if (!own) return null;
    state = own.state;
    if (!own.sub && user.hasSubscriptionWindow) {
      return accountLinked ? null : <p data-membership-end><Link prefetch={false} href="/account">Go to your account</Link></p>;
    }
  }
  if (state.kind === "unpaid" && user.viaGift && user.accessEndsAt) {
    // A Founding Families year is free and invited. It has its own words and never offers a purchase.
    const db = getDb();
    const founding = db ? await foundingEnds(db, user.id).catch(() => null) : null;
    if (founding && !giftCoversAccess(user.accessEndsAt, founding)) return <p data-membership-end>Your free Founding Families year runs until {endDateWords(founding)}. It ends by itself and never charges you.</p>;
    // Their own first purchase may still be settling. Any doubt offers none.
    const buy = sales && renewalOpen(user.accessEndsAt) && (await purchaseDetails(user, db)).standing === "none";
    return <p data-membership-end>
      Your gift covers library access until {endDateWords(user.accessEndsAt)}. It does not renew.
      {buy && <span data-kw-buy> <Link prefetch={false} href="/checkout/system">Buy a membership</Link></span>}
    </p>;
  }
  if (!state.message) return null;
  const payments = state.control?.value === "resume" && await paymentsHere();
  // Only while there is something to sell, and no earlier renewal is still being settled.
  const renew = sales && "canRenew" in state && state.canRenew && stripePriceId("stay-current") !== null &&
    await renewalUnderway(getDb(), user) === "none";
  return <p data-membership-end data-membership={renewalMarker(state)} data-membership-state={state.kind}>
    {state.kind === "active" && state.source === "automatic" && <><strong>Household membership.</strong> </>}{state.message}
    {state.control && (state.kind === "past_due" || state.control.value !== "resume" || payments) && <> <Link prefetch={false} href="/account">{state.kind === "past_due" ? "See your options" : state.control.label}</Link></>}
    {renew &&
      <span data-kw-buy> <Link href={RENEWAL_PATH}>Renew the membership</Link></span>}
  </p>;
}
