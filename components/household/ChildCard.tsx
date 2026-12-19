"use client";
/**
 * The child's card: opened by a parent on the household page and shown to the child on a family device, or printed.
 * Like the large-type view for an older relative, it is not a route or an account (spec §2). It stores and sends
 * nothing: an ask is a card to show a grown-up. Held from launch (lib/household/kids.ts).
 */
import React, { useState } from "react";
import { FREE_PLACES } from "../../lib/household/catalogue";
import { ASKS, WORRIES, trustedFor, type Ask, type Worry } from "../../lib/household/kids";
import { NIGHTS, awayOn, modeOf, nightOf, type Night } from "../../lib/household/routine";
import type { HouseholdMap, Person } from "../../lib/household/state";
import styles from "./kids.module.css";

export function ChildCard({ map, child, today, onClose }: { map: HouseholdMap; child: Person; today: string; onClose: () => void }) {
  return <div className={styles.page}>
    <div className={`${styles.bar} no-print`}>
      <button type="button" className="button button-secondary" onClick={onClose}>Back to the household</button>
      <button type="button" className="button button-secondary" onClick={() => window.print()}>Print this card</button>
    </div>
    <h2 className={styles.title}>Your page</h2>
    <p>This is for you. Nothing you tap here is saved or sent anywhere.</p>
    <ChildHome map={map} child={child} today={today} />
  </div>;
}

export function ChildHome({ map, child, today }: { map: HouseholdMap; child: Person; today: string }) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [worry, setWorry] = useState<Worry | null>(null);
  const trusted = trustedFor(map, child);
  const night = nightOf(today, modeOf(map));
  const tonight = awayOn(child, night);
  const time = (t: string | undefined) => t === undefined || t === "not-decided" ? "not agreed yet" : t;

  return <div className={styles.stack}>
    <section className={`${styles.card} ${styles.help}`} aria-labelledby="wrong-heading">
      <h2 id="wrong-heading">Something wrong?</h2>
      <p>You won’t be in trouble for telling. Choose what’s happening.</p>
      <div className={styles.choices}>{(Object.keys(WORRIES) as Worry[]).map((w) => <button key={w} type="button" className={styles.big}
        aria-pressed={worry === w} aria-controls="worry-steps" onClick={() => setWorry(worry === w ? null : w)}>{WORRIES[w].button}</button>)}</div>
      <div id="worry-steps" aria-live="polite">{worry && <div className={styles.steps}>
        <ol>{WORRIES[worry].steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p><strong>Go to: {trusted[0]}</strong>{trusted.length > 1 ? `, or ${trusted.slice(1).join(", or ").toLowerCase()}` : ""}. Take the phone or tablet with you.</p>
      </div>}</div>
    </section>

    <section className={styles.card} aria-labelledby="times-heading">
      <h2 id="times-heading">My phone times</h2>
      <p className={styles.tonight}>Tonight: {tonight && tonight !== "not-decided" ? `phone away at ${tonight}` : "not agreed yet"}</p>
      <ul className={styles.list}>
        {(Object.keys(NIGHTS) as Night[]).map((n) => <li key={n}>{NIGHTS[n]}: {time(awayOn(child, n))}</li>)}
        <li>School mornings, not before: {time(child.routine?.morning)}</li>
      </ul>
      {map.free?.length ? <p>Phone-free for everyone: {map.free.map((f) => FREE_PLACES[f].toLowerCase()).join(", ")}.</p> : null}
    </section>

    <section className={styles.card} aria-labelledby="ask-heading">
      <h2 id="ask-heading">Ask for something</h2>
      <p>Pick one, then show the card to a grown-up.</p>
      <div className={styles.choices}>{(Object.keys(ASKS) as Ask[]).map((a) => <button key={a} type="button" className={styles.big}
        aria-pressed={ask === a} aria-controls="ask-card" onClick={() => setAsk(ask === a ? null : a)}>{ASKS[a].button}</button>)}</div>
      <div id="ask-card" aria-live="polite">{ask && <blockquote className={styles.ask}>{ASKS[ask].card}</blockquote>}</div>
    </section>

    <section className={styles.card} aria-labelledby="trusted-heading">
      <h2 id="trusted-heading">My trusted grown-ups</h2>
      <ul className={styles.list}>{trusted.map((t, i) => <li key={i}>{t}</li>)}</ul>
    </section>

  </div>;
}
