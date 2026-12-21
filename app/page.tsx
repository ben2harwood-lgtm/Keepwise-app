import { searchMetadata } from "@/lib/search";
import React from "react";
import { PurchaseNotes } from "../components/TrustNotes";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { BuyBox } from "../components/BuyBox";
import { brand } from "../lib/brand";
import { crisisRouteEnabled } from "../lib/crisis-route";
import { offer } from "../lib/offer";
import { firstPhoneQuestion, showHomeEntries } from "../lib/home-entries";
import { salesShown } from "../lib/release";
import { servedPath, showMembershipToday } from "../components/marketing/served";
import { FullOffer, WhyNow } from "../components/marketing/Sections";

/*
 * Home: the front door, "family safety for the AI age" (plan of record: "KeepWise Ultimate: the 10/10 product").
 * Keep claims factual and show only features families can use today.
 * Offer, price, refund and data wording still come only from lib/offer.ts (Tier 2, Team 2).
 * Owner: Team 7 (Style). Styles: the "Home" section of app/brand.css.
 */

export const metadata: Metadata = {
  ...searchMetadata("/"),
  title: { absolute: `${brand.name}: family safety for the AI age` },
  description:
    "AI can fake a voice, a face and a text from someone you love. One household plan for what's real, what to check and who to call, from a child's first phone to a grandparent's landline.",
};

const choices = [
  {
    label: "A first phone",
    title: "Set up a first iPhone or Android phone",
    body: offer.headline,
    href: "/start",
    cta: "Start the first-phone plan",
  },
  {
    label: "An AI rule",
    title: "A new app or AI tool at home",
    body: "Check the school’s rules and agree how your family will use AI for homework.",
    href: "/guides/ai-and-schoolwork",
    cta: "Read the AI and schoolwork guide",
  },
  {
    label: "Helping a relative",
    title: "A call back plan for Gran or Grandad",
    body: "Choose a code word and a call-back rule together, then print a card to keep by the phone.",
    href: "/code-word",
    cta: "Make the family card",
  },
] as const;

/** The hero picture: a fictional "hi Mum" text with its tells marked, and the family's callback rule. */
function FakeTextExample() {
  return (
    <figure className="kw-home-phone" aria-labelledby="kw-phone-caption">
      <div className="kw-home-phone__frame">
        <div className="kw-home-phone__bar" aria-hidden="true">
          <span>Unknown number</span>
          <span className="kw-home-phone__time">19:42</span>
        </div>
        <div className="kw-home-bubble">
          <p>
            Mum it&apos;s me, phone smashed so <mark className="kw-mark">using a friend&apos;s</mark>.{" "}
            Can you <mark className="kw-mark">send £240</mark> for rent <mark className="kw-mark">today</mark>?{" "}
            <mark className="kw-mark">Don&apos;t call</mark>, can&apos;t talk x
          </p>
        </div>
        <ul className="kw-home-tells" aria-label="The tells in this message">
          <li>New number</li>
          <li>Money</li>
          <li>A rush</li>
          <li>&ldquo;Don&apos;t call&rdquo;</li>
        </ul>
        <div className="kw-home-rule">
          <p className="kw-home-rule__label">Your family&apos;s rule</p>
          <p className="kw-home-rule__text">Hang up. Call back on the number you already have.</p>
        </div>
      </div>
      <figcaption id="kw-phone-caption" className="kw-home-phone__caption">
        Fictional example. A cloned voice or a video call can ask for the same things.
      </figcaption>
    </figure>
  );
}

