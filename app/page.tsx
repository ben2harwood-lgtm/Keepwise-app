import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "../components/SiteHeader";
import { SiteFooter } from "../components/SiteFooter";
import { BuyBox } from "../components/BuyBox";
import { brand } from "../lib/brand";
import { offer } from "../lib/offer";
import { salesShown } from "../lib/release";
import { servedPath } from "../components/marketing/served";
import { FullOffer, Moments, WhyNow } from "../components/marketing/Sections";
import { showStatus } from "../components/marketing/product";

/*
 * Home: the front door, "family safety for the AI age" (plan of record: "KeepWise Ultimate: the 10/10 product").
 * Marketing copy is risk-led (Ben, 6 Dec) and must stay truthful under the CAP Code: no "safe", "protected",
 * "guarantee" or "detects deepfakes", no fake urgency, and nothing shown as available before it ships.
 * Offer, price, refund and data wording still come only from lib/offer.ts (Tier 2, Team 2).
 * Owner: Team 7 (Style). Styles: the "Home" section of app/brand.css.
 */

export const metadata: Metadata = {
  title: { absolute: `${brand.name}: family safety for the AI age` },
  description:
    "AI can fake a voice, a face and a text from someone you love. One household plan for what's real, what to check and who to call, from a child's first phone to a grandparent's landline.",
};

type Status = "now" | "planned" | "february";

const choices = [
  {
    label: "A first phone",
    title: "A first phone or a new tablet",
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

const pillars: { n: string; title: string; body: string; items: [string, Status][] }[] = [
  {
    n: "01",
    title: "Spot the fakes",
    body: "Everyone in the family can question a message, image or link, knows what to ask on a call, and calls back before acting.",
    items: [["Family code word and callback card", "now"], ["The first hour after a scam", "now"], ["Emergency signpost", "now"], ["Check a message", "planned"]],
  },
  {
    n: "02",
    title: "Set up right and live well",
    body: "Each person, device, app, game and AI tool set up with care and rechecked on a schedule, with healthy habits around screens, sleep and privacy.",
    items: [["First-phone plan", "now"], ["Step-by-step set-up for iPhone and Android", "now"], ["Household map", "now"], ["Quarterly family check-in", "now"]],
  },
  {
    n: "03",
    title: "Grow up AI-wise and online-wise",
    body: "Children and adults use AI and the internet well, question what they see, handle pressure, and live by rules the family agreed together.",
    items: [["Family AI and Trust Pact", "planned"], ["Family agreement and conversation openers", "now"], ["Course: AI, Fakes and What to Trust", "february"]],
  },
];

/**
 * The nine areas ("Everything KeepWise covers"), in the order of lib/topics/areas.ts. Each tile opens its
 * /topics page. On the free-only R0 site those pages are not served, so a tile falls back to the free tool
 * for that area (`free`), or to no link.
 */
const areas: { slug: string; title: string; body: string; icon: keyof typeof icons; free?: string }[] = [
  { slug: "scams-and-money", title: "Scams, fraud and money", body: "“Hi Mum” texts, parcel scams, money mules, crypto and investment scams, in-game spending.", icon: "coin", free: "/code-word" },
  { slug: "ai", title: "AI", body: "Homework rules, chatbots and AI companions, image apps, deepfakes, questioning what AI tells you.", icon: "spark", free: "/guides/ai-and-schoolwork" },
  { slug: "apps-games-and-social", title: "Apps, games and social media", body: "Roblox, Minecraft, Fortnite, TikTok, WhatsApp, YouTube, Discord and more: settings and what to talk about.", icon: "grid" },
  { slug: "devices-and-home", title: "Devices and home network", body: "Phones, tablets, consoles, school laptops, the router and parental controls.", icon: "device", free: "/checklist" },
  { slug: "screen-time-and-wellbeing", title: "Screen time, sleep and wellbeing", body: "Healthy habits, bedtime agreements, room-by-room rules and “is this normal?”", icon: "moon" },
  { slug: "privacy-and-footprint", title: "Privacy and digital footprint", body: "What a photo gives away, who can see a profile, cleaning up old posts.", icon: "eye" },
  { slug: "online-harms", title: "Online harms", body: "Bullying, grooming, pressure to share images and harmful content, with what to say and who to call.", icon: "shield" },
  { slug: "growing-up-online", title: "Growing up online", body: "Age-by-age guidance from 5 to 18, independence step by step, conversation guides.", icon: "steps" },
  { slug: "when-something-happens", title: "When something happens", body: "The first hour after a scam, a hacked account, a lost phone or a worrying contact.", icon: "life", free: "/first-hour" },
];

const icons = {
  coin: <><circle cx="12" cy="12" r="8" /><path d="M14.5 9.2c-.6-.7-1.5-1-2.5-1-1.5 0-2.6.8-2.6 1.9 0 2.6 5.4 1.4 5.4 4 0 1.1-1.2 1.9-2.8 1.9-1.1 0-2.1-.4-2.7-1.1M12 6.5v1.7m0 7.6v1.7" /></>,
  spark: <><path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9z" /><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" /></>,
  grid: <><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="3.25" /></>,
  device: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M10.5 18h3" /></>,
  moon: <path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z" />,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  shield: <><path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" /><path d="M12 8v4.5m0 3v.01" /></>,
  steps: <path d="M4 19.5h4.5V15H13v-4.5h4.5V6H21" />,
  life: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /><path d="M9.5 9.5L6 6m8.5 3.5L18 6m-3.5 8.5L18 18m-8.5-3.5L6 18" /></>,
} as const;

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className="kw-home-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {icons[name]}
    </svg>
  );
}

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

