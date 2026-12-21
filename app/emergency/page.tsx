import { searchMetadata } from "@/lib/search";
import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "../../lib/brand";
import { WhatNext } from "../../components/free-tools/WhatNext";
import { crisisRouteEnabled } from "../../lib/crisis-route";
import styles from "./print.module.css";

export const metadata: Metadata = {
  ...searchMetadata("/emergency"),
  title: "Emergency signpost — who to contact right now",
  description:
    "A calm list of the right place to go for each online-safety situation. Free, ungated routing to the UK services set up to help.",
};

/**
 * /emergency — the emergency signpost (spec §2 + §7.7). HARD GUARDRAILS:
 *  - UNGATED: reachable without login or purchase (this is a public route with no
 *    auth check anywhere in its tree).
 *  - NON-MONETISED: NO upsell, NO pricing/checkout/quiz CTA. It therefore uses a
 *    minimal header/footer (Home + Privacy only), NOT the marketing SiteHeader.
 *  - ROUTING ONLY: signposts to the proper authorities; no bespoke incident advice.
 *  - Numbers/links match the current route-source log (checked 2026-06-27;
 *    distress routes re-checked 2026-11-20; a closed crisis line was removed).
 *
 * NSPCC Helpline hours: phone 0808 800 5000, 10am to 4pm, Monday to Friday; email 11am to 4pm, seven days.
 * Source: https://www.nspcc.org.uk/about-us/our-services/nspcc-helpline/ (read 18 Dec 2026 by the
 * coordinator for the red-team fix, finding K1). Keep "Mon–Fri 10am–4pm" exactly; recheck before any change.
 *
 * Do not add tracking beyond the plain global pageview, and do not add any
 * purchase prompt to this file — both are tested guardrails.
 */
/** A phone number that dials when tapped. The visible text is always the number dialled. */
function Tel({ n }: { n: string }) {
  return <a className={styles.tel} href={`tel:${n.replace(/ /g, "")}`}>{n}</a>;
}

/** An official site, opened in a new tab so this page stays open. The link says so in words. */
function External({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}<span className={styles.newTab}> (opens in a new tab)</span>
    </a>
  );
}

const SITUATIONS = [
  { id: "sextortion", label: "Sextortion or blackmail" },
  { id: "image-shared", label: "A nude or sexual image of an under-18" },
  { id: "grooming", label: "Suspected grooming" },
  { id: "scam", label: "A scam, fraud or money lost" },
  { id: "platform", label: "Harmful content or abuse on a platform" },
  { id: "distress", label: "Your child is distressed or at risk of self-harm" },
  { id: "school", label: "A concern connected to school" },
  { id: "worried", label: "Worried about a child in general" },
] as const;

