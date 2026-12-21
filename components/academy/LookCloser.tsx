"use client";
/* eslint-disable @next/next/no-html-link-for-pages -- plain links keep router code out of this client bundle (as AcademyProgress). */
/**
 * "Look closer" rounds (wave 3, item 10): three of the academy's Spot the fakes cards at a time, played together.
 * Answers live in this component's memory only: nothing is saved or sent. The rounds practise slowing down and
 * checking the source; they never say whether a real message is fake.
 */
import React, { useEffect, useRef, useState } from "react";
import { CARD_TRACKS, cardsFor, roundFrom, shuffle, type Card } from "../../lib/academy/look-closer";
import type { TrackId } from "../../lib/academy/tracks";
import styles from "./look-closer.module.css";

type Choice = TrackId | "all";

export function LookCloser() {
  const [track, setTrack] = useState<Choice>("all");
  const [deck, setDeck] = useState<Card[]>(() => cardsFor("all"));
  const [offset, setOffset] = useState(0);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // The first render matches the server; the shuffle happens in the browser.
  useEffect(() => { setDeck(shuffle(cardsFor("all"), Math.random)); }, []);
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [index, offset, track]);

  const round = roundFrom(deck, offset);
  const finished = index >= round.length;
  const card = round[index];
  const option = card && picked !== null ? card.step.options[picked] : undefined;

  function choose(next: Choice) {
    moved.current = true;
    setTrack(next);
    setDeck(shuffle(cardsFor(next), Math.random));
    setOffset(0); setIndex(0); setPicked(null);
  }
  function again() {
    moved.current = true;
    setOffset((o) => o + round.length);
    setIndex(0); setPicked(null);
  }

  return <div className={styles.card}>
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Cards for</legend>
      <ul className={styles.chips}>
        {[{ id: "all" as const, name: "All ages" }, ...CARD_TRACKS].map((t) => <li key={t.id}>
          <button type="button" className={styles.chip} aria-pressed={track === t.id} onClick={() => choose(t.id)}>{t.name}</button>
        </li>)}
      </ul>
    </fieldset>

    <section className="kw-glass" aria-labelledby="look-closer-card" style={{ padding: "var(--kw-space-6)" }}>
      {finished ? <div className={styles.card}>
        <h2 id="look-closer-card" tabIndex={-1} ref={heading} className={styles.title}>Round finished</h2>
        <p className={styles.lead}>Talk about it: what made each one worth a closer look?</p>
        <div className={styles.row}>
          <button type="button" className="button button-primary" onClick={again}>Play another round</button>
          <a href="/library">Back to Today</a>
        </div>
      </div> : card && <div className={styles.card}>
        <p className={styles.count}>Card {index + 1} of {round.length}</p>
        <h2 id="look-closer-card" tabIndex={-1} ref={heading} className={styles.title}>{card.step.title}</h2>
        {card.step.lead && <p className={styles.lead}>{card.step.lead}</p>}
        {[...(card.step.message ? [card.step.message] : []), ...(card.step.cards ?? [])].map((m, i) =>
          <blockquote key={i} className={styles.message}><p className={styles.from}>{m.from}</p><p>{m.text}</p></blockquote>)}
        <ul className={styles.options}>
          {card.step.options.map((o, i) => <li key={i}>
            <button type="button" className={styles.option} aria-pressed={picked === i} onClick={() => setPicked(i)}>{o.label}</button>
          </li>)}
        </ul>
        <p role="status" aria-live="polite" className={option ? styles.feedback : undefined}>{option?.feedback}</p>
        {option?.outcome === "next" && <div className={styles.row}>
          <button type="button" className="button button-primary" onClick={() => { moved.current = true; setIndex(index + 1); setPicked(null); }}>
            {index + 1 < round.length ? "Next card" : "Finish the round"}
          </button>
        </div>}
      </div>}
    </section>
  </div>;
}
