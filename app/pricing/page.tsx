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
import { lockedMembership } from "../../lib/billing/standing";
import { checkoutPath, firstRenewalDate } from "../../lib/checkout";
import { endOfUkDay, ukDate } from "../../lib/billing/subscription";
import { monthlyReminders, priceLine, yearlyReminders } from "../../lib/notices/schedule";
import { supplyLimits } from "../../lib/legal";
import { annualComparison, annualSaving, comparison, offer, paymentTerms, plusBenefits, pricingComparisonEnabled } from "../../lib/offer";
import { gbpPence, isOfferedPlan, plans, type Plan } from "../../lib/pricing";
import { claimSignedOff } from "../../lib/trust/claims";

// The renewal examples follow today's UK payment date, even across a cached build.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return { title: "Pricing", description: priceLine() };
}

function Membership({ plus = false, development = false, now, canBuy }: {
  plus?: boolean; development?: boolean; now: Date; canBuy: boolean;
}) {
  const compare = pricingComparisonEnabled();
  const annual = plus ? "plus-year" : "family-year";
  const { name, pence } = plans[annual];
  const monthPrice = gbpPence(plans["family-month"].pence);
  // Stripe keeps the UTC time of day, so near a clock change or a month's end, paying later today can give the UK day before or after (roll-114 I012, roll-120 Q01 J01-6).
  const endOfDayMoves = firstRenewalDate(new Date(endOfUkDay(ukDate(now)).getTime() - 1), "month") !== firstRenewalDate(now, "month");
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
      {plus && <p>Everything in Family, plus</p>}
      <ul>{(plus ? plusBenefits : offer.youGet).map(line => <li key={line}>{line}</li>)}</ul>
      {development && <p>{plusCopy.exclusion}</p>}
      {compare ? (
        <>
          <p>{supplyLimits} {comparison.access}</p>
          <p><strong className="block">{comparison.year} {gbpPence(pence)}</strong> {comparison.yearLength}</p>
        </>
      ) : <p><strong>Yearly plan.</strong> {offer.startLine}</p>}
      <p>If you pay yearly today (UK time), your plan renews automatically on {firstRenewalDate(now)} at {gbpPence(pence)} a year unless you cancel. {yearlyReminders()}</p>
      {compare && !plus && <p><strong className="block">{comparison.month} {monthPrice}</strong> {comparison.monthLength}</p>}
      {!plus && <p>If you pay monthly today (UK time), your plan renews automatically on {firstRenewalDate(now, "month")} at {monthPrice} a month unless you cancel. {endOfDayMoves && claimSignedOff("CLM-400-354") && "If you pay at another time today, it can be a day earlier or later. "}{monthlyReminders()}</p>}
      <p>{paymentTerms}{compare && ` ${comparison.rights}`}</p>
      <PurchaseNotes surface="/pricing" />
      {canBuy && <BuyBox sales withFree={false} choices={choices} />}
    </article>
  );
}

export default async function PricingPage() {
  const { standing, rejoin } = await lockedMembership(await getCurrentUser());
  const canBuy = standing === "none" || rejoin === true;
  const plus = isOfferedPlan("plus-year");
  const development = showPlusPanel();
  const withdrawal = withdrawalCopy();
  const now = new Date();
  return (
    <>
      <SiteHeader descriptor="Pricing" />
      <main className={`kw-backdrop ${styles.screen}`}>
        <section className="container narrow">
          <div className="kw-glass">
            <p className="eyebrow">Pricing</p>
            <h1 className="page-title">Choose a plan for your household</h1>
            <p className="page-lede">See your first-phone plan for free. Membership starts on the day you pay.</p>
          </div>
        </section>
        <section>
          <div className={`container items-start ${plus ? "card-grid" : "two-card-grid"}`}>
            <article className="price-card">
              <h2>Free</h2>
              {pricingComparisonEnabled() ? (
                <p>{comparison.free} {comparison.steps}</p>
              ) : (
                <p>Answer four questions about age, phones and apps to see your first-phone plan. Your answers stay on your device.</p>
              )}
              <p><Link className="button button-secondary" href={offer.freeHref}>{offer.freeButton}</Link></p>
            </article>
            <Membership development={development} now={now} canBuy={canBuy} />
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
