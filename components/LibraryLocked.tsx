import React from "react";
import { PurchaseNotes } from "./TrustNotes";
import Link from "next/link";
import { BuyBox } from "./BuyBox";
import { AdultPage } from "./household/AdultPage";
import { adultTag } from "../lib/household/adult-tag";
import { getCurrentUser } from "../lib/access";
import { offer } from "../lib/offer";
import { unpaidMessage } from "../lib/billing/membership-state";
import { lockedMembership, type Standing, type StandingDetails } from "../lib/billing/standing";
import { claimSignedOff } from "../lib/trust/claims";
import { StandingNote } from "./StandingNote";
import { RefreshWhileConfirming } from "./RefreshWhileConfirming";
import { endDateWords } from "../lib/membership";
import { RENEWAL_PATH } from "../lib/launch";
import { salesOpen } from "../lib/sales-open";
import { offersAllowed } from "../lib/billing/offers";
import { APPLE_PAYWALL_PATH } from "../lib/apple-iap/config";
import { APPLE_MEMBERSHIP_LINK, appleOfferTo } from "../lib/apple-iap/link";
import { stripePriceId } from "../lib/billing/fulfilment";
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
  // The address and payment dates here are one adult's own, so the page is marked with whose it is (R73 J01-1).
  const own = (page: React.JSX.Element) => user ? <AdultPage owner={adultTag(user.id)}>{page}</AdultPage> : page;
  // Team 12: a paid membership opens once its purchase confirmation has been given (CCR 2013 reg 16(4)(b)).
  const details = await lockedMembership(user);
  const { standing } = details;
  // Keep the saved-copy recovery path available even if the billing read failed.
  const waiting = user && (user.viaHousehold || standing === "waiting" || standing === "none" || standing === "unavailable")
    ? await confirmationWaitingFor(user.id) : null;
  if (waiting) {
    // Never put another invoice's deadline beside the copy the adult is about to save.
    const matched = typeof details.payment === "object" && details.payment.invoice === waiting.invoice;
    return own(<>
      <aside className="container narrow" aria-label="Membership status">
        <StandingNote sales={false} standing="waiting" state={matched ? details.state : undefined} payment={matched ? details.payment : undefined} />
      </aside>
      <ConfirmationGate waiting={waiting} />
    </>);
  }
  // A refunded buyer keeps their record of the purchase.
  const record = user && standing === "refunded" ? await latestPurchaseCopyFor(user.id) : null;
  // "waiting" here means the payment is known but its confirmation isn't stored yet: Stripe sends the two separately.
  const confirming = user && (standing === "confirming" || standing === "waiting" || (standing === "none" && returned));
  // A one-off renewal has a price of its own. Without one there is nothing to offer.
  const open = await salesOpen();
  const allowed = await offersAllowed();
  const sales = open && allowed && (standing !== "ended" || stripePriceId("stay-current") !== null);
  return own(<>
    {confirming && <RefreshWhileConfirming />}
    <LibraryLockedView sales={sales} quiet={open && !allowed} apple={await appleOfferTo(user)} record={record?.invoice ?? null} email={user?.email ?? null} returned={returned} {...details} />
  </>);
}

/**
 * `email` is the signed-in adult's address, or null when nobody is signed in. `standing` comes from the
 * server for the signed-in adult, so a pending payment reads as pending in any browser (KW-A9).
 * The buy box shows only when nothing is under way. `quiet` is a store app while buying is open on the website: the page
 * neither offers a purchase nor says anything about buying. `apple`: the iPhone app while Apple sales are open
 * (lib/apple-iap/link.ts), where the way to a membership is the app's own purchase screen instead.
 */
