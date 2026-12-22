import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { PrintButton } from "../../components/free-tools/PrintButton";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { EasyRead, EasyReadLink, FacilitatorNote, RecallPrompt, ReturnHook } from "../../components/free-tools/LearningExtras";
import { ImmediateSteps } from "./ImmediateSteps";
import { precautions } from "./precautions";
import styles from "../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  ...searchMetadata("/first-hour"),
  title: "The first hour after a scam",
  description:
    "Been scammed, or think you might have been? How to call your bank or 159, secure your accounts, write down what happened and report it. Free, no account.",
};

/**
 * /first-hour — signature moment 4. HARD GUARDRAILS (same as /emergency):
 *  - UNGATED and NON-MONETISED: no account, no price, no purchase prompt, no quiz. Minimal header.
 *  - Never promises a refund, an outcome or a deadline. Reimbursement is described as rules that MAY apply.
 *  - Right for each UK nation: Report Fraud covers England, Wales and Northern Ireland; Scotland reports
 *    to Police Scotland on 101.
 *  - Facts checked 6 Dec 2026, steps 1 to 3 re-checked 21 Dec 2026 (sources listed at the foot of the page). Recheck monthly.
 */

const STEPS = [
  { id: "stop", title: "Stop all contact" },
  { id: "bank", title: "Call your bank" },
  { id: "secure", title: "Secure your accounts" },
  { id: "evidence", title: "Write down what happened" },
  { id: "report", title: "Report it" },
  { id: "rules", title: "What rules may apply" },
  { id: "family", title: "Tell your family" },
] as const;

const REMOVE_APP = "If you installed an app because someone asked you to, remove it. Don't use online banking on that device until it has been checked.";
const IMAGE_WARNING = "Never screenshot, save or forward a nude or sexual image or video of anyone under 18, even as evidence.";

/** Changed 21 December 2026. Each line is registered word for word in content/claims/register.json. */
const COPY = {
  SCREEN: "Can someone see or control your screen? Disconnect that device from the internet now: turn off its Wi-Fi and mobile data, or unplug its network cable. Then use a different phone if you can.",
  CALL_BANK: "Use a different phone if you can. Call your bank on the number on your card or statement, or dial 159 yourself.",
  LANDLINE: "If the landline they rang is your only phone, first ring someone whose voice you know to check the line is clear, or wait at least 10 to 15 minutes, because the line can stay connected to the scammer.",
  ABOUT_159: "159 connects you to your own bank and covers most UK current accounts. If it doesn't work for your bank or phone, use the number on your card or statement. Your phone provider sets the call charge. 159 will never call you. Don't use a number a caller gives you. The sooner the bank knows, the more it may be able to do.",
  CALL_EVEN_IF: "Approved a payment, or shared a bank login, bank code or card details? Call even if nothing has left your account.",
  RECEIVED: "Money arrived that you weren't expecting, and someone wants it passed on? Don't send it. Tell your bank now.",
  PASSWORD: "If you gave away a password, change it now, starting with your email. Use a different device from the one the scammer reached.",
  CODE: "Gave away a sign-in code? If you can still get in, change the password and sign out all other devices. If you can't, start the service's own account recovery now. Type its address yourself.",
  CARD: "If you gave card details, call the bank or card provider and ask them to block the card. Don't use a banking app on a device the scammer may have reached.",
} as const;

