import React from "react";
import Link from "next/link";
import styles from "./FreeTools.module.css";

/**
 * Small server components shared by the three free tools (education-rigour F1).
 * Nothing here stores or sends anything: the return hook is words on the page, not a reminder.
 */

/** "Look again in a month": a few if-then checks. Nothing is stored and no reminder is sent. */
export function ReturnHook({ id = "look-again", intro, checks }: { id?: string; intro: string; checks: string[] }) {
  return (
    <section className={`${styles.solidPanel} ${styles.panel} ${styles.screenOnly}`} aria-labelledby={id}>
      <h2 id={id} className={styles.panelTitle}>Look again in a month</h2>
      <div className={styles.panelBody}>
        <p>{intro}</p>
        <ul>
          {checks.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <p className={styles.privacyNote}>We store nothing and send no reminder. If you want one, set it on your own phone or calendar.</p>
      </div>
    </section>
  );
}

/** A recall question to answer out loud before reading on. The answer is optional and opens with the keyboard. */
export function RecallPrompt({ id = "recall", title, question, answer }: { id?: string; title: string; question: string; answer?: string }) {
  return (
    <section className={`${styles.solidPanel} ${styles.panel} ${styles.screenOnly}`} aria-labelledby={id}>
      <h2 id={id} className={styles.panelTitle}>{title}</h2>
      <div className={styles.panelBody}>
        <p>{question}</p>
        {answer && (
          <details className={styles.reveal}>
            <summary>Check your answer</summary>
            <p>{answer}</p>
          </details>
        )}
      </div>
    </section>
  );
}

/** The adult disclosure wording used in the course, repeated word for word. */
export function DisclosureLine() {
  return (
    <p>
      If a child tells you about something real, say: &ldquo;Thank you for telling me. We can stop. Let&apos;s find someone who can help.&rdquo; Children can call Childline free on <span className={styles.number}>0800 1111</span>. If someone is in danger now, <Link href="/emergency">see what to do now</Link>.
    </p>
  );
}

/** What to say if they get it wrong, how to keep it light, when to stop. */
export function FacilitatorNote({ id = "adult-note", ifWrong, light, stop, disclosure = true }: { id?: string; ifWrong: string; light: string; stop: string; disclosure?: boolean }) {
  return (
    <section className={`${styles.solidPanel} ${styles.panel} ${styles.screenOnly}`} aria-labelledby={id}>
      <h2 id={id} className={styles.panelTitle}>A note for the adult helping</h2>
      <div className={styles.panelBody}>
        <ul>
          <li><strong>If they get it wrong:</strong> {ifWrong}</li>
          <li><strong>Keep it light:</strong> {light}</li>
          <li><strong>When to stop:</strong> {stop}</li>
        </ul>
        {disclosure && <DisclosureLine />}
      </div>
    </section>
  );
}

/** Wraps an easy-read version: short sentences, one idea a line, large type. Links back to the full version. */
export function EasyRead({ children, intro, printable = false }: { children: React.ReactNode; intro: string; printable?: boolean }) {
  return (
    <section id="easy-read" className={`${styles.solidPanel} ${styles.panel} ${styles.easyRead} ${printable ? styles.easyReadPrint : styles.screenOnly}`} aria-labelledby="easy-read-title" lang="en-GB">
      <h2 id="easy-read-title" className={styles.panelTitle}>Easy-read version</h2>
      <div className={styles.panelBody}>
        <p>{intro}</p>
        {children}
      </div>
    </section>
  );
}

export function EasyReadLink() {
  return <a href="#easy-read">Easy-read version</a>;
}
