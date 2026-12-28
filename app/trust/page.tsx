import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Research } from "../../components/trust/Research";
import { TrustShell } from "../../components/trust/TrustShell";
import { claimSignedOff, trustPageClaim } from "../../lib/trust/claims";
import { freshnessListAvailable } from "../../lib/trust/freshness-page";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { CHECK_RULE, CHECK_RULE_CLAIMS } from "../../lib/trust/check-rule";
import { checkRuleClaim } from "../../lib/trust/claims";
import { salesShown, servedPath } from "../../lib/release";
import { brand } from "../../lib/brand";
import { urgentLine } from "../../lib/safety/line-fixes";
import { legal } from "../../lib/legal";
import styles from "../../components/trust/Trust.module.css";

const LEDE = "Seven straight answers about where KeepWise's advice comes from, how it is checked, and what happens when we get something wrong.";
const INDEPENDENCE = "No app, phone or games company pays us to appear or to be recommended, and our guides carry no affiliate links.";
const REVIEW = "No outside specialist has reviewed our advice yet.";
// Round 6 (Astra B4): the old "every guide shows the date it was last checked" promise was false. These replace it
// and stay hidden until Ben signs each one. Round 7 (Astra B61) narrowed them to what the review records hold: a full
// check covers product instructions, an AI model does it, and only some pages get browser checks.
const LINK_DATE = "A date beside a link tells you when that source was consulted.";
const AIM = "We aim to compare each product instruction with the maker's official guidance.";
const SCREEN = "If a screen differs, follow the maker's current help.";
const AUTO = "Our automatic checks look for certain unsupported promises and unregistered figures.";
const BROWSER = "We also run accessibility and layout checks on selected pages before release.";
const AI_CHECK = "We use AI to help compare product instructions with official pages.";
const MAY_NEED = "A guide may still need a full source check for its current version.";
const NOT_HUMAN = "A human editor did not carry out those checks.";
const BEN = "Ben approves the wording separately.";
const SHOWN = "We show confirmed check dates and any gaps in our guide list.";
const EDIT = "Editing a guide doesn't renew its source check.";
const WINDOWS = "We aim to review AI guides every 60 days and setup, scam and family guides every 90 days.";
const SEE_GAPS = "See guide check dates and gaps.";
const NO_LIST = "The guide check list is not available yet.";

/**
 * Question 4's lines wait for Ben. Until one of them is signed the question isn't shown, the rest are numbered
 * without a gap and the intro drops its promise of seven answers (review of 56b8772f).
 */
function currentAnswers() {
  // The list must really be open before anything promises it or links to it (Astra R21, J01-4).
  const list = freshnessListAvailable();
  // Locked until the approval record unlocks dates (lib/launch.ts): nothing here promises them, the list or its gaps.
  const dates = GUIDE_CHECK_DATES_OPEN;
  const shown = dates && list && trustPageClaim("CLM-7492", SHOWN);
  const windows = trustPageClaim("CLM-7493", EDIT) && trustPageClaim("CLM-7495", WINDOWS);
  // When a check is overdue, and what then: the rule's own sentence (lib/trust/check-rule.ts).
  const overdue = dates && list && windows && checkRuleClaim(CHECK_RULE_CLAIMS.overdue, CHECK_RULE.overdue, "/trust");
  const gaps = dates && list && trustPageClaim("CLM-7488", SEE_GAPS);
  const noList = !list && trustPageClaim("CLM-433-013", NO_LIST);
  return { shown, windows, overdue, gaps, noList, any: shown || windows || gaps || noList };
}

export const metadata: Metadata = {
  ...searchMetadata("/trust"),
  title: "How KeepWise checks its advice",
  ...(currentAnswers().any ? { description: LEDE } : {}),
};

/**
 * /trust (KW139, Team 10 Trust and sources): the trust strategy's seven questions, answered with today's real
 * workflow only. Keep the registered statements in sync with content/claims/register.json.
 */