function Step({ n, id, title, children }: { n: number; id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <div className={styles.panelHead}>
        <span className={styles.stepNumber} aria-hidden="true">{n}</span>
        <h2 id={`${id}-title`} className={styles.panelTitle}>
          <span className={styles.srOnly}>Step {n}: </span>
          {title}
        </h2>
      </div>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

export default function FirstHourPage() {
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand-mark" href="/">
            <strong>{brand.name}</strong>
            <span>The first hour</span>
          </Link>
          <nav className="nav" aria-label="Site">
            <Link href="/emergency">Emergency signpost</Link>
            <Link href="/privacy">Privacy</Link>
          </nav>
        </div>
      </header>

      <aside className={styles.urgentBand} aria-label="Urgent help">
        <div className="narrow">
          If someone is in danger, or a crime is happening right now, call <span className={styles.number}>999</span>.
        </div>
      </aside>

      <main className={`${styles.page} ${styles.firstHour}`}>
        <section className={styles.hero}>
          <div className="narrow">
            <p className={`${styles.kicker} ${styles.screenOnly}`}>Free · no account · nothing to buy</p>
            <h1 className={styles.title}>The first hour after a scam</h1>
            <p className={`${styles.lede} ${styles.screenOnly}`}>
              <Link href="/guides/hacked-account-or-lost-phone" prefetch={false}>Lost phone or hacked account? Start here.</Link>
            </p>
            <p className={`${styles.lede} ${styles.screenOnly}`}>
              <EasyReadLink />: shorter lines and bigger type.
            </p>
            <p className={`${styles.lede} ${styles.screenOnly}`}>
              Take a breath. You are far from alone, and it is not your fault: in 2025, people and businesses in the UK lost £576.4 million to scams that tricked them into sending money. Work through these steps in order. Most take a few minutes.
            </p>
            <nav aria-label="Steps on this page" className={styles.screenOnly}>
              <ol className={styles.meta}>
                {STEPS.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{i + 1}. {s.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <Step n={1} id="stop" title="Stop all contact">
            <p className={styles.doFirst}>{COPY.SCREEN}</p>
            <p className={styles.doFirst}>Hang up, stop replying, and don&apos;t send any more money.</p>
            <ul>
              <li>Don&apos;t argue or tell them you know. Just stop.</li>
              <li>If they call back pretending to be your bank, the police or a lawyer, hang up. Real ones will never ask you to move money to keep it safe.</li>
            </ul>
          </Step>

          <Step n={2} id="bank" title="Call your bank">
            <p className={styles.doFirst}>{COPY.CALL_BANK}</p>
            <p>{COPY.LANDLINE}</p>
            <p>{COPY.ABOUT_159}</p>
            <ul>
              <li>{COPY.CALL_EVEN_IF}</li>
              <li>{COPY.RECEIVED}</li>
              <li>Ask the bank to try to stop or recall the payment, block your cards, and check for any other payments or new payees.</li>
              <li>Write down the date, the time, who you spoke to and any reference number.</li>
              <li>Paid by card on a website? Call your card provider in the same way.</li>
            </ul>
          </Step>

          <Step n={3} id="secure" title="Secure your accounts">
            <p className={styles.doFirst}>{COPY.PASSWORD}</p>
            <ul>
              <li>{COPY.CODE}</li>
              <li>Your email can reset everything else, so do it first. Then banking, then anything that uses the same password.</li>
              <li>Turn on 2-step verification wherever you can.</li>
              <li>{REMOVE_APP}</li>
              <li>{COPY.CARD}</li>
            </ul>
          </Step>

          <Step n={4} id="evidence" title={STEPS[3].title}>
            <div className={styles.callout}>
              <p>
                <strong>{IMAGE_WARNING}</strong> Go to the <Link href="/emergency">emergency signpost</Link> instead.
              </p>
            </div>
            <p className={styles.doFirst}>Don&apos;t delete other evidence yet. Write down what happened while it&apos;s fresh.</p>
            <ul>
              {/* Red-team F2: the condition comes first so a stressed reader sees it before "screenshot". */}
              <li><strong>Only if no image or video is visible, and never an image or video of anyone under 18:</strong> screenshot the messages, the profile and any website address.</li>
              <li>Note the number that called you, the time, and the account details you paid.</li>
              <li>Keep emails, receipts and bank statements together.</li>
            </ul>
          </Step>

          <Step n={5} id="report" title="Report it">
            <p className={styles.doFirst}>Reporting helps police link cases, and your bank may ask for the reference.</p>
            <ul>
              <li>
                <strong>England, Wales and Northern Ireland:</strong> <a href="https://www.reportfraud.police.uk/">Report Fraud</a> online, or call <span className={styles.number}>0300 123 2040</span>.
              </li>
              <li>
                <strong>Scotland:</strong> call Police Scotland on <span className={styles.number}>101</span>.
              </li>
              <li><strong>{IMAGE_WARNING}</strong> Only forward messages that contain text alone.</li>
              <li>Forward a scam text to <span className={styles.number}>7726</span>. It&apos;s free.</li>
              <li>Forward a scam email to <a href="mailto:report@phishing.gov.uk">report@phishing.gov.uk</a>.</li>
              <li>If it started on a website, app or social media, report the account there too.</li>
            </ul>
          </Step>

          <Step n={6} id="rules" title="What rules may apply">
            <p className={styles.doFirst}>We can&apos;t tell you whether you&apos;ll get money back. Your bank decides, and you can challenge its answer.</p>
            <ul>
              <li>
                <strong>A bank transfer you were tricked into making.</strong> Since October 2024, UK banks and payment firms have had to reimburse many victims of these scams when the money went by Faster Payments or CHAPS, up to £85,000 per claim. They can take off up to £100, and they can refuse in a few cases, such as gross negligence, which is a high bar. Neither applies if something about your circumstances made it harder for you to protect yourself from the scam, so tell your bank if that was true for you.
              </li>
              <li>
                <strong>A card payment.</strong> Ask your card provider about a chargeback. If you paid at least part of it on a credit card and the item&apos;s cash price was more than £100 and no more than £30,000, Section 75 of the Consumer Credit Act may also help.
              </li>
              <li>
                <strong>A payment you didn&apos;t make or agree to.</strong> Different rules apply. Tell your bank it was taken without your permission.
              </li>
              <li>
                <strong>Cash, cryptocurrency or gift cards.</strong> The rules above usually don&apos;t cover these, but report it anyway.
              </li>
              <li>
                <strong>If you disagree with your bank,</strong> complain to the bank first, then to the free <a href="https://www.financial-ombudsman.org.uk/">Financial Ombudsman Service</a>.
              </li>
            </ul>
            <div className={styles.callout}>
              <p>
                <strong>Watch for a second scam.</strong> Anyone who contacts you offering to get your money back for a fee is very likely another scammer.
              </p>
            </div>
          </Step>

          <Step n={7} id="family" title="Tell your family">
            <p className={styles.doFirst}>Tell one person you trust today. No blame: these scams are built to fool careful people.</p>
            <ul>
              <li>Warn family and friends if the scammer used your name, number or accounts.</li>
              <li>When you&apos;re ready, agree a <Link href="/code-word">family code word and callback rule</Link> together, so the next call is easier to check.</li>
              <li>
                If this has left you very low, talk to someone now: Samaritans, any time, on <span className={styles.number}>116 123</span>.
              </li>
            </ul>
          </Step>

          <section className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby="other">
            <h2 id="other" className={styles.panelTitle}>Something else happened?</h2>
            <div className={styles.panelBody}>
              <h3 className={styles.legend}>An account has been hacked</h3>
              <p>
                Use the service&apos;s own recovery page: type its address yourself, never use a link from a message. Start with your email account. Then change the password, turn on 2-step verification, check the recovery phone and email, and tell your contacts not to trust messages from that account for now. The <a href="https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account">National Cyber Security Centre</a> has step-by-step help.
              </p>
              <h3 className={styles.legend}>A phone is lost or stolen</h3>
              <p>
                From another device you trust, try to lock the phone. Open Find My for an iPhone or Find Hub for Android and mark the phone as lost. Call your mobile network to block the SIM even if you couldn&apos;t lock the phone. If it was stolen, report it to the police on <span className={styles.number}>101</span>. Then change your email and banking passwords.
              </p>
              <h3 className={styles.legend}>A private or intimate image or video has been shared</h3>
              <p>{"Don't pay, and don't save, screenshot or forward it."}</p>
              <p>
                {"If you're under 18, anyone in it was under 18 when it was taken, or someone is making threats, use the routes on the"} <Link href="/emergency">emergency signpost</Link>.
              </p>
              <p>
                {"If you're 18 or over and everyone in it was 18 or over when it was taken, report it to police on"} <span className={styles.number}>101</span> and contact the <a href="https://revengepornhelpline.org.uk/">Revenge Porn Helpline</a> (<span className={styles.number}>0345 6000 459</span>); if the person pictured already has a copy, they can also use <a href="https://stopncii.org/">StopNCII</a> to help stop it spreading on platforms that take part.
              </p>
            </div>
          </section>

          <RecallPrompt
            title="Say the steps back"
            question="Cover the page. Say the five steps in order, out loud, to someone or to yourself. Then check."
            answer="Stop contact. Call your bank, or 159. Change passwords, email first. Write down what happened. Report it."
          />

          <ReturnHook
            intro="A month on, come back to this page for two minutes and check each line. If a line does not fit your case, skip it."
            checks={[
              "If you see a payment on your bank statement that you don't know, then call your bank straight away.",
              "If anyone contacts you offering to get your money back for a fee, then stop and don't pay. It is very likely another scam.",
              "If you have not yet told someone you trust, tell one person this week. If you're under 18, tell a trusted adult.",
              "If you were given a reference number, then keep it until the bank or police say the case is closed.",
            ]}
          />

          <FacilitatorNote
            ifWrong="If they replied, paid or clicked, don't ask why. Say: 'Thank you for telling me. Let's do the next step.' Blame makes people hide things."
            light="Once everyone is safe and any urgent 999 or bank call is done, do one step, then a pause and a drink of water. Doing the steps in order matters more than doing them fast."
            stop="Do steps 1 to 3 first. If they are too upset to go on, the rest can wait until later today. If they feel very low, call Samaritans on 116 123 with them."
          />

          <EasyRead printable intro="Short steps, in this order. Do one at a time. It is not your fault.">
            {/* 999 comes first, in the urgent band's own words. Steps 1 and 2 reuse the approved 21 Dec lines word for word. */}
            <p><strong>If someone is in danger, or a crime is happening right now, call 999.</strong></p>
            <ImmediateSteps
              disconnect={precautions.disconnect}
              bank={<><li>{COPY.CALL_BANK}</li><li>{COPY.LANDLINE}</li><li>{COPY.ABOUT_159}</li></>}
              beforePasswords={precautions.beforePasswords}
            />
            <h3>4. Write down what happened</h3>
            <ul>
              <li>Never screenshot, save or send a nude or sexual picture or video of anyone under 18. Not even as proof.</li>
              <li>Write down the time and the phone number.</li>
              <li>Keep your emails and receipts.</li>
            </ul>
            <h3>5. Report it</h3>
            <ul>
              <li>England, Wales and Northern Ireland: Report Fraud. Phone 0300 123 2040.</li>
              <li>Scotland: phone Police Scotland on 101.</li>
              <li>Forward scam texts to 7726. It is free.</li>
            </ul>
            <h3>After the five steps</h3>
            <ul>
              <li>{"We can't say if you will get money back."}</li>
              <li>Your bank decides.</li>
              <li>You can ask them to look again.</li>
              <li>{"Tell one person you trust. If you're under 18, tell a trusted adult."}</li>
              <li>Feeling very low? Samaritans, any time: 116 123.</li>
            </ul>
            <p>These numbers come from the full page above, last checked 6 December 2026.</p>
          </EasyRead>

          <section aria-labelledby="sources">
            <div className={`${styles.actions} ${styles.screenOnly}`}>
              <PrintButton label="Print this page" quiet />
            </div>
            <h2 id="sources" className={styles.srOnly}>Sources</h2>
            <p className={styles.source}>
              Last checked 6 December 2026 against: Stop Scams UK (159); Report Fraud and Police Scotland (reporting routes); the Payment Systems Regulator (reimbursement rules and protections for vulnerable customers); UK Finance Annual Fraud Report 2026 (authorised push payment fraud losses for 2025); the Financial Ombudsman Service; the National Cyber Security Centre; Samaritans. Steps 1 to 3 re-checked 21 December 2026 against Stop Scams UK, Report Fraud, Stop! Think Fraud, the Metropolitan Police, Age UK, Which?, the Financial Conduct Authority and the National Cyber Security Centre. This is general guidance, not legal or financial advice. {brand.name} is not an emergency service and can&apos;t act for you with your bank or the police.
            </p>
          </section>
          <WhatNext page="/first-hour" />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <p>There&apos;s nothing to sell you on this page. Everything here is free.</p>
          <p>
            <Link href="/">Home</Link>
            {" / "}
            <Link href="/emergency">Emergency signpost</Link>
            {" / "}
            <Link href="/privacy">Privacy</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
