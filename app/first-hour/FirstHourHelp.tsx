import React from "react";
import Link from "next/link";
import { brand } from "../../lib/brand";
import { HelpBlock } from "../../components/safety/HelpText";
import { PageExit } from "../../components/free-tools/PageExit";
import { PrintButton } from "../../components/free-tools/PrintButton";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { EasyRead, EasyReadLink } from "../../components/free-tools/LearningExtras";
import { EMERGENCY_LINES } from "../../lib/safety/help-page-lines";
import { FIRST_HOUR_KEPT as K, FIRST_HOUR_REUSED as KEPT, FIRST_HOUR_PAGE as F, HELP, REPORT_LIST, SPECIALIST_LINES, type Block } from "../../lib/safety/help-pages";
import { urgentLine } from "../../lib/safety/line-fixes";
import { CheckedAgainst, Step } from "./Step";
import { Line } from "./numbers";
import styles from "../../components/free-tools/FreeTools.module.css";

const PAGE = "/first-hour";
const TEL = `${styles.number} ${styles.tel}`;
/** A link to a card on /emergency, and the warning about this device, mean nothing on paper. The 999 warning is already printed at the top. */
const SCREEN_ONLY: readonly Block[] = [HELP.NO_VOICE, HELP.LOW, HELP.CHECKED, F.ANOTHER_ADULT, F.BANK_LINK];
const screen = (b: Block) => (SCREEN_ONLY.includes(b) ? styles.screenOnly : undefined);
const P = ({ b, first }: { b: Block; first?: boolean }) => <HelpBlock block={b} page={PAGE} tel={TEL} className={first ? styles.doFirst : screen(b)} />;
const Li = ({ b }: { b: Block }) => <HelpBlock block={b} page={PAGE} tel={TEL} as="li" className={screen(b)} />;
const List = ({ of }: { of: readonly Block[] }) => <ul>{of.map((b, i) => <Li key={i} b={b} />)}</ul>;

/** Many links lead straight to a step, past the 999 warning at the top of the page, so steps 1, 2 and 5 start with it. */
const Direct = () => (
  <>
    <HelpBlock block={{ strong: F.DIRECT }} page={PAGE} tel={TEL} className={styles.screenOnly} />
    <P b={HELP.NO_VOICE} />
  </>
);

const STEPS = [
  { id: "stop", title: F.STOP_TITLE },
  { id: "bank", title: "Call your bank" },
  { id: "secure", title: "Secure your accounts" },
  { id: "evidence", title: "Write down what happened" },
  { id: "report", title: "Report it" },
  { id: "rules", title: "What rules may apply" },
  { id: "family", title: KEPT.TELL_TITLE },
] as const;
const NI_101 = EMERGENCY_LINES.NI_101;

const transfer = KEPT.TRANSFER.replace("Tell your bank if your circumstances made you vulnerable.", SPECIALIST_LINES.REFUND_CLAIM);

/**
 * /first-hour after Astra's joined safeguarding check. The same guardrails as page.tsx: open to anyone, nothing to sell, and no
 * promise of a refund. New words are in lib/safety/help-pages.ts.
 */
