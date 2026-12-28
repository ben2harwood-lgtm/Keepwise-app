import { searchMetadata } from "@/lib/search";
import React from "react";
import { PurchaseNotes } from "../../components/TrustNotes";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { FeatureList, Moments } from "../../components/marketing/Sections";
import { availability, type Availability } from "../../components/marketing/product";
import { displayItems, servedPath } from "../../components/marketing/served";
import { brand } from "../../lib/brand";
import { offer } from "../../lib/offer";
import { salesShown } from "../../lib/release";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";

/** The Sourced card while guide check dates are off (CLM-433-014). */
const SOURCED = "Each guide lists its sources. If we correct published advice, we record it in our public correction log.";

export const metadata: Metadata = {
  ...searchMetadata("/how-it-works"),
  title: "How it works",
  description:
    "Start free tonight with the family code word and a first-phone plan, make it your household plan, keep it current, and know the first hour if something goes wrong.",
};

type Step = { title: string; body: string; items: (Availability & { name: string })[] };

const steps: Step[] = [
  {
    title: "Start free, tonight",
    body: "No account and no card. Agree a callback rule, and see a first-phone plan built from your answers.",
    items: [
      { name: "Family code word and callback card", ...availability.codeWord },
      { name: "AI and schoolwork guide", ...availability.schoolwork },
      { name: "First-phone plan", ...availability.firstPhone },
    ],
  },
  {
    title: "Make it your household plan",
    body: "Membership turns advice from a dozen places into one plan for your household, with owners, dates and checks you run yourself.",
    items: [
      { name: "Step-by-step set-up and printable pack", ...availability.pack },
      { name: "Household map of people, devices and AI tools", ...availability.household },
      { name: "Programmes for life events", ...availability.programmes },
    ],
  },
  {
    title: "Keep it current",
    body: "Apps, scams and AI tools change every month. The plan tells you when to look again, and what changed.",
    items: [
      { name: "Set-up guides, sourced and dated", ...availability.guides },
      { name: "Scam radar for your household", ...availability.householdRadar },
      { name: "Quarterly family check-in", ...availability.household },
      { name: "Course: AI, Fakes and What to Trust", ...availability.course },
    ],
  },
  {
    title: "If something happens",
    body: "The worst hour of the year needs the calmest page. Official numbers first, then the steps in order, for each UK nation.",
    items: [
      { name: "The first hour after a scam", ...availability.firstHour },
      { name: "Emergency signpost", ...availability.emergency },
    ],
  },
];

/** /how-it-works: the journey from a free start to a plan kept current. Team 7 (Style). */
export default function HowItWorksPage() {
  const sales = salesShown();
  const visibleSteps = steps.map(step => ({ ...step, items: displayItems(step.items) }))
    .filter(step => step.items.length > 0);
  return (
    <>
      <SiteHeader descriptor="How it works" />
      <main className="kw-home">
        <section className="kw-home-hero kw-mk-hero" aria-labelledby="kw-hiw-title">
          <div className="kw-home-hero__aurora" aria-hidden="true" />
          <div className="container">
            <p className="kw-home-label">How it works</p>
            <h1 id="kw-hiw-title" className="kw-home-title kw-mk-title">
              From &ldquo;what if?&rdquo; to a family that knows what to do. {visibleSteps.length === 4 && <span>In four steps.</span>}
            </h1>
            <p className="kw-home-lede">
              {brand.name} is family safety for the AI age: one plan for scams, AI fakes, apps, games, devices and
              screen time. It isn&apos;t monitoring software, and it never needs your child&apos;s name.
            </p>
          </div>
        </section>

        <section className="kw-home-section kw-home-section--tight" aria-label="How it works">
          <div className="container">
            <ol className="kw-mk-steps">
              {visibleSteps.map((s, i) => (
                <li key={s.title} className="kw-mk-step">
                  <span className="kw-mk-step__n" aria-hidden="true">{i + 1}</span>
                  <div>
                    <h2 className="kw-mk-step__title">{s.title}</h2>
                    <p className="kw-mk-step__body">{s.body}</p>
                    <FeatureList items={s.items} inline />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Moments />

        <section className="kw-home-section kw-home-section--raised" aria-labelledby="kw-hiw-never">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">How we work</p>
              <h2 id="kw-hiw-never" className="kw-home-h2">Calm, sourced and on your side.</h2>
            </div>
            <div className="kw-home-trust">
              <div><h3>Your data</h3><p>{offer.data}</p></div>
              {/* The dated words promise check dates, so while those are off (lib/launch.ts) the card says only what is
                  true today (CLM-433-014, Astra roll-20 Q02). */}
              {GUIDE_CHECK_DATES_OPEN
                ? <div><h3>Sourced and dated</h3><p>Every step links to its source and shows when it was last checked. When something changes, we correct it and say so.</p></div>
                : <div><h3>Sourced</h3><p>{SOURCED}</p></div>}
              <div><h3>What it isn&apos;t</h3><p>{offer.isnt}</p></div>
            </div>
          </div>
        </section>

        <section className="kw-home-section" aria-labelledby="kw-hiw-start">
          <div className="container narrow">
            <h2 id="kw-hiw-start" className="kw-home-h2">Start with the rules, then make the plan.</h2>
            {servedPath("/what-you-get") && (
              <p className="kw-home-more"><Link href="/what-you-get" prefetch={false}>See everything you get <span aria-hidden="true">→</span></Link></p>
            )}
            <BuyBox sales={sales}><PurchaseNotes surface="/how-it-works" /></BuyBox>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