function served(path: string | undefined, sales: boolean): string | undefined {
  return servedPath(path, sales);
}

export default function HomePage() {
  const sales = salesShown();
  return (
    <>
      <SiteHeader descriptor="For families" />
      <main className="kw-home">
        {/* 1. First screen: what is changing, plus urgent help that is always visible */}
        <section className="kw-home-hero kw-home-hero--short" aria-labelledby="kw-home-title">
          <div className="kw-home-hero__aurora" aria-hidden="true" />
          <div className="container">
            <p className="kw-home-label">{brand.name} for families</p>
            <h1 id="kw-home-title" className="kw-home-title kw-home-title--wide">What&apos;s changing in your family?</h1>
            <p className="kw-home-lede">Choose one. You will leave with something useful tonight, free and with no account.</p>
            <div className="kw-home-doors kw-home-doors--choices">
              {choices.map((c) => (
                <Link key={c.label} href={c.href} prefetch={false} className="kw-home-door kw-home-door--accent">
                  <span className="kw-home-door__label">{c.label}</span>
                  <span className="kw-home-door__title">{c.title}</span>
                  <span className="kw-home-door__body">{c.body}</span>
                  <span className="kw-home-door__cta">{c.cta} <span aria-hidden="true">→</span></span>
                </Link>
              ))}
            </div>
            <Link href="/first-hour" prefetch={false} className="kw-home-urgent">
              <span className="kw-home-urgent__label">Something has happened</span>
              <span className="kw-home-urgent__text">A scam, a hacked account or a lost phone. Official numbers first, then the next steps in order. Free, no account.</span>
              <span className="kw-home-urgent__cta">The first hour <span aria-hidden="true">→</span></span>
            </Link>
          </div>
        </section>

        {/* 1a. Why this matters, with the fictional example and the offer */}
        <section className="kw-home-section kw-home-section--tight" aria-labelledby="kw-why-title">
          <div className="container kw-home-hero__grid">
            <div className="kw-home-hero__copy">
              <p className="kw-home-label">Family safety for the AI age</p>
              <h2 id="kw-why-title" className="kw-home-h2">
                AI can now fake a voice, a face and a text <span className="kw-home-muted">from your child.</span>
              </h2>
              <p className="kw-home-lede">
                Would everyone in your family know what to check, and who to call back? {brand.name} gives your
                household one plan, from a child&apos;s first phone to a grandparent&apos;s landline.
              </p>
              <p className="kw-home-range">Scams, AI, apps, games, social media and screen time. One plan for the whole family.</p>
              <BuyBox sales={sales} />
            </div>
            <FakeTextExample />
          </div>
        </section>

        {/* 1b. Why now (fear-led, claims register only) */}
        <WhyNow />

        {/* 2b. Seven signature moments */}
        <Moments served={(p) => served(p, sales)} />

        {/* 3. Three pillars */}
        <section className="kw-home-section" aria-labelledby="kw-pillars-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">One household plan</p>
              <h2 id="kw-pillars-title" className="kw-home-h2">Three habits that hold when the fake looks real.</h2>
              <p className="kw-home-sub">
                Advice from a dozen places becomes one shared plan, with owners, dates and checks. Every step is
                sourced and dated, and it runs on your own devices.
              </p>
            </div>
            <ol className="kw-home-pillars">
              {pillars.map((p) => (
                <li key={p.n} className="kw-home-pillar">
                  <span className="kw-home-pillar__n" aria-hidden="true">{p.n}</span>
                  <h3>{p.title}</h3>
                  <p>{p.body}</p>
                  <ul>
                    {p.items.map(([item, status]) => (
                      <li key={item} data-status={status === "now" || !showStatus() ? "now" : "planned"}>
                        {item}
                        {showStatus() && status === "planned" && <span className="kw-home-tag">Planned</span>}
                        {showStatus() && status === "february" && <span className="kw-home-tag">Course planned for February</span>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
            {showStatus() && <p className="kw-home-note">Items marked Planned are being built and are not available yet. The course is planned for February.</p>}
          </div>
        </section>

        {/* 4. Everything we cover */}
        <section className="kw-home-section kw-home-section--raised" aria-labelledby="kw-areas-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">Everything we cover</p>
              <h2 id="kw-areas-title" className="kw-home-h2">Not just AI. Every app, game, device and risk a family meets.</h2>
              <p className="kw-home-sub">Guides for each area publish as they pass our checks, each one sourced and dated.</p>
            </div>
            <ul className="kw-home-areas">
              {areas.map((a) => {
                const href = served(`/topics/${a.slug}`, sales) ?? served(a.free, sales);
                const inner = (
                  <>
                    <Icon name={a.icon} />
                    <span className="kw-home-area__title">{a.title}</span>
                    <span className="kw-home-area__body">{a.body}</span>
                    {href && <span className="kw-home-area__go" aria-hidden="true">→</span>}
                  </>
                );
                return (
                  <li key={a.title} className="kw-home-area">
                    {href ? <Link href={href} prefetch={false} className="kw-home-area__link">{inner}</Link> : <div className="kw-home-area__link">{inner}</div>}
                  </li>
                );
              })}
            </ul>
            {(served("/guides", sales) || served("/everything-we-cover", sales)) && (
              <p className="kw-home-more">
                {served("/guides", sales) && <Link href="/guides" prefetch={false}>Read the free guides <span aria-hidden="true">→</span></Link>}
                {served("/everything-we-cover", sales) && <Link href="/everything-we-cover" prefetch={false}>Everything we cover, A to Z <span aria-hidden="true">→</span></Link>}
              </p>
            )}
          </div>
        </section>

        {/* 4b. The whole package */}
        <section className="kw-home-section" aria-labelledby="kw-offer-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">One-stop family safety</p>
              <h2 id="kw-offer-title" className="kw-home-h2">Stop piecing it together from a dozen websites.</h2>
              <p className="kw-home-sub">
                Scam help, AI rules, app and device set-up, screen time, privacy and what to do when something goes
                wrong, for everyone from a first phone to a grandparent. One plan, one place.
              </p>
            </div>
            <FullOffer served={(p) => served(p, sales)} compact />
            {served("/what-you-get", sales) && (
              <p className="kw-home-more">
                <Link href="/what-you-get" prefetch={false}>See everything you get <span aria-hidden="true">→</span></Link>
              </p>
            )}
          </div>
        </section>

        {/* 5. The callback rule: free advice worth keeping even if you leave now */}
        <section className="kw-home-band" aria-labelledby="kw-band-title">
          <div className="container kw-home-band__inner">
            <p className="kw-home-label kw-home-label--on-dark">Free, and yours to keep</p>
            <h2 id="kw-band-title" className="kw-home-band__title">
              If a call or message asks for money or a code, hang up. Call back on a number you already have.
            </h2>
            <p className="kw-home-band__sub">
              Even if the voice sounds right. Even if they know the family code word. A real person will understand.
            </p>
            <p className="kw-home-band__actions">
              <Link className="button kw-home-band__button" href="/code-word" prefetch={false}>Make your family&apos;s callback card, free</Link>
            </p>
          </div>
        </section>

        {/* 6. Membership today */}
        <section className="kw-home-section" aria-labelledby="kw-today-title">
          <div className="container kw-home-split">
            <div>
              <p className="kw-home-label">Membership today</p>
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
              <p className="kw-home-fine">{offer.alsoIncluded}</p>
            </div>
          </div>
        </section>

        {/* 7. How we work */}
        <section className="kw-home-section kw-home-section--raised" aria-labelledby="kw-trust-title">
          <div className="container">
            <div className="kw-home-head">
              <p className="kw-home-label">How we work</p>
              <h2 id="kw-trust-title" className="kw-home-h2">Calm, sourced and on your side.</h2>
            </div>
            <div className="kw-home-trust">
              <div><h3>Your data</h3><p>{offer.data}</p></div>
              <div><h3>Sourced and dated</h3><p>Every step links to its source and shows when it was last checked. When something changes, we correct it and say so.</p></div>
              <div><h3>What it isn&apos;t</h3><p>{offer.isnt}</p></div>
            </div>
          </div>
        </section>

        {/* 8. Price (hidden on the free-only R0 site) */}
        {sales && (
          <section className="kw-home-section" aria-labelledby="kw-price-title" data-kw-buy>
            <div className="container narrow">
              <div className="kw-glass kw-home-price">
                <h2 id="kw-price-title" className="kw-home-h2">The price</h2>
                <p className="kw-home-price__line">{offer.priceLine}</p>
                <p className="kw-home-fine">{offer.refund}</p>
                <BuyBox sales={sales} />
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
