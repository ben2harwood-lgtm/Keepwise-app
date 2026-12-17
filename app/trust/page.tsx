import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { TrustShell } from "../../components/trust/TrustShell";
import { claims } from "../../content/claims/register.json";
import { validDay } from "../../contracts/primitives";
import { FRESHNESS_DAYS } from "../../lib/trust/freshness";
import { salesShown, servedPath } from "../../lib/release";
import { legal } from "../../lib/legal";
import styles from "../../components/trust/Trust.module.css";

const LEDE = "Seven straight answers about where KeepWise's advice comes from, how it is checked, and what happens when we get something wrong.";
const INDEPENDENCE = "No app, phone or games company pays us to appear or to be recommended, and our guides carry no affiliate links.";
const REVIEW = "No outside specialist has reviewed our advice yet.";

// A register edit alone must never substitute new copy into this server page.
function approved(id: string, wording: string) {
  const matches = claims.filter(c => c.id === id);
  if (matches.length !== 1) return false;
  const claim = matches[0];
  const today = new Date().toISOString().slice(0, 10);
  return claim.status === "approved" && claim.approvedBy === "Ben" &&
    validDay(claim.approvedOn) && claim.approvedOn <= today &&
    (!("endsOn" in claim) || (validDay(claim.endsOn) && claim.endsOn >= today)) &&
    [claim.evidence, claim.scope, claim.owner, claim.withdrawWhen].every(s => s?.trim().length >= 3) &&
    claim.sources?.includes("app/trust/page.tsx") && claim.surfaces?.includes("/trust") &&
    claim.wording === wording;
}

export const metadata: Metadata = {
  ...searchMetadata("/trust"),
  title: "How KeepWise checks its advice",
  description: LEDE,
};

/**
 * /trust (KW139, Team 10 Trust and sources): the trust strategy's seven questions, answered with today's real
 * workflow only. Keep the registered statements in sync with content/claims/register.json.
 */
export default function TrustPage() {
  const email = legal.supportEmail !== "to be confirmed" ? legal.supportEmail : null;
  return (
    <TrustShell current="/trust" title="How KeepWise checks its advice" lede={LEDE}>
      <ol className={styles.questions}>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-who">
            <h2 id="q-who" className={styles.h2}>1. Who writes it?</h2>
            <div className={styles.prose}>
              <p>
                KeepWise is run by its founder, Ben. Much of the drafting, coding and checking is done by AI models
                working to written rules. Ben approves every claim we make about KeepWise and decides what is published.
              </p>
              {approved("CLM-011", REVIEW) && <p>
                {REVIEW} When one does, we will name them on{" "}
                <Link href="/trust/people">who is behind KeepWise</Link>, with their permission, and say exactly what
                they looked at.
              </p>}
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-where">
            <h2 id="q-where" className={styles.h2}>2. Where does each step come from?</h2>
            <div className={styles.prose}>
              <p>
                From the official pages of the company or public body involved: Apple, Google, the app makers, the
                National Cyber Security Centre, Report Fraud, Ofcom and others. Every free guide lists the pages it was
                checked against, with links, under &ldquo;Checked against&rdquo;.
              </p>
              <p>
                For our main advice, such as calling back on a number you already have, <Link href="/trust/evidence">why
                we advise this</Link> shows the research behind it, how strong it is, and what is still unknown.
              </p>
              <p>If a menu on your screen differs from ours, the official page is the one to follow.</p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-how">
            <h2 id="q-how" className={styles.h2}>3. How is it checked?</h2>
            <div className={styles.prose}>
              <p>Before a guide is published, each step is compared with the official page it comes from. Then every change to the site runs automatic checks that:</p>
              <ul>
                <li>refuse words we never use, such as saying a setting or app makes anyone &ldquo;safe&rdquo;;</li>
                <li>refuse any figure or comparison that isn&rsquo;t in our claims register with its source, scope and an end date;</li>
                <li>test every changed page for accessibility at phone and desktop size, in light and dark mode, and zoomed to twice the size.</li>
              </ul>
              <p>
                Anything touching payments, personal data, privacy or legal wording is also checked by a second AI model
                from a different company before it goes live.
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-current">
            <h2 id="q-current" className={styles.h2}>4. How do you know it&rsquo;s still right?</h2>
            <div className={styles.prose}>
              <p>
                Every guide shows the date it was last checked. &ldquo;Checked&rdquo; means someone opened the official
                pages again and compared every step, not that the page was edited. Each kind of guide must be rechecked
                within a set time: setup and scam guides within {FRESHNESS_DAYS["Setup guide"]} days, AI guides within{" "}
                {FRESHNESS_DAYS["AI guide"]} days, and family guides within {FRESHNESS_DAYS["Family guide"]} days.
              </p>
              <p>
                <Link href="/trust/freshness">See when each guide was last checked</Link>, including any that are
                overdue.
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-limits">
            <h2 id="q-limits" className={styles.h2}>5. What won&rsquo;t KeepWise say?</h2>
            <div className={styles.prose}>
              <p>
                We never describe an app, a device or a setting as safe. We don&rsquo;t claim to recognise every
                scam or fake, and we teach you not to rely on how something looks. Settings lower some risks; they never
                remove them. When something matters, check another way: call back on a number you already have, or ask
                someone you trust.
              </p>
              <p>
                KeepWise doesn&rsquo;t receive incident reports or monitor emergencies. If something has already
                happened, go to <Link href="/first-hour">the first hour after a scam</Link> or the{" "}
                <Link href="/emergency">emergency signpost</Link>.
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-wrong">
            <h2 id="q-wrong" className={styles.h2}>6. What happens when you get something wrong?</h2>
            <div className={styles.prose}>
              <p>
                For corrections and withdrawals, see the <Link href="/trust/corrections">correction log</Link> for
                what changed, why and when.
              </p>
              <p>
                {email ? (
                  <>Spotted something wrong? Email <a href={`mailto:${email}`}>{email}</a> with the page and what you saw.</>
                ) : (
                  <>Spotted something wrong? Tell us through the contact details on our <Link href="/privacy">privacy page</Link>, with the page and what you saw.</>
                )}
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-money">
            <h2 id="q-money" className={styles.h2}>7. Who pays for KeepWise?</h2>
            <div className={styles.prose}>
              <p>
                Families who choose a membership. The guides are free.
                {approved("CLM-009", INDEPENDENCE) && ` ${INDEPENDENCE}`}
              </p>
              <p>
                See {salesShown() && servedPath("/pricing") && (
                  <span data-kw-buy><Link href="/pricing">what membership costs</Link> and </span>
                )}<Link href="/privacy">how we handle your data</Link>.
              </p>
            </div>
          </section>
        </li>
      </ol>
      <p className={styles.note}>
        This page describes how KeepWise works today, not plans. Edition 7 December 2026.
      </p>
    </TrustShell>
  );
}
