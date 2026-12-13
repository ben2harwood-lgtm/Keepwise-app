import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../../components/SiteHeader";
import { SiteFooter } from "../../components/SiteFooter";
import { BuyBox } from "../../components/BuyBox";
import { Moments, Tag } from "../../components/marketing/Sections";
import { showStatus } from "../../components/marketing/product";
import { servedPath } from "../../components/marketing/served";
import { brand } from "../../lib/brand";
import { offer } from "../../lib/offer";
import { salesShown } from "../../lib/release";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "Start free tonight with the family code word and a first-phone plan, make it your household plan, keep it current, and know the first hour if something goes wrong.",
};

type Step = { n: string; title: string; body: string; items: { name: string; status: "now" | "planned"; href?: string; when?: string }[] };

const steps: Step[] = [
  {
    n: "1",
    title: "Start free, tonight",
    body: "No account and no card. Agree a callback rule, and see a first-phone plan built from your answers.",
    items: [
      { name: "Family code word and callback card", status: "now", href: "/code-word" },
      { name: "AI and schoolwork guide", status: "now", href: "/guides/ai-and-schoolwork" },
      { name: "First-phone plan", status: "now", href: "/start" },
    ],
  },
  {
    n: "2",
    title: "Make it your household plan",
    body: "Membership turns advice from a dozen places into one plan for your household, with owners, dates and checks you run yourself.",
    items: [
      { name: "Step-by-step set-up and printable pack", status: "now" },
      { name: "Household map of people, devices and AI tools", status: "now", href: "/library/household" },
      { name: "Programmes for life events", status: "now", href: "/library/programmes" },
    ],
  },
  {
    n: "3",
    title: "Keep it current",
    body: "Apps, scams and AI tools change every month. The plan tells you when to look again, and what changed.",
    items: [
      { name: "Set-up guides, sourced and dated", status: "now", href: "/guides" },
      { name: "Scam radar for your household", status: "planned" },
      { name: "Quarterly family check-in", status: "now", href: "/library/household" },
      { name: "Course: AI, Fakes and What to Trust", status: "planned", when: "Course planned for February" },
    ],
  },
  {
    n: "4",
    title: "If something happens",
    body: "The worst hour of the year needs the calmest page. Official numbers first, then the steps in order, for each UK nation.",
    items: [
      { name: "The first hour after a scam", status: "now", href: "/first-hour" },
      { name: "Emergency signpost", status: "now", href: "/emergency" },
    ],
  },
];

/** /how-it-works: the journey from a free start to a plan kept current. Team 7 (Style). */
export default function HowItWorksPage() {
  const sales = salesShown();
  const served = (p: string | undefined) => servedPath(p, sales);
  return (
    <>
      <SiteHeader descriptor="How it works" />
      <main className="kw-home">
        <section className="kw-home-hero kw-mk-hero" aria-labelledby="kw-hiw-title">
          <div className="kw-home-hero__aurora" aria-hidden="true" />
          <div className="container">
            <p className="kw-home-label">How it works</p>
            <h1 id="kw-hiw-title" className="kw-home-title kw-mk-title">
              From &ldquo;what if?&rdquo; to a family that knows what to do. <span>In four steps.</span>
            </h1>
            <p className="kw-home-lede">
              {brand.name} is family safety for the AI age: one plan for scams, AI fakes, apps, games, devices and
              screen time. It isn&apos;t monitoring software, and it never needs your child&apos;s name.
            </p>
          </div>
        </section>

        <section className="kw-home-section kw-home-section--tight" aria-label="The four steps">
          <div className="container">
            <ol className="kw-mk-steps">
              {steps.map((s) => (
                <li key={s.n} className="kw-mk-step">
                  <span className="kw-mk-step__n" aria-hidden="true">{s.n}</span>
                  <div>
                    <h2 className="kw-mk-step__title">{s.title}</h2>
                    <p className="kw-mk-step__body">{s.body}</p>
                    <ul className="kw-mk-list kw-mk-list--inline">
                      {s.items.filter((it) => sales || it.status === "now").map((it) => {
                        const href = it.status === "now" ? served(it.href) : undefined;
                        return (
                          <li key={it.name} data-status={showStatus() ? it.status : "now"}>
                            <span className="kw-mk-list__name">
                              {href ? <Link href={href} prefetch={false}>{it.name}</Link> : it.name}
                              <Tag f={it} linked={sales || !!href} />
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Moments served={served} />

        <section className="kw-home-section kw-home-section--raised" aria-labelledby="kw-hiw-never">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">How we work</p>
              <h2 id="kw-hiw-never" className="kw-home-h2">Calm, sourced and on your side.</h2>
            </div>
            <div className="kw-home-trust">
              <div><h3>Your data</h3><p>{offer.data}</p></div>
              <div><h3>Sourced and dated</h3><p>Every step links to its source and shows when it was last checked. When something changes, we correct it and say so.</p></div>
              <div><h3>What it isn&apos;t</h3><p>{offer.isnt}</p></div>
            </div>
          </div>
        </section>

        <section className="kw-home-section" aria-labelledby="kw-hiw-start">
          <div className="container narrow">
            <h2 id="kw-hiw-start" className="kw-home-h2">Start with the rules, then make the plan.</h2>
            {served("/what-you-get") && (
              <p className="kw-home-more"><Link href="/what-you-get" prefetch={false}>See everything you get <span aria-hidden="true">→</span></Link></p>
            )}
            <BuyBox sales={sales} />
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
