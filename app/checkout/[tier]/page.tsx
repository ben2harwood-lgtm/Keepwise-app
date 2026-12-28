import React from "react";
import { PurchaseNotes } from "../../../components/TrustNotes";
import styles from "../../member.module.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AdultPage } from "../../../components/household/AdultPage";
import { adultTag } from "../../../lib/household/adult-tag";
import { SiteFooter } from "../../../components/SiteFooter";
import { SiteHeader } from "../../../components/SiteHeader";
import { canSell, legalReady, libraryRequirements, paymentMethod, sellerDisclosure, supplyLimits } from "../../../lib/legal";
import { brand } from "../../../lib/brand";
import { checkoutConfig, checkoutPath, keyInfo, HOUSEHOLD_LINE, BUYER_FIELD, buyerTag, isCheckoutTier, START_NOW_FIELD, startNowWording, checkoutOpenNow } from "../../../lib/checkout";

import { gbpPence, isOfferedPlan, plans } from "../../../lib/pricing";
import { localBillingUrl } from "../../../lib/billing/local";
import { getDb } from "../../../lib/db";
import { getAdultSession } from "../../../lib/auth/session";
import { ownEndsAt } from "../../../lib/access";
import { offer, concernLinks } from "../../../lib/offer";
import { stripePriceId } from "../../../lib/billing/fulfilment";
import { paymentsHere } from "../../../lib/billing/available";
import { familyNote, plannedTerms, renewalNote as oneOffNote } from "../../../lib/billing/checkout-copy";
import { claimSignedOff } from "../../../lib/trust/claims";
import { purchaseDetails, renewalUnderway, standingWords, type StandingDetails } from "../../../lib/billing/standing";
import { RefundedHelp } from "../../../components/StandingNote";
import { accessOpen, endDateWords, renewalOpen, RENEWAL_WINDOW_DAYS } from "../../../lib/membership";
import { RENEWAL_PATH } from "../../../lib/launch";

export const dynamic = "force-dynamic";

// The same approved line as /terms (CLM-027).
const CLOSED = "Checkout is closed. We plan to offer membership, but you cannot buy it here yet.";

function selectedPlan(tier: string, requested?: string | string[]) {
  if (tier !== "system" && requested !== undefined) return null;
  const plan = requested ?? "family-year";
  return isOfferedPlan(plan) ? plan : null;
}

export async function generateMetadata(props: {
  params: Promise<{ tier: string }>;
  searchParams?: Promise<{ plan?: string | string[] }>;
}): Promise<Metadata> {
  const params = await props.params;
  if (!isCheckoutTier(params.tier)) return { title: "Checkout" };
  const plan = selectedPlan(params.tier, (await props.searchParams)?.plan);
  if (!plan) return { title: "Checkout" };
  return { title: `${checkoutConfig(params.tier, plan).label} checkout` };
}

