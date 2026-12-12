import Link from "next/link";
import type { AccessUser } from "../lib/access";
import { renewalState, subscriptionDetails } from "../lib/billing/membership-account";
import { getDb } from "../lib/db";
import { RENEWAL_PATH } from "../lib/launch";
import { renewalOpen } from "../lib/membership";

/** Member pages link to the account for changes. Only a confirmed one-off purchase can use checkout. */
export async function renewalNotice(user: AccessUser | null) {
  if (!user) return null;
  let sub = null;
  if (!user.viaHousehold) {
    const db = getDb();
    if (!db || !user.hasPaidPurchase) return null;
    try { sub = await subscriptionDetails(db, user); }
    catch { return null; }
  }
  const state = renewalState(sub, user);
  if (!state.message) return null;
  return <p data-membership-end data-membership={state.kind}>
    {state.kind === "renews" && <><strong>Household membership</strong> </>}{state.message}
    {state.control && <> <Link href="/account">{state.kind === "past_due" ? "End now" : state.control.label}</Link></>}
    {state.kind === "one-off" && renewalOpen(user.accessEndsAt) &&
      <span data-kw-buy> <Link href={RENEWAL_PATH}>Renew the membership</Link></span>}
  </p>;
}