export function LibraryLockedView({ email, sales, quiet = false, apple = false, returned = false, standing = "none", state, payment, rejoin, endsAt = null, record = null }:
  Partial<StandingDetails> & { email: string | null; sales: boolean; quiet?: boolean; apple?: boolean; returned?: boolean; endsAt?: string | null; record?: string | null }) {
  // Back from the payment page, but nothing shows a payment on this account: say so, and don't offer a second one straight away.
  // These four lines go on together or not at all. Until they are signed off, a return shows only the way to the account:
  // it proves no payment, and it must not say there is none or offer one.
  const back = Boolean(email) && standing === "none" && returned;
  const signedOff = ["CLM-400-003", "CLM-400-007", "CLM-400-008", "CLM-400-009"].every(id => claimSignedOff(id));
  // An ended membership may have just been bought again, and that payment may not have reached us yet.
  const unproved = back || (Boolean(email) && (standing === "closed" || standing === "ended") && returned);
  // Someone whose earlier payment we did confirm is never told we haven’t confirmed one.
  const unprovedHeading = back ? "We haven’t confirmed a payment for this account."
    : claimSignedOff("CLM-400-191") ? "We haven’t confirmed a new payment for this account." : "This is part of the household membership.";
  const shown: Standing = !email ? "none" : standing;
  const paying = shown === "confirming" || shown === "pending" || shown === "waiting";
  // r0m (members, no checkout) and the quiet opening: nothing here may offer a purchase. Invitees are pointed to their Founding Families code instead.
  return (
    <main data-membership-state={email && shown === "none" && !unproved ? "unpaid" : undefined}>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">{paying || unproved ? "Your membership" : "Members only"}</p>
          <h1 className="page-title">{shown === "waiting" && claimSignedOff("CLM-400-004") ? "We are confirming your membership."
            : paying && shown !== "waiting" && signedOff ? "We are confirming your payment." : unproved && signedOff ? unprovedHeading : "This is part of the household membership."}</h1>
          {shown === "none" && !unproved && sales && <p className="page-lede">{offer.whatItIs}</p>}
          {!email ? (
            <p>Already a member? <Link prefetch={false} href="/sign-in?next=/library">Sign in with your email</Link>.</p>
          ) : unproved ? (
            <div data-standing="unproved">
              {signedOff && <p role="status">If you have just paid, wait a moment and reload this page. Please don’t pay again.</p>}
              <Link prefetch={false} className="button button-primary" href="/account">Go to your account</Link>
              {signedOff && sales && <p data-kw-buy>If you left without paying, you can <Link prefetch={false} href="/pricing">go back to the prices</Link>.</p>}
            </div>
          ) : shown === "none" ? (
            <p role="status">Signed in as {email}. This account has no membership yet. {sales ? unpaidMessage() : "Nothing is being charged."}</p>
          ) : (
            <StandingNote standing={shown} state={state} payment={payment} rejoin={rejoin} sales={sales} />
          )}
          {shown === "ended" && !unproved && endsAt && <p>It ended on {endDateWords(endsAt)}.</p>}
          {!email && (
            <p data-kw-store-only><Link prefetch={false} className="button button-primary" href="/sign-in?next=/library">Sign in to your membership</Link></p>
          )}
          {shown === "refunded" && record && <ConfirmationDownload invoice={record} label="Download your record of purchase" />}
          {(shown === "none" || shown === "ended") && !unproved && apple && (
            <p data-apple-offer><Link prefetch={false} className="button button-primary" href={APPLE_PAYWALL_PATH}>{APPLE_MEMBERSHIP_LINK}</Link></p>
          )}
          {shown === "none" && !unproved && !sales && !quiet && !apple && (
            <div data-members-only>
              <p>Been invited? <Link prefetch={false} className="button button-primary" href="/founding">Use your Founding Families code</Link></p>
              <p className="fine">Membership can’t be bought here at the moment.</p>
            </div>
          )}
          {shown === "none" && !unproved && <BuyBox sales={sales}><PurchaseNotes surface="/library" /></BuyBox>}
          {shown === "ended" && !unproved && sales && <p data-kw-buy><Link className="button button-primary" href={RENEWAL_PATH}>Renew the membership</Link></p>}
          {shown === "ended" && !unproved && !sales && !quiet && !apple && <p>Membership can’t be bought here at the moment.</p>}
          {email && shown === "none" && !unproved && <p><Link prefetch={false} href="/account">{sales ? "Purchase details and account controls" : "Account controls"}</Link></p>}
        </div>
      </section>
    </main>
  );
}