export default function HomePage() {
  const sales = salesShown();
  const about = servedPath("/about");
  return (
    <>
      <SiteHeader descriptor="For families" />
      <main className="kw-home">
        {/* First screen (Version B): what is changing, the fictional text on a real table, and urgent help */}
        <div className="kw-home-hero kw-deep kw-deep--under-header kw-b-hero">
          <div className="kw-b-hero__photo" aria-hidden="true" />
          <div className="container kw-b-hero__grid">
            <div className="kw-b-hero__intro">
              <p className="kw-kicker">{brand.name} for families</p>
              <h1 id="kw-home-title" className="kw-b-hero__title">
                What&apos;s changing <em>in your family?</em>
              </h1>
              <p className="kw-b-hero__lede">Choose one. You will leave with something useful tonight, free and with no account.</p>
              <nav className="kw-b-choose__guides" aria-label="Device guides">
                <Link href="/guides/hacked-account-or-lost-phone" prefetch={false}>Lost phone or hacked account?</Link>
                <Link href="/guides/tablets" prefetch={false}>Set up an iPad or Fire tablet</Link>
                <Link href="/guides/windows-pc" prefetch={false}>Set up a Windows laptop or PC</Link>
              </nav>
            </div>
            <FakeTextExample />
          </div>
          <section className="container kw-b-choose" aria-labelledby="kw-home-title">
            {crisisRouteEnabled() ? (
              <>
                {/* Red-team 18 Dec (L2): two clear routes, so a parent whose child is being blackmailed
                    doesn't land on the adult bank-scam steps. The child route comes first. */}
                <div className="kw-home-urgent kw-home-urgent--choices" role="group" aria-labelledby="kw-home-urgent-label">
                  <p id="kw-home-urgent-label" className="kw-home-urgent__label">Something has happened</p>
                  <div className="kw-home-urgent__choices">
                    <Link href="/emergency#child-threatened" prefetch={false} className="kw-home-urgent__choice kw-home-urgent__choice--child">
                      <span className="kw-home-urgent__text"><strong>My child is being threatened or blackmailed.</strong> Who to call first and how to report it.</span>
                      <span className="kw-home-urgent__cta">The child steps <span className="kw-arrow" aria-hidden="true">→</span></span>
                    </Link>
                    <Link href="/first-hour" prefetch={false} className="kw-home-urgent__choice">
                      <span className="kw-home-urgent__text"><strong>Think you’ve been scammed?</strong> Official numbers first. Free, no account.</span>
                      <span className="kw-home-urgent__cta">The first hour <span className="kw-arrow" aria-hidden="true">→</span></span>
                    </Link>
                  </div>
                </div>
              </>
            ) : (
              <Link href="/first-hour" prefetch={false} className="kw-home-urgent">
                <span className="kw-home-urgent__label">Something has happened</span>
                <span className="kw-home-urgent__text">Think you’ve been scammed? Official numbers first. Free, no account.</span>
                <span className="kw-home-urgent__cta">The first hour <span className="kw-arrow" aria-hidden="true">→</span></span>
              </Link>
            )}
            <div className={crisisRouteEnabled() ? "kw-home-doors kw-b-doors kw-home-doors--choices" : "kw-home-doors kw-b-doors"}>
              {choices.map((c) => (
                <Link key={c.label} href={c.href} prefetch={false} className="kw-glass kw-glass--lift kw-b-door">
                  <span className="kw-b-door__label">{c.label}</span>
                  <span className="kw-b-door__title">{c.title}</span>
                  <span className="kw-b-door__body">{c.body}</span>
                  <span className="kw-b-door__cta">{c.cta} <span className="kw-arrow" aria-hidden="true">→</span></span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* The AI-age lead and the offer, on a light field */}
        <section className="kw-field kw-b-lead" aria-labelledby="kw-about-title">
          <div className="container kw-b-lead__grid">
            <div>
              <p className="kw-kicker">Family safety for the AI age</p>
              <h2 id="kw-about-title" className="kw-b-h2">
                AI can now fake a voice, a face and a text <em>from your child.</em>
              </h2>
            </div>
            <div className="kw-home-hero__copy">
              <p className="kw-home-lede kw-b-sub">
                Would everyone in your family know what to check, and who to call back? {brand.name} gives your
                household one plan, from a child&apos;s first phone to a grandparent&apos;s landline.
              </p>
              {showHomeEntries() && (
                <div className="kw-glass kw-b-lead__entries">
                  <div role="group" aria-labelledby="first-phone-question">
                    <h3 id="first-phone-question" className="kw-b-lead__question">{firstPhoneQuestion}</h3>
                    <div className="kw-b-lead__pair">
                      <Link className="button button-secondary" href="/first-phone#iphone" prefetch={false}>iPhone</Link>
                      <Link className="button button-secondary" href="/first-phone#android" prefetch={false}>Android</Link>
                    </div>
                  </div>
                  <Link className="kw-link" href="/first-hour" prefetch={false}>
                    Worried about a call or text? Get free help <span className="kw-arrow" aria-hidden="true">→</span>
                  </Link>
                </div>
              )}
              <BuyBox sales={sales}><PurchaseNotes surface="/" /></BuyBox>
              {servedPath("/everything-we-cover") && (
                <p className="kw-b-lead__more">
                  <Link className="kw-link" href="/everything-we-cover" prefetch={false}>
                    Everything we cover, A to Z <span className="kw-arrow" aria-hidden="true">→</span>
                  </Link>
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Why now (fear-led, claims register only) */}
        <WhyNow />

        {/* The whole package */}
        <section className="kw-home-section kw-field--learn" aria-labelledby="kw-offer-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-kicker">One-stop family safety</p>
              <h2 id="kw-offer-title" className="kw-home-h2">Stop piecing it together from a dozen websites.</h2>
              <p className="kw-home-sub">
                Scam help, AI rules, app and device set-up, screen time, privacy and what to do when something goes
                wrong, for everyone from a first phone to a grandparent. One plan, one place.
              </p>
            </div>
            <FullOffer compact />
            {servedPath("/what-you-get") && (
              <p className="kw-home-more">
                <Link href="/what-you-get" prefetch={false}>See everything you get <span aria-hidden="true">→</span></Link>
              </p>
            )}
          </div>
        </section>

        {/* The callback rule: free advice worth keeping even if you leave now */}
        <section className="kw-home-band kw-deep kw-deep--band" aria-labelledby="kw-band-title">
          <div className="container kw-home-band__inner">
            <p className="kw-kicker">Free, and yours to keep</p>
            <h2 id="kw-band-title" className="kw-home-band__title">
              If a call or message asks for money or a code, hang up. Call back on a number you already have.
            </h2>
            <p className="kw-home-band__sub">
              Even if the voice sounds right. Even if they know the family code word. A real person will understand.
            </p>
            <p className="kw-home-band__actions">
              <Link className="button button-primary" href="/code-word" prefetch={false}>Make your family&apos;s callback card, free</Link>
            </p>
          </div>
        </section>

        {/* Membership today */}
        {showMembershipToday() && <section className="kw-home-section" aria-labelledby="kw-today-title">
          <div className="container kw-home-split">
            <div>
              <p className="kw-kicker">Membership today</p>
              <h2 id="kw-today-title" className="kw-home-h2">Start with the phone. Come back for every decision after it.</h2>
              <ol className="kw-home-steps">
                {offer.steps.map((step, i) => (
                  <li key={step.title}>
                    <span className="kw-home-steps__n" aria-hidden="true">{i + 1}</span>
                    <span><strong>{step.title}.</strong> {step.body}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="kw-glass kw-home-card">
              <h3 className="kw-home-card__title">What you get today</h3>
              <ol className="kw-home-checks">
                {offer.youGet.map((line) => <li key={line}>{line}</li>)}
              </ol>
              {sales && <p className="kw-home-fine">{offer.alsoIncluded}</p>}
            </div>
          </div>
        </section>}

        {/* How we work */}
        <section className="kw-home-section kw-field--check" aria-labelledby="kw-trust-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-kicker">How we work</p>
              <h2 id="kw-trust-title" className="kw-home-h2">Calm, sourced and on your side.</h2>
            </div>
            <div className="kw-home-trust">
              <div><h3>Your data</h3><p>{offer.data}</p></div>
              <div><h3>Sourced and dated</h3><p>Every step links to its source and shows when it was last checked. When something changes, we correct it and say so.</p></div>
              <div><h3>What it isn&apos;t</h3><p>{offer.isnt}</p></div>
            </div>
            {about && <p className="kw-home-fine"><Link href={about}>Who is behind KeepWise</Link></p>}
          </div>
        </section>

        {/* Price (hidden on the free-only R0 site) */}
        {sales && (
          <section className="kw-home-section kw-field--price" aria-labelledby="kw-price-title" data-kw-buy>
            <div className="container narrow">
              <div className="kw-glass kw-home-price">
                <h2 id="kw-price-title" className="kw-home-h2">The price</h2>
                <p className="kw-home-price__line">{offer.priceLine}</p>
                <p className="kw-home-fine">{offer.refund}</p>
                <BuyBox sales={sales}><PurchaseNotes surface="/" /></BuyBox>
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