export default function TrustPage() {
  const email = brand.supportEmail;
  // The direct support line waits for Ben's sign-off on CLM-860 and CLM-1043.
  const supportLine = claimSignedOff("CLM-860") && claimSignedOff("CLM-1043");
  const fallbackEmail = legal.supportEmail !== "to be confirmed" ? legal.supportEmail : null;
  const current = currentAnswers();
  // Questions after 4 move up one while 4 is hidden.
  const n = (question: number) => (question > 4 && !current.any ? question - 1 : question);
  return (
    <TrustShell current="/trust" title="How KeepWise checks its advice" lede={current.any ? LEDE : ""}>
      <ol className={styles.questions}>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-who">
            <h2 id="q-who" className={styles.h2}>1. Who writes it?</h2>
            <div className={styles.prose}>
              <p>
                KeepWise is run by its founder, Ben. Much of the drafting, coding and checking is done by AI models
                working to written rules. Ben approves every claim we make about KeepWise and decides what is published.
              </p>
              {trustPageClaim("CLM-011", REVIEW) && <p>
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
                National Cyber Security Centre, Report Fraud, Ofcom and others.
                {trustPageClaim("CLM-7486", LINK_DATE) && ` ${LINK_DATE}`}
                {/* What a check date means: the rule's own sentence, written once (lib/trust/check-rule.ts). */}
                {GUIDE_CHECK_DATES_OPEN && checkRuleClaim(CHECK_RULE_CLAIMS.meaning, CHECK_RULE.meaning, "/trust") && ` ${CHECK_RULE.meaning}`}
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
              {trustPageClaim("CLM-7489", AIM) && trustPageClaim("CLM-7490", SCREEN) && <p>{AIM} {SCREEN}</p>}
              {/* Who did the checking sits with how it is checked (Astra B61, J01-6). Signed as one statement. */}
              {trustPageClaim("CLM-7494", AI_CHECK) && trustPageClaim("CLM-433-002", NOT_HUMAN) && trustPageClaim("CLM-433-012", MAY_NEED) &&
                trustPageClaim("CLM-433-003", BEN) && <p>{AI_CHECK} {NOT_HUMAN} {MAY_NEED} {BEN}</p>}
              {/* The old list promised a check of every claim and every changed page. Both overstated it (Astra B61, J01-7). */}
              {trustPageClaim("CLM-366-821", AUTO) && trustPageClaim("CLM-7491", BROWSER) && <p>{AUTO} {BROWSER}</p>}
              <p>
                Anything touching payments, personal data, privacy or legal wording is also checked by a second AI model
                from a different company before it goes live.
              </p>
            </div>
          </section>
        </li>
        {current.any && <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-current">
            <h2 id="q-current" className={styles.h2}>4. How do you know it&rsquo;s still right?</h2>
            <div className={styles.prose}>
              {current.shown && <p>{SHOWN}</p>}
              {current.windows && <p>{EDIT} {WINDOWS}{current.overdue && ` ${CHECK_RULE.overdue}`}</p>}
              {current.noList && <p>{NO_LIST}</p>}
              {current.gaps && <p><Link href="/trust/freshness">{SEE_GAPS}</Link></p>}
            </div>
          </section>
        </li>}
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-limits">
            <h2 id="q-limits" className={styles.h2}>{n(5)}. What won&rsquo;t KeepWise say?</h2>
            <div className={styles.prose}>
              <p>
                We never describe an app, a device or a setting as safe. We don&rsquo;t claim to recognise every
                scam or fake, and we teach you not to rely on how something looks. Settings lower some risks; they never
                remove them. When something matters, check another way: call back on a number you already have, or ask
                someone you trust.
              </p>
              <p>
                KeepWise doesn&rsquo;t receive incident reports or monitor emergencies. {urgentLine()} If something has
                already happened, go to <Link href="/first-hour">the first hour after a scam</Link> or the{" "}
                <Link href="/emergency">emergency signpost</Link>.
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-wrong">
            <h2 id="q-wrong" className={styles.h2}>{n(6)}. What happens when you get something wrong?</h2>
            <div className={styles.prose}>
              <p>
                For corrections and withdrawals, see the <Link href="/trust/corrections">correction log</Link> for
                what changed, why and when.
              </p>
              <p>
                {supportLine ? (
                  <>
                    For support, account deletion or corrections, email <a href={`mailto:${email}`}>{email}</a>.
                    Spotted something wrong? Include the page and what you saw.
                  </>
                ) : fallbackEmail ? (
                  <>Spotted something wrong? Email <a href={`mailto:${fallbackEmail}`}>{fallbackEmail}</a> with the page and what you saw.</>
                ) : (
                  <>Spotted something wrong? Tell us through the contact details on our <Link href="/privacy">privacy page</Link>, with the page and what you saw.</>
                )}
              </p>
            </div>
          </section>
        </li>
        <li>
          <section className={`kw-glass ${styles.panel}`} aria-labelledby="q-money">
            <h2 id="q-money" className={styles.h2}>{n(7)}. Who pays for KeepWise?</h2>
            <div className={styles.prose}>
              <p>
                The guides are free.{" "}
                {salesShown() ? "Families who choose a membership help pay for KeepWise." : "When memberships open, the families who choose one will help pay for KeepWise."}
                {trustPageClaim("CLM-009", INDEPENDENCE) && ` ${INDEPENDENCE}`}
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
      <Research surface="/trust" />
      <p className={styles.note}>
        This page describes how KeepWise works today, not plans. Edition 7 December 2026.
      </p>
    </TrustShell>
  );
}
