import React from "react";
import { PurchaseNotes } from "../../components/TrustNotes";
import styles from "../member.module.css";
import Link from "next/link";
import type { Metadata } from "next";
import { interestReady, plusCopy, showPlusPanel, withdrawalCopy } from "../../lib/plus-interest";
import { PlusInterest } from "./PlusInterest";
import { registerInterest, withdrawInterest } from "./plus-actions";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { getCurrentUser } from "../../lib/access";
import { lockedStanding } from "../../lib/billing/standing";
import { checkoutPath, firstRenewalDate } from "../../lib/checkout";
import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "../../lib/notices/schedule";
import { canSell, sellerDisclosure } from "../../lib/legal";
import { annualComparison, annualSaving, comparison, offer, paymentTerms, plusBenefits, pricingComparisonEnabled } from "../../lib/offer";
import { gbpPence, isOfferedPlan, plans, type Plan } from "../../lib/pricing";
import { buyerNeeds, wholeOfferToday, type OfferLine } from "../../lib/pricing-page";
import { showMembershipToday } from "../../components/marketing/served";

// The renewal examples follow today's UK payment date, even across a cached build.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return { title: "Pricing", description: offer.priceLine };
}

function Lines({ lines }: { lines: OfferLine[] }) {
  return <ul>{lines.map(({ name, what, href }) => (
    <li key={name}><strong className="block">{href ? <Link href={href} prefetch={false}>{name}</Link> : name}</strong> {what}</li>
  ))}</ul>;
}

/** Two ways to help, named as the free card names them. No instructions here: those live on the pages. */
function Help({ lead }: { lead: string }) {
  return <><span>{lead}</span> <Link href="/emergency">Urgent help</Link> · <Link href="/first-hour">Help after a scam</Link></>;
}

function Membership({ plus = false, development = false, now, canBuy, whole }: {
  plus?: boolean; development?: boolean; now: Date; canBuy: boolean; whole?: ReturnType<typeof wholeOfferToday>;
}) {
  const compare = pricingComparisonEnabled();
  const annual = plus ? "plus-year" : "family-year";
  const { name, pence } = plans[annual];
  const monthPrice = gbpPence(plans["family-month"].pence);
  const options: Plan[] = plus ? [annual] : [annual, "family-month"];
  const choices = options.map(plan => ({
    href: checkoutPath("system", plan),
    label: `Choose ${plus ? "Family Plus" : "Family"} at ${gbpPence(plans[plan].pence)} a ${plans[plan].interval}`,
  }));
  return (
    <article className={plus ? "price-card" : "price-card featured"} data-offer data-kw-buy>
      <h2>{name}</h2>
      <p className="page-lede"><strong>{plus ? `${gbpPence(pence)} a year` : annualComparison}</strong></p>
      {!plus && <p>Or <strong>{monthPrice} a month</strong>. {annualSaving}</p>}
      {whole && <p><strong>{whole.oneAdult}</strong></p>}
      <p>{buyerNeeds.join(" ")}</p>
      {plus && <p>Everything in Family, plus</p>}
      {whole ? <>
        <p>{whole.memberIntro}</p>
        {/* Members' pages need a sign-in, so these names aren't links. */}
        <Lines lines={whole.member.map(({ name, what }) => ({ name, what }))} />
        <p>{whole.isnt}</p>
      </> : <ul>{(plus ? plusBenefits : showMembershipToday() ? offer.youGet : offer.youGet.slice(0, 2)).map(line => <li key={line}>{line}</li>)}</ul>}
      {development && <p>{plusCopy.exclusion}</p>}
      {compare ? (
        <>
          <p>{comparison.access}</p>
          <p><strong className="block">{comparison.year} {gbpPence(pence)}</strong> {comparison.yearLength}</p>
        </>
      ) : <p><strong>Yearly plan.</strong> {offer.startLine}</p>}
      <p>If you pay yearly today (UK time), your plan renews automatically on {firstRenewalDate(now)} at {gbpPence(pence)} a year unless you cancel. {YEARLY_REMINDERS}</p>
      {compare && !plus && <p><strong className="block">{comparison.month} {monthPrice}</strong> {comparison.monthLength}</p>}
      {!plus && <p>If you pay monthly today (UK time), your plan renews automatically on {firstRenewalDate(now, "month")} at {monthPrice} a month unless you cancel. {MONTHLY_REMINDERS}</p>}
      <p>{paymentTerms}{compare && ` ${comparison.rights}`}</p>
      {canSell() && <p>Seller: {sellerDisclosure}</p>}
      <PurchaseNotes surface="/pricing" />
      {canBuy && <BuyBox sales withFree={false} choices={choices} help={whole && <Help lead={whole.helpLead} />} />}
    </article>
  );
}

