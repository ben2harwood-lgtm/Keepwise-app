import React from "react";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { brand } from "../../lib/brand";
import { offer } from "../../lib/offer";

export const metadata: Metadata = {
  title: "Pricing",
  description: offer.priceLine,
};

/** /pricing: exactly one offer box, one buy button. Every customer-facing string comes from lib/offer.ts. */
export default function PricingPage() {
  return (
    <>
      <SiteHeader descriptor="Pricing" />
      <main>
        <section className="page-hero">
          <div className="container narrow">
            <p className="eyebrow">Pricing</p>
            <h1 className="page-title">{offer.headline}</h1>
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container narrow">
            <article className="price-card featured" data-offer data-kw-buy>
              <h2>{brand.name} household membership</h2>
              <div className="price">{offer.price}</div>
              <p>{offer.priceLine}</p>
              <ol>
                {offer.youGet.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
              <p className="fine">{offer.refund}</p>
              <BuyBox withFree={false} />
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
