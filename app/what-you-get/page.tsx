import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { FullOffer, Moments, WhyNow } from "../../components/marketing/Sections";
import { servedPath } from "../../components/marketing/served";
import { showStatus } from "../../components/marketing/product";
import { brand } from "../../lib/brand";
import { offer } from "../../lib/offer";
import { salesShown } from "../../lib/release";

export const metadata: Metadata = {
  title: "Everything you get",
  description:
    salesShown()
      ? "One household plan for scams, AI, apps, games, devices, screen time and privacy. Every free tool and every membership feature, with what is available now and what is planned."
      : "Free tools and guides for scams, AI, apps, games, devices, screen time and privacy.",
};

/** /what-you-get: the whole package, by pillar. Team 7 (Style). Feature list: components/marketing/product.ts. */
export default function WhatYouGetPage() {
  const sales = salesShown();
  const served = (p: string | undefined) => servedPath(p, sales);
  return (
    <>
      <SiteHeader descriptor="Everything you get" />
      <main className="kw-home">
        <section className="kw-home-hero kw-mk-hero" aria-labelledby="kw-wyg-title">
          <div className="kw-home-hero__aurora" aria-hidden="true" />
          <div className="container">
            <p className="kw-home-label">Everything you get</p>
            <h1 id="kw-wyg-title" className="kw-home-title kw-mk-title">
              Everything your family meets online. <span>One plan.</span>
            </h1>
            <p className="kw-home-lede">
              Scam calls and texts, AI fakes and chatbots, every app, game and device, screen time, privacy and what
              to do when something goes wrong. {brand.name} brings it together for the whole household, sourced,
              dated and kept current.
            </p>
            <BuyBox sales={sales} />
          </div>
        </section>

        <section className="kw-home-section kw-home-section--tight" aria-label="The whole package, by pillar">
          <div className="container">
            {sales && showStatus() && <p className="kw-home-note kw-mk-legend">
              <span className="kw-mk-now">Available now</span> you can use today.{" "}
              <span className="kw-home-tag">Planned</span> is being built and is not available yet.
            </p>}
            <FullOffer served={served} />
          </div>
        </section>

        <WhyNow />
        <Moments served={served} />

        <section className="kw-home-section" aria-labelledby="kw-wyg-today">
          <div className="container narrow">
            <div className="kw-glass kw-home-card">
              <h2 id="kw-wyg-today" className="kw-home-card__title">{sales ? "What membership gives you today" : "What you get today"}</h2>
              <ol className="kw-home-checks">
                {offer.youGet.map((line) => <li key={line}>{line}</li>)}
              </ol>
              {sales && <p className="kw-home-fine">{offer.alsoIncluded}</p>}
              {sales && <div data-kw-buy>
                <p className="kw-home-price__line">{offer.priceLine}</p>
                <p className="kw-home-fine">{offer.refund}</p>
              </div>}
              <BuyBox sales={sales} />
              {served("/how-it-works") && (
                <p className="kw-home-more"><Link href="/how-it-works" prefetch={false}>How it works <span aria-hidden="true">→</span></Link></p>
              )}
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
