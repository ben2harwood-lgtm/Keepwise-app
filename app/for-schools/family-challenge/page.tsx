import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { brand } from "../../../lib/brand";
import { PrintButton } from "../../../components/free-tools/PrintButton";
import { Dial } from "../../../components/safety/Dial";
import styles from "../../../components/free-tools/FreeTools.module.css";

export const metadata: Metadata = {
  title: "The family week: a free challenge for schools",
  description:
    "Five short evenings for families: a code word, one app set up together, a talk about AI, a family agreement and who to tell. Free for any school to send home. No sign-up and no child data.",
};

/**
 * /for-schools/family-challenge: the free schools family challenge (10/10 plan, Organisations).
 * GUARDRAILS:
 *  - Free, no account, nothing collected: no sign-up, no form, no results go back to the school or to us.
 *  - Parent-led; children take part with an adult. Never asks a child to type or sign anything online.
 *  - Never replaces the school's designated safeguarding lead (DSL); concerns go to the DSL or /emergency.
 *  - Links only to free public pages (guides, code word, family pact, emergency). No held (G2) topics.
 *  - Calm copy: no statistics, no fear, no promises about outcomes.
 */

const DAYS = [
  { id: "code-word", title: "Make a family code word" },
  { id: "one-app", title: "Set up one app together" },
  { id: "ai-talk", title: "Talk about what AI makes" },
  { id: "pact", title: "Write your family agreement" },
  { id: "who-to-tell", title: "Agree who to tell" },
] as const;

function Day({ n, id, title, minutes, children }: { n: number; id: string; title: string; minutes: number; children: React.ReactNode }) {
  return (
    <section id={id} className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby={`${id}-title`}>
      <div className={styles.panelHead}>
        <span className={styles.stepNumber} aria-hidden="true">{n}</span>
        <h2 id={`${id}-title`} className={styles.panelTitle}>
          <span className={styles.srOnly}>Day {n}: </span>
          {title}
        </h2>
      </div>
      <div className={styles.panelBody}>
        <p className={styles.hint}>About {minutes} minutes, together.</p>
        {children}
      </div>
    </section>
  );
}

