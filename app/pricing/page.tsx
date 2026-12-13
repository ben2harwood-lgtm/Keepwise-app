import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { getCurrentUser } from "../../lib/access";
import { lockedStanding } from "../../lib/billing/standing";
import { brand } from "../../lib/brand";
import { offer } from "../../lib/offer";

export const metadata: Metadata = {
  title: "Pricing",
  description: offer.priceLine,
};

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const standing = await lockedStanding(await getCurrentUser());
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
              <p>{offer.startLine}</p>
              <ol>
                {offer.youGet.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
              <p className="fine">{offer.refund}</p>
              {standing === "none" && <BuyBox withFree={false} />}
            </article>
            {standing !== "none" && <p><Link className="button button-primary" href="/account">Go to your account</Link></p>}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