export default function EmergencyPage() {
  const childSteps = crisisRouteEnabled();
  return (
    <>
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

      <div className={`emergency-band ${styles.urgent}`} role="region" aria-label="In immediate danger">
        <div className="container">
          If a child is in immediate danger, call <Tel n="999" /> now.
        </div>
      </div>

      <main className={styles.sheet}>
        <section className="page-hero">
          <div className="container">
            <p className="eyebrow" style={{ color: "var(--emergency)" }}>
              Emergency signpost
            </p>
            <h1 className="page-title">
              If something is happening right now, use the right route first.
            </h1>
            <p className="page-lede">
              This page tells you who to contact. {brand.name} doesn&apos;t
              handle emergencies or give bespoke incident advice — it points you
              to the services set up to help. We don&apos;t monitor, investigate,
              or intervene.
            </p>
          </div>
        </section>

        {/* Dark until its claims are approved (lib/crisis-route.ts). Every step reuses the cards' wording below exactly. */}
        {childSteps && (
          <section id="child-threatened" className={styles.crisis} aria-labelledby="child-threatened-title">
            <div className="container narrow">
              <h2 id="child-threatened-title" className={styles.crisisTitle}>
                If your child is being threatened or blackmailed
              </h2>
              <p className={styles.crisisLede}>For example, someone is threatening to share a nude or intimate image unless your child pays or sends more. Take these steps in order.</p>
              <ol className={styles.steps}>
                <li><strong>If anyone is in immediate danger or someone is threatening violence, call <Tel n="999" /> now.</strong></li>
                <li>If there is no immediate danger, report the blackmail to police on <Tel n="101" /> now. You can report the threat even if you have never seen the image.</li>
                <li><strong>Stop all contact. Don&apos;t pay.</strong> Paying tends to invite more demands.</li>
                <li>Do not save, screenshot, copy, download, forward, or ask a child to resend a nude or sexual image of an under-18.</li>
                <li>For suspected online child sexual abuse or grooming, you can also report to <External href="https://www.ceop.police.uk/ceop-reporting/">CEOP</External>.</li>
                <li><External href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">Report Remove</External> (Childline + Internet Watch Foundation) helps under-18s get an image removed or pre-emptively blocked. You can also use <External href="https://takeitdown.ncmec.org/">Take It Down</External>.</li>
                <li>It is not the child&apos;s fault. <External href="https://www.childline.org.uk/">Childline</External> (under-19s): <Tel n="0800 1111" />. NSPCC Helpline: <Tel n="0808 800 5000" /> (phone Mon–Fri 10am–4pm).</li>
              </ol>
            </div>
          </section>
        )}

        <nav className={`container narrow ${styles.jump}`} aria-labelledby="situations-title">
          <h2 id="situations-title" className={styles.jumpTitle}>{childSteps ? "Something else? Find your situation" : "Find your situation"}</h2>
          <ul>
            {SITUATIONS.map((s) => (
              <li key={s.id}><a href={`#${s.id}`}>{s.label}</a></li>
            ))}
          </ul>
        </nav>

        <section className="section" style={{ paddingTop: 0 }} aria-labelledby="who-to-contact">
          <h2 id="who-to-contact" className="visually-hidden">Who to contact</h2>
          <div className="container two-card-grid">
            <article id="sextortion" className="emergency-card">
              <h3>Sextortion or blackmail in progress</h3>
              <p>
                Someone threatening to share a nude or intimate image unless paid.
              </p>
              <p>
                <strong>
                  If anyone is in immediate danger or someone is threatening
                  violence, call <Tel n="999" /> now.
                </strong>{" "}
                If there is no immediate danger, report the blackmail to police on{" "}
                <Tel n="101" /> now. You can report the threat even if you have never seen the
                image.
              </p>
              <p>
                <strong>Stop all contact. Don&apos;t pay.</strong> Do not save,
                screenshot, copy, download, forward, or ask a child to resend a
                nude or sexual image of an under-18. Tell a trusted adult and
                use the routes below.
              </p>
              <p>
                For suspected online child sexual abuse or grooming, you can also
                report to{" "}
                <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a>.
                Paying tends to invite more demands. It is not the child&apos;s
                fault.
              </p>
            </article>

            <article id="image-shared" className="emergency-card">
              <h3>A nude or sexual image of an under-18 — shared or threatened</h3>
              <p>Including fake or AI-generated &quot;nudify&quot; images.</p>
              <p>
                <a href="https://www.childline.org.uk/info-advice/bullying-abuse-safety/online-mobile-safety/report-remove/">
                  Report Remove
                </a>{" "}
                (Childline + Internet Watch Foundation) helps under-18s get an
                image removed or pre-emptively blocked. You can also use{" "}
                <a href="https://takeitdown.ncmec.org/">Take It Down</a>.
              </p>
            </article>

            <article id="grooming" className="emergency-card">
              <h3>Suspected grooming</h3>
              <p>
                An adult contacting a child sexually, or pressuring them to move
                to a private or secret app.
              </p>
              <p>
                <strong>If a child is in immediate danger, call <Tel n="999" /> now.</strong>{" "}
                To report suspected abuse to the police when there is no immediate
                danger, call <Tel n="101" />.
              </p>
              <p>
                You can also report to{" "}
                <a href="https://www.ceop.police.uk/ceop-reporting/">CEOP</a>. CEOP
                is for online child sexual abuse and grooming — for bullying, fake
                accounts or hacking, use the platform and Report Harmful Content
                (below).
              </p>
            </article>

            <article id="scam" className="emergency-card">
              <h3>A scam, fraud, or money lost</h3>
              <p>
                <a href="https://www.reportfraud.police.uk/">
                  Report Fraud (formerly Action Fraud)
                </a>{" "}
                · <Tel n="0300 123 2040" /> (England, Wales, NI). In Scotland, report to
                Police Scotland on <Tel n="101" />.
              </p>
              <p>
                If money moved through a bank account, contact the bank
                immediately.
              </p>
              <p>
                <Link href="/first-hour">What to do in the first hour after a scam</Link>
              </p>
            </article>

            <article id="platform" className="emergency-card">
              <h3>Harmful content or abuse on a platform</h3>
              <p>Bullying, fake accounts, hacking, or harmful material.</p>
              <p>
                Report it to the platform first. If that doesn&apos;t resolve it,
                use{" "}
                <a href="https://reportharmfulcontent.com/">
                  Report Harmful Content
                </a>{" "}
                for platform-reporting guidance. It is not the route for sexual images of
                under-18s; use the image route above for that.
              </p>
            </article>

            <article id="distress" className="emergency-card">
              <h3>Your child is distressed, or at risk of self-harm</h3>
              <p>
                <strong>
                  Call <Tel n="999" /> if their life is at risk: a possible overdose, serious
                  self-injury, or you feel unable to keep them from harm.
                </strong>
              </p>
              <p>
                If your child is thinking about hurting themselves or ending their
                life and you can keep them from harm for now, stay with them and
                seek urgent advice today from their GP, out-of-hours service or
                mental health team. If you become unsure you can keep them from
                harm, call <Tel n="999" />.
              </p>
              <p>
                <a href="https://www.childline.org.uk/">Childline</a> (under-19s):{" "}
                <Tel n="0800 1111" />
              </p>
              <p>
                Shout (24/7 text): <strong>text SHOUT to 85258</strong>
              </p>
              <p>Samaritans (anyone, 24/7): <Tel n="116 123" /></p>
            </article>

            <article id="school" className="emergency-card">
              <h3>A concern connected to school</h3>
              <p>Peer-on-peer abuse, image-sharing among classmates, bullying.</p>
              <p>
                If a child is in immediate danger, call <Tel n="999" />. Report blackmail,
                sexual pressure or suspected abuse to the police (<Tel n="101" /> when
                there&apos;s no immediate danger) without waiting for school.
              </p>
              <p>
                If pupils are involved, tell the school&apos;s safeguarding or
                child-protection lead today. If you need to report a
                child-protection concern, contact local children&apos;s social
                services. In Northern Ireland, contact the Gateway team at your
                local Health and Social Care Trust. Use CEOP for online sexual
                abuse or grooming.
              </p>
            </article>

            <article id="worried" className="emergency-card">
              <h3>Worried about a child in general</h3>
              <p>
                <a href="https://www.nspcc.org.uk/">
                  NSPCC Helpline
                </a>
                : <Tel n="0808 800 5000" /> (phone Mon–Fri 10am–4pm).
              </p>
              <p>
                The NSPCC receives email at help@nspcc.org.uk from 11am to 4pm
                every day. Email sent outside those hours will not be received. If
                a child may be at risk and help can&apos;t wait, contact the police
                or local children&apos;s social services (in Northern Ireland, the
                Gateway team at your Health and Social Care Trust).
              </p>
            </article>
          </div>
        </section>

        <section className="section section-soft no-print">
          <div className="container narrow">
            <h2 className="section-title">There&apos;s nothing to sell you here.</h2>
            <p className="page-lede" style={{ fontSize: 19 }}>
              Everything here is free, and always will be. If something urgent is
              happening, the routes above are the right ones — use them first.
            </p>
            <p>
              When you&apos;re ready, you can read about{" "}
              <Link href="/guides/deepfake-of-your-child">fake pictures or videos of your child</Link>,{" "}
              <Link href="/guides/nudify-apps">“nudify” apps</Link> or{" "}
              <Link href="/guides/ai-companions">AI companions</Link>.
            </p>
            <WhatNext page="/emergency" />
          </div>
        </section>
      </main>

      <footer className={`footer ${styles.sources}`}>
        <div className="container footer-grid">
          <p>
            Last checked 3 July 2026 against the National Crime Agency / CEOP,
            Internet Watch Foundation, NSPCC, Childline, Samaritans, Shout,
            Report Fraud, GOV.UK police guidance, and the UK Safer Internet
            Centre. Distress routes (Childline, Shout, Samaritans, NSPCC)
            re-checked 20 November 2026. This is general signposting, not
            professional, legal, clinical, or emergency advice. {brand.name} is
            not an emergency service, safeguarding authority, legal adviser or
            clinical service.
          </p>
          <p className="no-print">
            <Link href="/">Home</Link>
            {" / "}
            <Link href="/privacy">Privacy</Link>
          </p>
        </div>
      </footer>
    </>
  );
}
