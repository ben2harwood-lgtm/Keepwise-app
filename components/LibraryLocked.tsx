import React from "react";
import Link from "next/link";
import { BuyBox } from "./BuyBox";
import { getCurrentUser } from "../lib/access";
import { checkoutConfig } from "../lib/checkout";
import { offer } from "../lib/offer";
import { lockedStanding, STANDING_WORDS, type Standing } from "../lib/billing/standing";
import { RefundedHelp } from "./StandingNote";
import { endDateWords } from "../lib/membership";
import { RENEWAL_PATH } from "../lib/launch";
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
  const standing = await lockedStanding(user);
  // Keep the saved-copy recovery path available even if the billing read failed.
  const waiting = user && (user.viaHousehold || standing === "waiting" || standing === "none")
    ? await confirmationWaitingFor(user.id) : null;
  if (waiting) return <ConfirmationGate waiting={waiting} />;
  // A refunded buyer keeps their record of the purchase.
  const record = user && standing === "refunded" ? await latestPurchaseCopyFor(user.id) : null;
  return <LibraryLockedView record={record?.invoice ?? null} email={user?.email ?? null} returned={returned} standing={standing}
    endsAt={user?.accessEndsAt ?? null} />;
}

/**
 * `email` is the signed-in adult's address, or null when nobody is signed in. `standing` comes from the
 * server for the signed-in adult, so a pending payment reads as pending in any browser (KW-A9).
 * The buy box shows only when nothing is under way.
 */
export function LibraryLockedView({ email, returned = false, standing = "none", endsAt = null, record = null }:
  { email: string | null; returned?: boolean; standing?: Standing; endsAt?: string | null; record?: string | null }) {
  const shown: Standing = !email ? "none" : standing === "none" && returned ? "confirming" : standing;
  return (
    <main>
      <section className="page-hero">
        <div className="container narrow">
          <p className="eyebrow">Members only</p>
          <h1 className="page-title">This is part of the {checkoutConfig("system").label}.</h1>
          <p className="page-lede">{offer.whatItIs}</p>
          {email ? (
            <p role="status">{shown !== "none" ? STANDING_WORDS[shown] : `Signed in as ${email}. This account has no membership yet.`}
              {shown === "ended" && endsAt ? ` It ended on ${endDateWords(endsAt)}.` : null}</p>
          ) : (
            <p>
              Already a member? <Link href="/sign-in?next=/library">Sign in with your email</Link>.
            </p>
          )}
          {!email && (
            <p data-kw-store-only><Link className="button button-primary" href="/sign-in?next=/library">Sign in to your membership</Link></p>
          )}
          {shown === "refunded" && <RefundedHelp />}
          {shown === "refunded" && record && <ConfirmationDownload invoice={record} label="Download your record of purchase" />}
          {shown === "none" && <BuyBox />}
          {shown === "ended" && <p data-kw-buy><Link className="button button-primary" href={RENEWAL_PATH}>Renew the membership</Link></p>}
          {email && <p><Link href="/account">Purchase details and account controls</Link></p>}
        </div>
      </section>
    </main>
  );
}
