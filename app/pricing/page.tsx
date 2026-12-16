import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { interestReady, plusCopy, showPlusPanel, withdrawalCopy } from "../../lib/plus-interest";
import { PlusInterest } from "./PlusInterest";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { getCurrentUser } from "../../lib/access";
import { lockedStanding } from "../../lib/billing/standing";
import { checkoutPath, firstRenewalDate } from "../../lib/checkout";
import { MONTHLY_REMINDERS, YEARLY_REMINDERS } from "../../lib/notices/schedule";
import { annualComparison, annualSaving, offer, paymentTerms, plusBenefits } from "../../lib/offer";
import { gbpPence, isOfferedPlan, plans, type Plan } from "../../lib/pricing";

// The renewal examples follow today's UK payment date, even across a cached build.
export const dynamic = "force-dynamic";

export function generateMetadata(): Metadata {
  return { title: "Pricing", description: offer.priceLine };
}

function Membership({ plus = false, development = false, now, canBuy }: {
  plus?: boolean; development?: boolean; now: Date; canBuy: boolean;
}) {
  const annual = plus ? "plus-year" : "family-year";
  const { name, pence } = plans[annual];
  const monthPrice = gbpPence(plans["family-month"].pence);
  const options: Plan[] = plus ? [annual] : [annual, "family-month"];
  const choices = options.map(plan => ({
    href: checkoutPath("system", plan),
    label: `Choose ${plus ? "Family Plus" : "Family"} at ${gbpPence(plans[plan].pence)} a ${plans[plan].interval}`,
  }));
  return (
    <article className="price-card !min-h-0 !px-5 [overflow-wrap:anywhere] [&_.button]:whitespace-normal [&_.button]:text-center [&_.button]:py-3" data-offer data-kw-buy>
      <h2>{name}</h2>
      <p className="page-lede"><strong>{plus ? `${gbpPence(pence)} a year` : annualComparison}</strong></p>
      {!plus && <p>Or <strong>{monthPrice} a month</strong>. {annualSaving}</p>}
      {plus && <p>Everything in Family, plus</p>}
      <ul>{(plus ? plusBenefits : offer.youGet).map(line => <li key={line}>{line}</li>)}</ul>
      {development && <p>{plusCopy.exclusion}</p>}
      <p><strong>Yearly plan.</strong> {offer.startLine}</p>
      <p>If you pay yearly today (UK time), your plan renews automatically on {firstRenewalDate(now)} at {gbpPence(pence)} a year unless you cancel. {YEARLY_REMINDERS}</p>
      {!plus && <p>If you pay monthly today (UK time), your plan renews automatically on {firstRenewalDate(now, "month")} at {monthPrice} a month unless you cancel. {MONTHLY_REMINDERS}</p>}
      <p>{paymentTerms}</p>
      {canBuy && <BuyBox withFree={false} choices={choices} />}
    </article>
  );
}

export default async function PricingPage() {
  const canBuy = await lockedStanding(await getCurrentUser()) === "none";
  const plus = isOfferedPlan("plus-year");
  const development = showPlusPanel();
  const withdrawal = withdrawalCopy();
  const now = new Date();
  return (
    <>
      <SiteHeader descriptor="Pricing" />
      <main>
        <section className="page-hero">
          <div className="container narrow">
            <p className="eyebrow">Pricing</p>
            <h1 className="page-title">Choose a plan for your household</h1>
            <p className="page-lede">See your first-phone plan for free. Membership starts on the day you pay.</p>
          </div>
        </section>
        <section className="section" style={{ paddingTop: 0 }}>
          <div className={`container items-start ${plus ? "card-grid" : "two-card-grid"}`}>
            <article className="price-card !min-h-0 !px-5 [overflow-wrap:anywhere]">
              <h2>Free</h2>
              <p>Answer four questions about age, phones and apps to see your first-phone plan. Your answers stay on your device.</p>
              <p><Link className="button button-secondary whitespace-normal text-center py-3" href={offer.freeHref}>{offer.freeButton}</Link></p>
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
                {[plusCopy.circle, plusCopy.cards, plusCopy.ask, plusCopy.courses].map(line => <li key={line}>{line}</li>)}
              </ul>
              <PlusInterest copy={interestReady() ? plusCopy : undefined} withdrawal={plusCopy} />
            </div>
          </section>
        ) : withdrawal && <PlusInterest withdrawal={withdrawal} />}
      </main>
      <SiteFooter />
    </>
  );
}