export default async function PricingPage() {
  const canBuy = await lockedStanding(await getCurrentUser()) === "none";
  const plus = isOfferedPlan("plus-year");
  const development = showPlusPanel();
  const withdrawal = withdrawalCopy();
  const now = new Date();
  // Two memberships on sale would need their own words, so the whole offer shows only while there is one.
  const whole = plus ? null : wholeOfferToday();
  return (
    <>
      <SiteHeader descriptor="Pricing" />
      <main className={`kw-backdrop ${styles.screen}`}>
        <section className="container narrow">
          <div className="kw-glass">
            <p className="eyebrow">Pricing</p>
            <h1 className="page-title">{whole ? whole.title : "Choose a plan for your household"}</h1>
            <p className="page-lede">{whole ? whole.lede : "See your first-phone plan for free. Membership starts on the day you pay."}</p>
            {whole && <p><Help lead={whole.helpLead} /></p>}
          </div>
        </section>
        <section>
          <div className={`container items-start ${plus ? "card-grid" : `two-card-grid ${whole ? styles.offer : ""}`}`}>
            <article className="price-card">
              <h2>Free</h2>
              {pricingComparisonEnabled() ? (
                <p>{comparison.free} {comparison.steps}</p>
              ) : (
                <p>Answer four questions about age, phones and apps to see your first-phone plan. Your answers stay on your device.</p>
              )}
              {whole && <Lines lines={whole.free} />}
              <p><Link className="button button-secondary" href={offer.freeHref}>{whole ? whole.freeButton : offer.freeButton}</Link></p>
            </article>
            <Membership development={development} now={now} canBuy={canBuy} whole={whole} />
            {whole && <section className={`kw-glass ${styles.more}`} aria-labelledby="year-heading">
              <h2 id="year-heading">{whole.yearTitle}</h2>
              <dl>{whole.year.map(({ name, what }) => <React.Fragment key={name}><dt>{name}</dt><dd>{what}</dd></React.Fragment>)}</dl>
            </section>}
            {plus && <Membership plus now={now} canBuy={canBuy} />}
          </div>
          {!canBuy && <p className="container"><Link className="button button-primary" href="/account">Go to your account</Link></p>}
        </section>
        {development ? (
          <section aria-labelledby="plus-heading" className="container narrow section [overflow-wrap:anywhere]" data-kw-buy>
            <div className="price-card !min-h-0 !px-5">
              <h2 id="plus-heading">{plusCopy.heading}</h2>
              <p>{plusCopy.status}</p>
              <p>{plusCopy.price}</p>
              <p>{plusCopy.introduction}</p>
              <ul>
                <li>{plusCopy.circle}</li>
                <li>{plusCopy.cards}</li>
              </ul>
              <PlusInterest copy={interestReady() ? plusCopy : undefined} withdrawal={plusCopy} actions={{ register: registerInterest, withdraw: withdrawInterest }} />
            </div>
          </section>
        ) : withdrawal && <PlusInterest withdrawal={withdrawal} actions={{ register: registerInterest, withdraw: withdrawInterest }} />}
      </main>
      <SiteFooter />
    </>
  );
}