export default async function CheckoutPage(props: { params: Promise<{ tier: string }>; searchParams?: Promise<{ plan?: string | string[]; refused?: string | string[] }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  if (!isCheckoutTier(params.tier)) notFound();

  const plan = selectedPlan(params.tier, searchParams?.plan);
  if (!plan) notFound();
  const config = checkoutConfig(params.tier, plan);
  const billing = await paymentsHere();
  const local = Boolean(localBillingUrl()) && params.tier === "system" && plan === "family-year";
  const ready = local ? canSell() : billing !== null && stripePriceId(params.tier, plan) !== null;
  let found: StandingDetails = { standing: "none" };
  // KW-A8D renewal: why it is not offered (null when it is), and when access ends (only while the setting is on).
  let renewalNote: string | null = null;
  let endsAt: string | null = null;
  let adult: string | null = null;
  let buyer: string | null = null;
  if (ready) {
    const session = await getAdultSession();
    if (session.status !== "authenticated") redirect(`/sign-in?next=${encodeURIComponent(checkoutPath(params.tier, plan))}`);
    // Already a member, refunded or a payment under way: no second checkout is offered (KW-A9).
    const user = session.user;
    adult = adultTag(user.id);
    buyer = buyerTag(params.tier, user);
    if (params.tier === "system") found = await purchaseDetails(user);
    // A saved renewal link or a lapsed purchase must not send subscribers or covered adults to one-off payment.
    if ((params.tier === "stay-current" || found.standing === "ended") && (user.hasSubscriptionWindow || user.viaHousehold)) {
      redirect("/account");
    }
    if (params.tier === "stay-current") {
      endsAt = ownEndsAt(user);
      if (!user.hasPaidPurchase) {
        found = await purchaseDetails(user);
        if (found.standing === "none") renewalNote = "Renewal is for an account that already has the membership.";
      } else if (!endsAt) renewalNote = "This membership does not end, so there is nothing to renew.";
      else if (!renewalOpen(endsAt)) {
        renewalNote = `Your membership runs until ${endDateWords(endsAt)}. Renewal opens ${RENEWAL_WINDOW_DAYS} days before that date.`;
      } else {
        // An earlier renewal may already be paid or on its way: never offer another, or say nothing was charged.
        const underway = await renewalUnderway(getDb(), user);
        if (underway !== "none") found = { standing: underway };
      }
    }
  }
  // A membership that is over and can be bought again gets the same checkout as a first one.
  const standing = found.rejoin ? "none" : found.standing;
  const recurring = !local && params.tier === "system";
  // Prices and plan details never show without the seller's own details beside them (Astra R75 J01-4).
  const seller = canSell();
  // One reading of the clock for the pause, the key information and the tick, so the page shows one set of words.
  const now = new Date();
  const offered = ready && standing === "none" && !renewalNote;
  const paused = offered && !checkoutOpenNow(now);
  const available = offered && !paused;
  const testing = ready && (local || billing?.mode === "test");
  const note = params.tier === "system" ? familyNote(plan) : oneOffNote();
  const testNote = claimSignedOff("CLM-400-082") ? "Test checkout. No real money has been taken." : "Test mode. No real money is taken.";
  const refused = searchParams?.refused === "1";
  const startMissing = searchParams?.refused === "start";
  const wordingChanged = searchParams?.refused === "changed";
  const startNow = startNowWording(now, plan);
  const renewalStart = endsAt && available ? (accessOpen(endsAt)
    ? `Your membership runs until ${endDateWords(endsAt)}. The new period starts on that date.`
    : `Your membership ended on ${endDateWords(endsAt)}. The new period starts when you pay.`) : null;
  const lede = standing !== "none" ? standingWords({ ...found, standing }, ready && (standing !== "ended" || stripePriceId("stay-current") !== null))
    : renewalNote ? renewalNote
    : paused ? (claimSignedOff("CLM-400-086") ? "Checkout is paused. Please come back after midnight UK time. Nothing has been charged."
      : "Checkout pauses from 11.15pm on 31 December while the new year’s terms start. Please come back after midnight. Nothing has been charged.")
    // A refusal while the sale is closed is not a passing fault, so it does not say to try again (KW-STAGE-END N3).
    : startMissing && ready ? "Nothing was charged. To continue, tick the box to say you want your membership to start straight away."
    : wordingChanged && ready ? "Nothing was charged. The words below changed since this page opened. Please read them and tick the box again."
    : refused && ready ? "We could not start checkout just now. Nothing was charged. Please try again in a few minutes."
    // Anyone can open this address, so it speaks only for this page.
    : refused ? `${claimSignedOff("CLM-400-088") ? "No payment was taken through this page. " : ""}${CLOSED}`
    : available ? (testing ? testNote : "Continue to payment for your household membership.")
    : CLOSED;

  const content = (
      <main className={`kw-backdrop ${styles.screen}`}>
        <section className="container narrow">
          <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
            <p className="eyebrow">Checkout</p>
            <h1 className="page-title">{config.label} checkout</h1>
            {lede && <p className="page-lede" role={standing !== "none" || renewalNote || paused || refused || startMissing || wordingChanged ? "status" : undefined}>{lede}</p>}
            {testing && lede !== testNote && <p data-test-billing>{testNote}</p>}
            <div className="trust-rail">
              {seller && <span className="chip chip-green" data-kw-buy>{config.price}</span>}
              {ready && <><span className="chip">Sign-in required</span>
              <span className="chip chip-copper">18+ parent/carer confirmation required</span></>}
            </div>
            {legalReady() && <p className="fine">Seller: {sellerDisclosure}</p>}
          </div>
        </section>

        <section>
          <div className="container narrow">
            {standing !== "none" || renewalNote ? <article className="kw-glass" data-standing={standing !== "none" ? standing : "renewal-closed"}>
              <h2>{config.label}</h2>
              {standing === "refunded" && <RefundedHelp />}
              <p className={styles.actions}>
                {standing === "member" ? <Link className="button button-primary" href="/library/first-phone">Go to your set-up steps</Link>
                  : standing === "ended" && stripePriceId("stay-current") ? <Link className="button button-primary" href={RENEWAL_PATH} data-kw-buy>Renew the membership</Link>
                  : <Link className="button button-primary" href="/account">Go to your account</Link>}
                {" "}<Link className="button button-secondary" href="/">Back to the home page</Link>
              </p>
            </article> : <article className="kw-glass">
              <h2>{available ? "Your membership" : config.label}</h2>
              {available && <>
                <p>{paymentMethod} {supplyLimits}</p>
                <p>{libraryRequirements}</p>
              </>}
              {seller && params.tier === "system" && <nav aria-label="Choose your membership" data-kw-buy>
                {Object.keys(plans).filter(isOfferedPlan).map(id => <p key={id}>
                  <Link href={checkoutPath("system", id)} aria-current={id === plan ? "page" : undefined}>
                    {plans[id].name} · {gbpPence(plans[id].pence)} a {plans[id].interval}
                  </Link>
                </p>)}
              </nav>}
              {seller && note && <p data-kw-buy>{note}</p>}
              {seller && !available && params.tier === "system" && plannedTerms() && <p data-kw-buy>{plannedTerms()}</p>}
              {renewalStart && <p data-renewal-start>{renewalStart}</p>}
              {available ? <>
                <p>{offer.refund}</p>
                <p className="fine">{offer.boundary}. If you have a current concern, contact{" "}
                  {concernLinks.map((link, index) => <span key={link.href}>
                    {index > 0 && " or "}<a href={link.href} rel="noopener noreferrer">{link.label}</a>
                  </span>)}.
                </p>
                {params.tier !== "system" && <p>Read the full terms on <Link href="/terms#cancelling">cancelling and refunds</Link> and{" "}
                  <Link href="/terms#consumer-rights">your consumer rights</Link>.</p>}
                <p>By continuing you agree to the <Link href="/terms">terms</Link>. Read our <Link href="/privacy">privacy notice</Link>.</p>
              </> : null}
              {claimSignedOff("CLM-400-005") && <p className="fine">
                Please don’t add your child’s name, school, messages or accounts when you pay. We don’t need them.
              </p>}
              {available && params.tier === "system" && <section className="card" data-key-info data-kw-buy aria-labelledby="key-info-heading"
                style={{ marginBlock: 24, padding: 20 }}>
                <h3 id="key-info-heading">Key information before you pay</h3>
                <ul style={{ display: "grid", gap: 12, marginBottom: 16 }}>{keyInfo(now, plan).map(line => <li key={line}>{line}</li>)}</ul>
                <p>Read the full terms on <Link href="/terms#cancelling">cancelling and refunds</Link> and{" "}
                  <Link href="/terms#consumer-rights">your consumer rights</Link>.</p>
              </section>}
              {available && params.tier === "system" && <p data-kw-buy>{HOUSEHOLD_LINE}</p>}
              {available && <form action={local ? "/api/billing/local" : "/api/billing/checkout"} method="post" data-kw-buy>
                <input type="hidden" name={local ? "action" : "tier"} value={local ? "start" : params.tier} />
                {recurring && <input type="hidden" name="plan" value={plan} />}
                {!local && buyer && <input type="hidden" name={BUYER_FIELD} value={buyer} />}
                <p className="start-now">
                  <label><input type="checkbox" name={START_NOW_FIELD} value={startNow.version} required data-start-now />{" "}{startNow.label}</label>
                </p>
                {!local && params.tier === "system" && <PurchaseNotes surface="/checkout/system" />}
                <button className="button button-primary" type="submit"
                  name={recurring ? "interval" : undefined} value={recurring ? plans[plan].interval : undefined}
                  aria-describedby={recurring ? "billing-interval" : undefined}>
                  {testing ? "Continue to test checkout" : "Continue to checkout"}
                </button>
                {recurring && <strong id="billing-interval"> · {gbpPence(plans[plan].pence)} a {plans[plan].interval}</strong>}
              </form>}
              <p className={styles.actions}>
                <Link className="button button-secondary" href="/pricing" data-kw-buy>
                  Back to pricing
                </Link>{" "}
                <Link className="button button-secondary" href="/start">
                  Answer the questions first, free
                </Link>
              </p>
            </article>}
          </div>
        </section>
      </main>
  );
  return (
    <>
      <SiteHeader descriptor="Checkout" />
      {adult ? <AdultPage owner={adult}>{content}</AdultPage> : content}
      <SiteFooter
        companySurface="/checkout/[tier]"
        note={ready ? `${brand.name} household membership.` : undefined}
      />
    </>
  );
}