export function FirstHourHelp() {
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
          <Line text={urgentLine()} />
        </div>
      </aside>
      <PageExit />

      <main className={`${styles.page} ${styles.firstHour}`}>
        <section className={styles.hero}>
          <div className="narrow">
            <p className={`${styles.kicker} ${styles.screenOnly}`}>Free · no account · nothing to buy</p>
            <h1 className={styles.title}>The first hour after a scam</h1>
            <P b={{ strong: HELP.COLLECTOR }} />
            <P b={HELP.NO_VOICE} />
            <P b={HELP.COURIER} />
            <P b={HELP.LOW} />
            <P b={{ strong: HELP.THREATS }} />
            <P b={HELP.CHECKED} />
            <p className={`${styles.lede} ${styles.screenOnly}`}>
              <Link href="/guides/hacked-account-or-lost-phone" prefetch={false}>{F.LOST}</Link>
            </p>
            <p className={`${styles.lede} ${styles.screenOnly}`}>
              <EasyReadLink intro={F.SHORT} />
            </p>
            <p className={`${styles.lede} ${styles.screenOnly}`}>{F.NOT_FAULT}</p>
            <nav aria-label="Steps on this page" className={styles.screenOnly}>
              <ol className={styles.meta}>
                {STEPS.map((s, i) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`}>{i + 1}. {s.title}</a>
                    {s.id === "bank" && <> <strong>{F.BANK_LINK}</strong></>}
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <Step n={1} id="stop" title={STEPS[0].title}>
            <Direct />
            <P first b={HELP.PRIVATE} />
            <P first b={HELP.HANG_UP} />
            <P first b={HELP.SCREEN} />
            <List of={[K.STOP, F.CALLERS]} />
          </Step>

          <Step n={2} id="bank" title={STEPS[1].title}>
            <Direct />
            <P b={F.BANK_LINK} />
            <P first b={HELP.PRIVATE} />
            <P first b={HELP.LANDLINE} />
            <P first b={F.CALL} />
            <List of={[F.CALL_EVEN_IF, HELP.MULE, HELP.TELL_BANK, F.ASK, F.VULNERABLE, F.NOTE, KEPT.PAID_BY_CARD, HELP.NO_PHONE, F.ANOTHER_ADULT]} />
            <P b={F.ONGOING} />
          </Step>

          <Step n={3} id="secure" title={STEPS[2].title}>
            <P first b={HELP.PRIVATE} />
            <P first b={F.PASSWORDS} />
            <List of={[F.SIGN_IN, F.OTHER_PASSWORDS, HELP.REMOVE_APP, F.NO_BANKING, K.CARD]} />
          </Step>

          <Step n={4} id="evidence" title={STEPS[3].title}>
            <div className={styles.callout}><P b={{ strong: HELP.PICTURE_RULE }} /></div>
            <P first b={HELP.PICTURE} />
            <P b={F.DETAILS} />
          </Step>

          <Step n={5} id="report" title={STEPS[4].title}>
            <Direct />
            <P first b={F.REPORT_FEAR} />
            {/* A 101 call on the line the scammer rang can reach them too. On paper step 2 has it. */}
            <HelpBlock block={HELP.LANDLINE} page={PAGE} tel={TEL} className={styles.screenOnly} />
            <List of={REPORT_LIST} />
            <List of={[HELP.TEXT_7726, F.EMAIL, F.UNSURE]} />
          </Step>

          <Step n={6} id="rules" title={STEPS[5].title}>
            <p className={styles.doFirst}>{KEPT.OUTCOME}</p>
            <List of={[
              { lead: "A bank transfer you were tricked into making.", rest: transfer },
              { lead: "A card payment.", rest: KEPT.CARD },
              { lead: "A payment you didn't make or agree to.", rest: KEPT.NOT_AGREED },
              { lead: "Cash, cryptocurrency or gift cards.", rest: KEPT.OTHER_MONEY },
            ]} />
            <p>
              <strong>If you disagree with your bank,</strong> complain to the bank first, then to the free <a href="https://www.financial-ombudsman.org.uk/">Financial Ombudsman Service</a>. {KEPT.DISAGREE}
            </p>
            <div className={styles.callout}><P b={F.SECOND} /></div>
          </Step>

          <Step n={7} id="family" title={STEPS[6].title}>
            <P first b={F.TELL} />
            <List of={[
              F.ROMANCE,
              KEPT.LOW,
              K.VERY_LOW,
            ]} />
          </Step>

          <section className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby="other">
            <h2 id="other" className={styles.panelTitle}>Something else happened?</h2>
            <div className={styles.panelBody}>
              <h3 className={styles.legend}>An account has been hacked</h3>
              <P b={HELP.PRIVATE} />
              <p>
                {KEPT.HACKED.replace("Then tell your contacts not to trust messages from that account for now.", HELP.WARN)} The <a href="https://www.ncsc.gov.uk/guidance/recovering-a-hacked-account">National Cyber Security Centre</a> has step-by-step help.
              </p>
              <h3 className={styles.legend}>A phone is lost or stolen</h3>
              <P b={{ strong: KEPT.THEFT }} />
              <P b={HELP.NO_VOICE} />
              <P b={HELP.PRIVATE} />
              <P b={F.LOST_PHONE} />
              <P b={KEPT.THEFT_REPORT} />
              <P b={NI_101} />
              <h3 className={styles.legend}>{F.PICTURE_TITLE}</h3>
              <P b={{ strong: urgentLine() }} />
              <P b={HELP.NO_VOICE} />
              <P b={F.PICTURE_THREATS} />
              <P b={{ strong: HELP.PICTURE_RULE }} />
              <P b={F.PICTURE_CHILD} />
              <P b={KEPT.ORDINARY_IMAGE} />
              <P b={KEPT.ADULT_IMAGE} />
              <P b={NI_101} />
            </div>
          </section>

          <EasyRead printable intro={F.SHORT}>
            <List of={[{ strong: urgentLine() }, { strong: HELP.COLLECTOR }, HELP.NO_VOICE, HELP.COURIER, HELP.LOW, HELP.THREATS, HELP.PRIVATE]} />
            <h3>1. {STEPS[0].title}</h3>
            <List of={[HELP.HANG_UP, HELP.SCREEN, K.SHORT_STOP]} />
            <h3>2. {STEPS[1].title}</h3>
            <List of={[HELP.LANDLINE, F.CALL, F.CALL_EVEN_IF, HELP.MULE, HELP.TELL_BANK, F.PROTECT, F.VULNERABLE, F.NOTE, F.SHORT_NO_PHONE, F.ANOTHER_ADULT]} />
            <h3>3. {STEPS[2].title}</h3>
            <List of={[F.CHANGES, HELP.REMOVE_APP, F.SHORT_PASSWORDS]} />
            <h3>4. {F.NOTES_TITLE}</h3>
            <List of={[{ strong: HELP.PICTURE_RULE }, HELP.PICTURE, K.SHORT_NOTE]} />
            <h3>5. {STEPS[4].title}</h3>
            <List of={[...REPORT_LIST, HELP.TEXT_7726]} />
            <h3>6. {STEPS[5].title}</h3>
            <List of={[K.SHORT_MONEY, SPECIALIST_LINES.REFUND, K.SHORT_AGAIN]} />
            <h3>7. {STEPS[6].title}</h3>
            <List of={[F.SHORT_TELL, KEPT.EASY_LOW, K.SHORT_VERY_LOW]} />
          </EasyRead>

          <section aria-labelledby="sources">
            <div className={`${styles.actions} ${styles.screenOnly}`}>
              <PrintButton label={F.PRINT} quiet />
            </div>
            <h2 id="sources" className={styles.srOnly}>Sources</h2>
            <CheckedAgainst figure={false} />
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
