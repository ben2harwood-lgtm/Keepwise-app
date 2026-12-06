"use client";
import React, { useState } from "react";
import styles from "./FreeTools.module.css";
import { PrintButton } from "./PrintButton";
import { AGE_BANDS, PACT_OPENING, PACT_OPENING_DETAIL, PACT_SECTIONS, defaultsFor, type AgeBand } from "./pact-content";

/**
 * Family AI & Trust Pact builder (signature moment 2, free, no account).
 * PRIVACY: everything lives in this component's memory only. Nothing is saved to the browser,
 * sent to a server, or logged. Closing the tab clears it, so the page asks people to print.
 */
export function FamilyPact() {
  const [band, setBand] = useState<AgeBand>("8-12");
  const [chosen, setChosen] = useState<Set<string>>(() => defaultsFor("8-12"));
  const [own, setOwn] = useState<Record<string, string>>({});
  const [people, setPeople] = useState("");
  const [helpers, setHelpers] = useState("");
  const [childWords, setChildWords] = useState("");
  const [announce, setAnnounce] = useState("");

  function chooseBand(next: AgeBand) {
    setBand(next);
    setChosen(defaultsFor(next));
    const label = AGE_BANDS.find((b) => b.id === next)?.label ?? next;
    setAnnounce(`Suggestions updated for ages ${label}. Change any of them.`);
  }

  function toggle(id: string) {
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <>
      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="pact-start">
        <h2 id="pact-start" className={styles.panelTitle}>Start here</h2>
        <div className={styles.panelBody}>
          <div className={styles.callout}>
            <p><strong>{PACT_OPENING}</strong></p>
            <p>{PACT_OPENING_DETAIL} This line is at the top of every pact.</p>
          </div>
          <fieldset className={styles.fieldset} style={{ marginTop: "var(--kw-space-5)" }}>
            <legend className={styles.legend}>How old is the youngest person signing?</legend>
            <p className={styles.hint}>We&apos;ll suggest lines that fit. You can change every one.</p>
            <div className={styles.row}>
              {AGE_BANDS.map((b) => (
                <label key={b.id} className={styles.choice}>
                  <input type="radio" name="pact-band" checked={band === b.id} onChange={() => chooseBand(b.id)} />
                  <span>{b.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p role="status" className={styles.privacyNote}>{announce}</p>
          <label className={styles.field}>
            <span>Who is making this pact? (optional)</span>
            <input className={styles.input} value={people} onChange={(e) => setPeople(e.target.value)} placeholder="For example: Priya, Dev, Mum and Dad" autoComplete="off" maxLength={80} />
          </label>
        </div>
      </section>

      {PACT_SECTIONS.map((section, index) => (
        <section key={section.id} className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby={`q-${section.id}`}>
          <div className={styles.panelHead}>
            <span className={styles.stepNumber} aria-hidden="true">{index + 1}</span>
            <h2 id={`q-${section.id}`} className={styles.panelTitle}>{section.question}</h2>
          </div>
          <div className={styles.panelBody}>
            <fieldset className={styles.fieldset}>
              <legend className={styles.legend}>Tick the lines you all agree with</legend>
              <p className={styles.hint}>{section.hint}</p>
              <div className={styles.choices}>
                {section.lines.map((line) => (
                  <label key={line.id} className={styles.choice}>
                    <input type="checkbox" checked={chosen.has(line.id)} onChange={() => toggle(line.id)} />
                    <span>{line.text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {section.id === "who" && (
              <label className={styles.field} style={{ marginBottom: "var(--kw-space-4)" }}>
                <span>If something worries us, we can go to</span>
                <input className={styles.input} value={helpers} onChange={(e) => setHelpers(e.target.value)} placeholder="For example: Mum, Uncle Ray, Mrs Ellis at school" autoComplete="off" maxLength={100} />
              </label>
            )}
            <label className={styles.field}>
              <span>Add your own line (optional)</span>
              <input className={styles.input} value={own[section.id] ?? ""} onChange={(e) => setOwn((o) => ({ ...o, [section.id]: e.target.value }))} autoComplete="off" maxLength={140} />
            </label>
          </div>
        </section>
      ))}

      <section className={`kw-glass ${styles.panel} ${styles.screenOnly}`} aria-labelledby="child-voice">
        <h2 id="child-voice" className={styles.panelTitle}>In your own words</h2>
        <div className={styles.panelBody}>
          <p>Ask the youngest person to say one thing they want the grown-ups to promise. Write it exactly as they say it.</p>
          <label className={styles.field}>
            <span>Their words</span>
            <textarea className={styles.input} value={childWords} onChange={(e) => setChildWords(e.target.value)} placeholder="For example: Don't panic if I tell you something" maxLength={200} />
          </label>
          <p className={styles.privacyNote}>Nothing you type here is saved or sent. Close the page and it&apos;s gone, so print before you leave.</p>
        </div>
      </section>

      <section className={`kw-glass ${styles.panel}`} aria-labelledby="pact-print">
        <div className={`${styles.panelHead} ${styles.screenOnly}`}>
          <h2 id="pact-print" className={styles.panelTitle}>Your pact, ready to print</h2>
        </div>
        <div className={styles.panelBody}>
          <article className={`${styles.printCard} ${styles.pactSheet}`} aria-label="Pact preview">
            <h3>Our Family AI &amp; Trust Pact</h3>
            {people.trim() && <p>Made by {people.trim()}</p>}
            <p><strong>{PACT_OPENING}</strong> {PACT_OPENING_DETAIL}</p>
            {PACT_SECTIONS.map((section) => {
              const lines = section.lines.filter((l) => chosen.has(l.id)).map((l) => l.text);
              const extra = own[section.id]?.trim();
              if (extra) lines.push(extra);
              if (section.id === "who" && helpers.trim()) lines.unshift(`If something worries us, we can go to ${helpers.trim()}.`);
              if (lines.length === 0) return null;
              return (
                <section key={section.id}>
                  <h4>{section.heading}</h4>
                  <ul>
                    {lines.map((line) => <li key={line}>{line}</li>)}
                  </ul>
                </section>
              );
            })}
            {childWords.trim() && (
              <>
                <h4>In our own words</h4>
                <p>&ldquo;{childWords.trim()}&rdquo;</p>
              </>
            )}
            <div className={styles.signatures} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <p className={styles.cardCaption}>Signed by everyone. We&apos;ll look at this again on ____________</p>
          </article>
          <div className={`${styles.actions} ${styles.screenOnly}`}>
            <PrintButton label="Print the pact" />
          </div>
        </div>
      </section>
    </>
  );
}
