import React from "react";
import { PurchaseNotes } from "./TrustNotes";
import Link from "next/link";
import { BuyBox } from "./BuyBox";
import { getCurrentUser } from "../lib/access";
import { getDb } from "../lib/db";
import { foundingEndedAt } from "../lib/billing/founding";
import { offer } from "../lib/offer";
import { unpaidMessage } from "../lib/billing/membership-state";
import { lockedMembership, type Standing, type StandingDetails } from "../lib/billing/standing";
import { StandingNote } from "./StandingNote";
import { endDateWords } from "../lib/membership";
import { RENEWAL_PATH } from "../lib/launch";
import { isMembersNoCheckout, salesShown } from "../lib/release";
import { confirmationWaitingFor, latestPurchaseCopyFor } from "../lib/notices/waiting";
import { ConfirmationDownload, ConfirmationGate } from "./notices/ConfirmationGate";

/**
 * The locked-library view (spec §7.6). Shown by the library hub to visitors
 * without access. Carries NO member content: only the way in (sign in) and the
 * buy box. Deep gated pages redirect here (via requireLibraryAccess) rather
 * than rendering content.
 */
export async function LibraryLocked({ returned = false }: { returned?: boolean } = {}) {
  const user = await getCurrentUser();
  // Team 12: a paid membership opens once its purchase confirmation has been given (CCR 2013 reg 16(4)(b)).
  const details = await lockedMembership(user);
  const { standing } = details;
  // Keep the saved-copy recovery path available even if the billing read failed.
  const waiting = user && (user.viaHousehold || standing === "waiting" || standing === "none")
    ? await confirmationWaitingFor(user.id) : null;
  if (waiting) {
    // Never put another invoice's deadline beside the copy the adult is about to save.
    const matched = typeof details.payment === "object" && details.payment.invoice === waiting.invoice;
    return <>
      <aside className="container narrow" aria-label="Membership status">
        <StandingNote standing="waiting" state={matched ? details.state : undefined} payment={matched ? details.payment : undefined} />
      </aside>
      <ConfirmationGate waiting={waiting} />
    </>;
  }
  if (user && standing === "none" && isMembersNoCheckout()) {
    const db = getDb();
    const endedAt = db && await foundingEndedAt(db, user.id).catch(() => null);
    if (endedAt) return <LibraryLockedView email={user.email} standing="ended" endsAt={endedAt} />;
  }
  // A refunded buyer keeps their record of the purchase.
  const record = user && standing === "refunded" ? await latestPurchaseCopyFor(user.id) : null;
  return <LibraryLockedView record={record?.invoice ?? null} email={user?.email ?? null} returned={returned} {...details} />;
}

/**
 * `email` is the signed-in adult's address, or null when nobody is signed in. `standing` comes from the
 * server for the signed-in adult, so a pending payment reads as pending in any browser (KW-A9).
 * The buy box shows only when nothing is under way.
 */
export function LibraryLockedView({ email, returned = false, standing = "none", state, payment, endsAt = null, record = null }:
  Partial<StandingDetails> & { email: string | null; returned?: boolean; endsAt?: string | null; record?: string | null }) {
  const shown: Standing = !email ? "none" : standing === "none" && returned ? "confirming" : standing;
  // r0m (members, no checkout): nothing here may offer a purchase. Invitees are pointed to their Founding Families code instead.
  const sales = salesShown();
  const endedGrant = shown === "ended" && !sales && !!endsAt;
  return (
    <main data-membership-state={email && shown === "none" ? "unpaid" : undefined}>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">Members only</p>
          <h1 className="page-title">This is part of the household membership.</h1>
          {shown === "none" && sales && <p className="page-lede">{offer.whatItIs}</p>}
          {!email ? (
            <p>Already a member? <Link href="/sign-in?next=/library">Sign in with your email</Link>.</p>
          ) : shown === "none" ? (
            <p role="status">Signed in as {email}. This account has no membership yet. {sales ? unpaidMessage() : "Nothing is being charged."}</p>
          ) : endedGrant ? (
            <p role="status">Your free year has ended. Membership can&apos;t be bought here at the moment.</p>
          ) : (
            <StandingNote standing={shown} state={state} payment={payment} />
          )}
          {shown === "ended" && endsAt && <p>It ended on {endDateWords(endsAt)}.</p>}
          {!email && (
            <p data-kw-store-only><Link className="button button-primary" href="/sign-in?next=/library">Sign in to your membership</Link></p>
          )}
          {shown === "refunded" && record && <ConfirmationDownload invoice={record} label="Download your record of purchase" />}
          {shown === "none" && sales && <BuyBox><PurchaseNotes surface="/library" /></BuyBox>}
          {shown === "none" && !sales && (
            <div className="buy-box" data-members-only>
              <p>Been invited? <Link className="button button-primary" href="/founding">Use your Founding Families code</Link></p>
              <p className="fine">Membership can&apos;t be bought here at the moment.</p>
            </div>
          )}
          {shown === "ended" && sales && <p data-kw-buy><Link className="button button-primary" href={RENEWAL_PATH}>Renew the membership</Link></p>}
          {email && (shown === "none" || endedGrant) && <p><Link href="/account">{sales ? "Purchase details and account controls" : "Account controls"}</Link></p>}
        </div>
      </section>
    </main>
  );
}