export default function FamilyChallengePage() {
  return (
    <>
      <header className="site-header">
        <div className="container site-header__inner">
          <Link className="brand-mark" href="/">
            <strong>{brand.name}</strong>
            <span>The family week</span>
          </Link>
          <nav className="nav" aria-label="Site">
            <Link href="/for-schools">For schools</Link>
            <Link href="/emergency">Emergency signpost</Link>
          </nav>
        </div>
      </header>

      <main className={styles.page}>
        <section className={styles.hero}>
          <div className="narrow">
            <p className={styles.kicker}>Free for any school · no sign-up · nothing collected</p>
            <h1 className={styles.title}>The family week</h1>
            <p className={styles.lede}>
              Five short evenings for parents, carers and children to do together. Each one ends with something real: a code word, an app set up, a family agreement. Schools send this page home. Families do it in their own time, and nothing comes back to us or to the school.
            </p>
            <nav aria-label="The five days" className={styles.screenOnly}>
              <ol className={styles.meta}>
                {DAYS.map((d, i) => (
                  <li key={d.id}>
                    <a href={`#${d.id}`}>Day {i + 1}. {d.title}</a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </section>

        <div className={`narrow ${styles.stack}`}>
          <Day n={1} id="code-word" title="Make a family code word" minutes={10}>
            <p className={styles.doFirst}>Pick a word only your family knows, and agree to call back on a number you already have.</p>
            <p>
              AI can copy a voice from a short clip. A code word is a quick check when a call or message says it&apos;s family and asks for something urgent. The callback matters most: hang up and ring the person on the number you already have.
            </p>
            <p>
              <Link href="/code-word">Make your code word card</Link>
            </p>
          </Day>

          <Day n={2} id="one-app" title="Set up one app together" minutes={15}>
            <p className={styles.doFirst}>Choose the app your child uses most, and go through its settings side by side.</p>
            <ul>
              <li>Who can message them, and who can see what they post?</li>
              <li>Is location sharing on, and who can see it?</li>
              <li>Can they buy things, and does that need you?</li>
            </ul>
            <p>
              Each app has a free step-by-step guide. <Link href="/guides">Find your child&apos;s app</Link>
            </p>
          </Day>

          <Day n={3} id="ai-talk" title="Talk about what AI makes" minutes={10}>
            <p className={styles.doFirst}>Ask: &ldquo;How would we know if a picture, a voice or a message was made by AI?&rdquo;</p>
            <p>
              Often you can&apos;t tell by looking or listening. So talk about what to do instead: check who sent it, look for the same story from a source you trust, and ask a grown-up before acting on anything urgent.
            </p>
            <p>Agree one rule for chatbots: no full names, addresses, school, passwords or photos of anyone go in.</p>
            <p>
              <Link href="/guides/ai-chatbots">AI chatbots: a guide for families</Link>
            </p>
          </Day>

          <Day n={4} id="pact" title="Write your family agreement" minutes={15}>
            <p className={styles.doFirst}>Agree a few rules together, including the grown-ups&apos; own.</p>
            <p>
              Where phones sleep at night, when screens go away, and what happens if something goes wrong. Rules you agree together are easier to keep than rules handed down.
            </p>
            <p>
              <Link href="/family-pact">Make your family agreement</Link>
            </p>
          </Day>

          <Day n={5} id="who-to-tell" title="Agree who to tell" minutes={5}>
            <p className={styles.doFirst}>Say it out loud: &ldquo;If anything online worries you, you can tell me, and you won&apos;t be in trouble.&rdquo;</p>
            <ul>
              <li>Name two grown-ups your child could tell, at home and at school.</li>
              <li>Childline is there for children any time, on <span className={styles.number}><Dial n="0800 1111" /></span>.</li>
              <li>
                Grown-ups: know where to start if something happens. <Link href="/emergency">The emergency signpost</Link>
              </li>
            </ul>
          </Day>

          <section className={`${styles.solidPanel} ${styles.panel}`} aria-labelledby="done-title">
            <h2 id="done-title" className={styles.panelTitle}>We did the family week</h2>
            <div className={styles.panelBody}>
              <p>Print this and tick each day as you go. Write your names on paper if you like: nothing here is saved or sent.</p>
              <div className={styles.printCard}>
                <ul>
                  {DAYS.map((d, i) => (
                    <li key={d.id}>☐ Day {i + 1}: {d.title}</li>
                  ))}
                </ul>
                <div className={styles.signatures}>
                  <span>Our family</span>
                  <span>Date</span>
                </div>
              </div>
              <div className={`${styles.actions} ${styles.screenOnly}`}>
                <PrintButton label="Print the family week" />
              </div>
            </div>
          </section>

          <section className={`${styles.solidPanel} ${styles.panel} ${styles.screenOnly}`} aria-labelledby="schools-title">
            <h2 id="schools-title" className={styles.panelTitle}>For schools: how to send it home</h2>
            <div className={styles.panelBody}>
              <p>Copy this into your newsletter, app or email to parents:</p>
              <div className={styles.callout}>
                <p>
                  <strong>The family week.</strong> This term we&apos;re inviting every family to try five short evenings on staying sensible online: a family code word, setting up one app together, a talk about AI, a family agreement and who to tell. It&apos;s free, there&apos;s nothing to sign up for, and nothing is shared with school. Find it at {brand.url.replace(/^https?:\/\//, "")}/for-schools/family-challenge.
                </p>
              </div>
              <h3 className={styles.legend}>What we don&apos;t do</h3>
              <ul>
                <li>We don&apos;t collect names, results or any data about children, and we send nothing back to the school.</li>
                <li>We don&apos;t replace your designated safeguarding lead. Concerns about a child still go to your DSL.</li>
                <li>Nothing on this page asks families to buy anything.</li>
              </ul>
              <p>
                Want a parent talk or a pack for your community? <Link href="/for-schools">See what we offer schools</Link>
              </p>
            </div>
          </section>

          <p className={styles.source}>
            This is general guidance for families, not legal or safeguarding advice. {brand.name} is not an emergency service. If a child is in danger, call <span className={styles.number}>999</span>.
          </p>
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-grid">
          <p>The family week is free for every school and family.</p>
          <p>
            <Link href="/">Home</Link>
            {" / "}
            <Link href="/for-schools">For schools</Link>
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
