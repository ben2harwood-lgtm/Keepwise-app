import React from "react";
import { PurchaseNotes } from "../../../components/TrustNotes";
import styles from "../../member.module.css";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SiteFooter } from "../../../components/SiteFooter";
import { SiteHeader } from "../../../components/SiteHeader";
import { canSell, libraryRequirements, paymentMethod, sellerDisclosure, supplyLimits } from "../../../lib/legal";
import { brand } from "../../../lib/brand";
import { checkoutConfig, checkoutPath, firstRenewalDate, keyInfo, isCheckoutTier, liveCheckoutAllowed, START_NOW_FIELD, startNowWording, checkoutOpenNow } from "../../../lib/checkout";

import { gbpPence, isOfferedPlan, plans } from "../../../lib/pricing";
import { localBillingUrl } from "../../../lib/billing/local";
import { getAdultSession } from "../../../lib/auth/session";
import { ownEndsAt } from "../../../lib/access";
import { offer, concernLinks, paymentTerms } from "../../../lib/offer";
import { stripeConfig, stripePriceId } from "../../../lib/billing/fulfilment";
import { claimSignedOff } from "../../../lib/trust/claims";
import { purchaseDetails, standingWords, type StandingDetails } from "../../../lib/billing/standing";
import { RefundedHelp } from "../../../components/StandingNote";
import { accessOpen, endDateWords, renewalOpen, RENEWAL_WINDOW_DAYS } from "../../../lib/membership";
import { RENEWAL_PATH } from "../../../lib/launch";

