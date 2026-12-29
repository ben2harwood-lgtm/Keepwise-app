import React from "react";
import Link from "next/link";
import { brand } from "../../lib/brand";
import { HelpBlock, HelpText } from "../../components/safety/HelpText";
import { PageExit } from "../../components/free-tools/PageExit";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { EMERGENCY_CARDS, EMERGENCY_PAGE, HELP, SPECIALIST_LINES, plain, type Block, type Card } from "../../lib/safety/help-pages";
import { EMERGENCY_LINES } from "../../lib/safety/help-page-lines";
import { HOME_ABUSE_HELP, homeAbuseHelpHeld } from "../../lib/safety/home-abuse-help";
import { HomeAbuseCard } from "./HomeAbuseCard";
import styles from "./print.module.css";

const PAGE = "/emergency";
/** Pointers to another card, and the warning about this device. On paper every card is already there, so they aren't printed again. */
const SCREEN_ONLY: readonly Block[] = [HELP.NO_VOICE, HELP.LOW, HELP.CHECKED, HELP.NEXT_STEPS, EMERGENCY_PAGE.PLATFORM_BULLYING, EMERGENCY_LINES.NI_101];
const block = (line: Block, key: string | number) =>
  <HelpBlock key={key} block={line} page={PAGE} tel={styles.tel} className={SCREEN_ONLY.includes(line) ? "no-print" : undefined} />;

/** Screen-only in one card: the four long safeguarding addresses print once, in the last card, and that card follows the school card, which has just printed the 999 line. */
const SCREEN_ONLY_IN: Record<string, readonly string[]> = { scam: [SPECIALIST_LINES.ADULT_SERVICES], "support-options": [HELP.THRESHOLD] };

const article = (card: Card) => (
  <article key={card.id} id={card.id} className={card.whole ? `emergency-card ${styles.whole}` : "emergency-card"}>
    <h3>{card.title}</h3>
    {card.blocks.map((line, i) => (
      SCREEN_ONLY_IN[card.id]?.includes(plain(line))
        ? <HelpBlock key={i} block={line} page={PAGE} tel={styles.tel} className="no-print" />
        : block(line, i)
    ))}
  </article>
);

/** The words a link in the list uses, where they aren't the card's own title. */
const LABELS: Record<string, string> = { bullying: EMERGENCY_PAGE.BULLYING_LINK };

/**
 * /emergency after Astra's joined safeguarding check. The same guardrails as page.tsx: open to anyone, nothing to sell, and
 * only the routes to official help. Its words and their order are in lib/safety/help-pages.ts.
 */
export function EmergencyHelp({ children }: { children: React.ReactNode }) {
  const cards = EMERGENCY_CARDS();
  return (
    <div className={styles.printed}>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand-mark" href="/">
            <strong>{brand.name}</strong>
            <span>Emergency signpost</span>
          </Link>
          <nav className="nav">
            <Link href="/">Home</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </div>
      </header>

      <div className={`emergency-band ${styles.urgent}`} role="region" aria-labelledby="danger-now">
        <div className="container" id="danger-now">
          <HelpText line={HELP.THRESHOLD} page={PAGE} tel={styles.tel} />
        </div>
      </div>
      <PageExit />

      <main className={`${styles.sheet} ${styles.fourSheets}`}>
        <section className="page-hero">
          <div className="container">
            {block(HELP.NO_VOICE, "no-voice")}
            <h1 className="page-title">{EMERGENCY_PAGE.TITLE}</h1>
            <p className="page-lede">{EMERGENCY_PAGE.INTRO}</p>
            {block({ strong: HELP.MEDICAL }, "medical")}
            {block(HELP.LOW, "low")}
            {block({ strong: EMERGENCY_LINES.MISSING }, "missing")}
            <HelpBlock block={EMERGENCY_LINES.NI_101} page={PAGE} tel={styles.tel} />
            {block(HELP.CHECKED, "checked")}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }} aria-labelledby="who-to-contact">
          <nav className={`container narrow ${styles.jump} ${styles.jumpFirst}`} aria-labelledby="situations-title">
            <h2 id="situations-title" className={styles.jumpTitle}>{EMERGENCY_PAGE.SITUATIONS}</h2>
            <ul>
              {cards.filter((card) => card.id !== "no-voice").map((card) => <li key={card.id}><a href={`#${card.id}`}>{LABELS[card.id] ?? card.title}</a></li>)}
              {!homeAbuseHelpHeld() && <li><a href="#more-help">{HOME_ABUSE_HELP.TITLE}</a></li>}
            </ul>
          </nav>
          <h2 id="who-to-contact" className="visually-hidden">Who to contact</h2>
          <div className={styles.columns}>
            {/* A card for someone who can't speak, then blackmail, across the page. The rest go two to a row, as before. */}
            <div className={`container narrow ${styles.crisis}`}>{cards.slice(0, 2).map(article)}</div>
            <div className="container two-card-grid">
              {cards.slice(2).map(article)}
              {!homeAbuseHelpHeld() && <HomeAbuseCard exit={false} />}
            </div>
          </div>
        </section>

        <section className="section section-soft no-print">
          <div className="container narrow">
            <h2 className="section-title">There&apos;s nothing to sell you here.</h2>
            <p className="page-lede" style={{ fontSize: 19 }}>
              This page is free to read. If something urgent is
              happening, the routes above are the right ones — use them first.
            </p>
            <p>
              When you&apos;re ready, you can read about{" "}
              <Link href="/guides/picture-help">fake pictures or videos of your child</Link>,{" "}
              <Link href="/guides/ai-photo-apps">“nudify” apps</Link> or{" "}
              <Link href="/guides/ai-companions">AI companions</Link>.
            </p>
            <WhatNext page="/emergency" />
          </div>
        </section>
      </main>
      {children}
    </div>
  );
}
