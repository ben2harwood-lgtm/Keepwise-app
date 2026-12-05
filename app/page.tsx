import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { BuyBox } from "../components/BuyBox";
import { brand } from "../lib/brand";
import { offer } from "../lib/offer";
import { salesShown } from "../lib/release";

export const metadata: Metadata = {
  title: `${brand.name} household membership`,
  description: offer.whatItIs,
};

/** Home: a short offer page. Every customer-facing string comes from lib/offer.ts. */
export default function HomePage() {
  const sales = salesShown();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero">
          <div className="container narrow">
            <p className="eyebrow">For UK parents</p>
            <h1 className="hero-title">{offer.headline}</h1>
            <p className="hero-lede">{offer.whatItIs}</p>
            <p><Link className="button button-secondary" href="/checklist">Try the free First Phone checklist</Link>{" "}<Link href="/sample">Try a fictional sample plan</Link></p>
            <BuyBox sales={sales} />
          </div>
        </section>

        <section className="section">
          <div className="container narrow">
            <h2 className="section-title">What you get today</h2>
            <ol>
              {offer.youGet.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="fine">{offer.alsoIncluded}</p>
            <h2 className="section-title">Start with the phone. Come back for the next decision.</h2>
            <p>Find short parent courses, guides and tools for the decisions that follow. Practise a fictional conversation before you have the real one.</p>
            {sales && <p><Link href="/library">Open the member library</Link></p>}
          </div>
        </section>

        <section className="section section-soft">
          <div className="container narrow">
            <h2 className="section-title">Three plain steps</h2>
            <ol>
              {offer.steps.map((step) => (
                <li key={step.title}>
                  <strong>{step.title}.</strong> {step.body}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section">
          <div className="container narrow">
            <h2 className="section-title">Your data</h2>
            <p>{offer.data}</p>
            <p>{offer.isnt}</p>
          </div>
        </section>

        {sales && <section className="section section-soft">
          <div className="container narrow">
            <h2 className="section-title">The price</h2>
            <p>{offer.priceLine}</p>
            <p className="fine">{offer.refund}</p>
            <BuyBox sales={sales} />
          </div>
        </section>}
      </main>
      <SiteFooter />
    </>
  );
}