export const dynamic = "force-dynamic";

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
  const billing = stripeConfig();
  const local = Boolean(localBillingUrl()) && params.tier === "system" && plan === "family-year";
  const ready = canSell() && (Boolean(billing) || local) && (local || stripePriceId(params.tier, plan) !== null) && (local || liveCheckoutAllowed(billing?.mode));
  let found: StandingDetails = { standing: "none" };
  // KW-A8D renewal: why it is not offered (null when it is), and when access ends (only while the setting is on).
  let renewalNote: string | null = null;
  let endsAt: string | null = null;
  if (ready) {
    const session = await getAdultSession();
    if (session.status !== "authenticated") redirect(`/sign-in?next=${encodeURIComponent(checkoutPath(params.tier, plan))}`);
    // Already a member, refunded or a payment under way: no second checkout is offered (KW-A9).
    const user = session.user;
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
      }
    }
  }
  // A membership that is over and can be bought again gets the same checkout as a first one.
  const standing = found.rejoin ? "none" : found.standing;
  const recurring = !local && params.tier === "system";
  const available = ready && standing === "none" && !renewalNote;
  const refused = searchParams?.refused === "1";
  const startMissing = searchParams?.refused === "start";
  const wordingChanged = searchParams?.refused === "changed";
  // One reading of the clock for the key information and the tick, so the page shows one set of words.
  const now = new Date();
  const startNow = startNowWording(now, plan);
  const renewalStart = endsAt && available ? (accessOpen(endsAt)
    ? `Your membership runs until ${endDateWords(endsAt)}. The new period starts on that date.`
    : `Your membership ended on ${endDateWords(endsAt)}. The new period starts when you pay.`) : null;
  const lede = standing !== "none" ? standingWords({ ...found, standing })
    : renewalNote ? renewalNote
    // A refusal while the sale is closed is not a passing fault, so it does not say to try again (KW-STAGE-END N3).
    : startMissing && ready ? "Nothing was charged. To continue, tick the box to say you want your membership to start straight away."
    : wordingChanged && ready ? (checkoutOpenNow(now)
      ? "Nothing was charged. The words below changed since this page opened. Please read them and tick the box again."
      : "Nothing was charged. Checkout pauses from 11.15pm on 31 December while the new year’s terms start. Please come back after midnight.")
    : refused && ready ? "We could not start checkout just now. Nothing was charged. Please try again in a few minutes."
    : refused ? "Checkout is not open yet, so nothing was charged. It opens when the details below are ready."
    : available ? ((local || billing?.mode === "test") ? "Test mode. No real money is taken." : "Continue to payment for your household membership.")
    : "Checkout is unavailable while service configuration and launch terms are being checked. This preview does not take payment.";

  return (
    <>
      <SiteHeader descriptor="Checkout" />
      <main className={`kw-backdrop ${styles.screen}`}>
        <section className="container narrow">
          <div className={`kw-glass kw-glass--tinted ${styles.intro}`}>
            <p className="eyebrow">{available ? "Checkout" : "Checkout setup"}</p>
            <h1 className="page-title">{config.label} checkout</h1>
            <p className="page-lede" role={standing !== "none" || renewalNote || refused || startMissing || wordingChanged ? "status" : undefined}>{lede}</p>
            <div className="trust-rail">
              <span className="chip chip-green" data-kw-buy>{config.price}</span>
              <span className="chip">Sign-in required</span>
              <span className="chip chip-copper">18+ parent/carer confirmation required</span>
            </div>
            <p className="fine">Seller: {sellerDisclosure}</p>
          </div>
        </section>

        <section>
          <div className="container narrow">
            {standing !== "none" || renewalNote ? <article className="kw-glass" data-standing={standing !== "none" ? standing : "renewal-closed"}>
              <h2>{config.label}</h2>
              {standing === "refunded" && <RefundedHelp />}
              <p className={styles.actions}>
                {standing === "member" ? <Link className="button button-primary" href="/library/first-phone">Go to your set-up steps</Link>
                  : standing === "ended" ? <Link className="button button-primary" href={RENEWAL_PATH} data-kw-buy>Renew the membership</Link>
                  : <Link className="button button-primary" href="/account">Go to your account</Link>}
                {" "}<Link className="button button-secondary" href="/">Back to the home page</Link>
              </p>
            </article> : <article className="kw-glass">
              <h2>{available ? "Your membership" : "Before this goes live"}</h2>
              {available && params.tier === "system" && <>
                <p>{paymentMethod} {supplyLimits}</p>
                <p>{libraryRequirements}</p>
              </>}
              {params.tier === "system" && <nav aria-label="Choose your membership" data-kw-buy>
                {Object.keys(plans).filter(isOfferedPlan).map(id => <p key={id}>
                  <Link href={checkoutPath("system", id)} aria-current={id === plan ? "page" : undefined}>
                    {plans[id].name} · {gbpPence(plans[id].pence)} a {plans[id].interval}
                  </Link>
                </p>)}
              </nav>}
              <p data-kw-buy>{config.note}</p>
              {!available && params.tier === "system" && <p data-kw-buy>
                If you pay today (UK time), your first renewal is on {firstRenewalDate(now, plans[plan].interval)}. {paymentTerms}
              </p>}
              {renewalStart && <p data-renewal-start>{renewalStart}</p>}
              {available ? <>
                <p>{offer.refund}</p>
                <p className="fine">{offer.boundary}. If you have a current concern, contact{" "}
                  {concernLinks.map((link, index) => <span key={link.href}>
                    {index > 0 && " or "}<a href={link.href} rel="noopener noreferrer">{link.label}</a>
                  </span>)}.
                </p>
                <p>By continuing you agree to the <Link href="/terms">terms</Link>. Read our <Link href="/privacy">privacy notice</Link>.</p>
              </> : <p>
                Tax treatment, renewal method, cancellation and refund terms need
                approval before checkout can open. A configured payment link alone
                cannot enable payment or grant access.
              </p>}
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
              {available && !checkoutOpenNow(now) && <p data-checkout-paused>Checkout pauses from 11.15pm on 31 December while the new year’s terms start. Please come back after midnight. Nothing has been charged.</p>}
              {available && checkoutOpenNow(now) && <form action={local ? "/api/billing/local" : "/api/billing/checkout"} method="post" data-kw-buy>
                <input type="hidden" name={local ? "action" : "tier"} value={local ? "start" : params.tier} />
                {recurring && <input type="hidden" name="plan" value={plan} />}
                <p className="start-now">
                  <label><input type="checkbox" name={START_NOW_FIELD} value={startNow.version} required data-start-now />{" "}{startNow.label}</label>
                </p>
                {!local && params.tier === "system" && <PurchaseNotes surface="/checkout/system" />}
                <button className="button button-primary" type="submit"
                  name={recurring ? "interval" : undefined} value={recurring ? plans[plan].interval : undefined}
                  aria-describedby={recurring ? "billing-interval" : undefined}>
                  {(local || billing?.mode === "test") ? "Continue to test checkout" : "Continue to checkout"}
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
      <SiteFooter
        companySurface="/checkout/[tier]"
        note={ready ? `${brand.name} household membership.` : `${brand.name} live checkout is unavailable. Test-mode payments do not establish live fulfilment.`}
      />
    </>
  );
}
