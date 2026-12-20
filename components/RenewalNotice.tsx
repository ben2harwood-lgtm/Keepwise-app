import Link from "next/link";
import type { AccessUser } from "../lib/access";
import { membershipState, renewalMarker, type MembershipState } from "../lib/billing/membership-state";
import { readOwnMembership } from "../lib/billing/standing";
import { getDb } from "../lib/db";
import { RENEWAL_PATH } from "../lib/launch";
import { endDateWords, renewalOpen } from "../lib/membership";

/** Member pages link to the account for changes. Only a confirmed one-off purchase can use checkout. */
export async function renewalNotice(user: AccessUser | null) {
  if (!user) return null;
  let state: MembershipState;
  if (user.viaHousehold) {
    state = membershipState(user, null);
  } else {
    const db = getDb();
    if (!db) return null;
    let sub;
    try { ({ sub, state } = await readOwnMembership(db, user)); }
    catch { return null; }
    if (!sub && user.hasSubscriptionWindow) {
      return <p data-membership-end><Link href="/account">Go to your account</Link></p>;
    }
  }
  if (state.kind === "unpaid" && user.viaGift && user.accessEndsAt) {
    return <p data-membership-end>
      Your gift covers library access until {endDateWords(user.accessEndsAt)}. It does not renew.
      {renewalOpen(user.accessEndsAt) && <span data-kw-buy> <Link href="/checkout/system">Buy a membership</Link></span>}
    </p>;
  }
  if (!state.message) return null;
  return <p data-membership-end data-membership={renewalMarker(state)} data-membership-state={state.kind}>
    {state.kind === "active" && state.source === "automatic" && <><strong>Household membership</strong> </>}{state.message}
    {state.control && <> <Link href="/account">{state.kind === "past_due" ? "End now" : state.control.label}</Link></>}
    {"canRenew" in state && state.canRenew &&
      <span data-kw-buy> <Link href={RENEWAL_PATH}>Renew the membership</Link></span>}
  </p>;
}
