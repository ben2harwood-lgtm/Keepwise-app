"use client";
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ASKS, WORRIES, standingHelp, type Ask, type Worry } from "../../lib/household/kids";
import { approved } from "../../lib/household/copy";
import { FREE_PLACES, keys } from "../../lib/household/catalogue";
import { NIGHTS } from "../../lib/household/routine";
import type { HouseholdMap } from "../../lib/household/state";
import styles from "./kids.module.css";
import { printPage } from "../../lib/files/output";
import { PrintLabel } from "@/components/files/PrintLabel";
import { usePageCovered } from "./covered";

type Schedule = Pick<HouseholdMap, "times" | "free">;

function PhoneTimes({ times, free }: Schedule) {
  if (!approved("times")) return null;
  return <>
    {times && <>
      <h2>My phone times</h2>
      {keys(NIGHTS).map(n => times[n] && times[n] !== "not-decided" && <p key={n}>{NIGHTS[n]} · {times[n]}</p>)}
      {times.morning && times.morning !== "not-decided" && <p>School mornings · {times.morning}</p>}
    </>}
    {free && <p>Phone-free for everyone · {free.map(f => FREE_PLACES[f]).join(", ")}</p>}
  </>;
}

/** No identity, adult records or transient choices go into this sheet. */
export function ChildSheet({ times, free }: Schedule) {
  if (!approved("child")) return null;
  return <article className={styles.sheet}>
    <h2>Something wrong?</h2>
    {standingHelp.map(step => <p key={step}>{step}</p>)}
    <PhoneTimes times={times} free={free} />
    <h2>My trusted grown-ups</h2>
    <p>____________________</p><p>____________________</p>
  </article>;
}

type CardProps = { map: Schedule | null; onClose: () => void };
/**
 * Drawn into document.body, outside the page the account check hides, so it closes while the page is covered and opens
 * afresh once the same adult is confirmed (Astra roll-96 Q06 J01-1).
 */
export function ChildCard(props: CardProps) {
  return usePageCovered() ? null : <OpenChildCard {...props} />;
}

function OpenChildCard({ map, onClose }: CardProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [worry, setWorry] = useState<Worry | null>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    document.body.classList.add(styles.printing);
    node.showModal();
    heading.current?.focus();
    return () => {
      document.body.classList.remove(styles.printing);
      node.close();
    };
  }, []);
  if (!approved("child")) return null;
  // Body siblings are inert behind the modal. Only the separate static sheet survives print.
  return createPortal(<>
    <dialog className={styles.page} ref={dialog} aria-labelledby="child-title" onCancel={onClose}>
      <h2 className={styles.title} id="child-title" tabIndex={-1} ref={heading}>Your page</h2>
      {!map ? <button type="button" onClick={onClose}>Open your household</button> : <>
      <p>Look at this together. Keep the device with you.</p>
      <div className={styles.bar}>
        <button type="button" className="button button-secondary" onClick={onClose}>Back to the household</button>
        <button type="button" className="button button-secondary" data-kw-print onClick={() => void printPage()}><PrintLabel>Print this card</PrintLabel></button>
      </div>
      <section className={styles.card}>
        <h2>Something wrong?</h2>
        {standingHelp.slice(0, 3).map(step => <p key={step}>{step}</p>)}
        <div className={styles.choices}>{keys(WORRIES).map(w => <button key={w} type="button" className={styles.big}
          aria-pressed={worry === w} onClick={() => setWorry(worry === w ? null : w)}>{WORRIES[w].button}</button>)}</div>
        <div aria-live="polite">{worry && WORRIES[worry].steps.filter(step => !standingHelp.slice(0, 3).includes(step))
          .map(step => <p key={step}>{step}</p>)}</div>
      </section>
      <section className={styles.card}>
        <h2>Ask for something</h2>
        <div className={styles.choices}>{keys(ASKS).map(a => <button key={a} type="button" className={styles.big}
          aria-pressed={ask === a} onClick={() => setAsk(ask === a ? null : a)}>{ASKS[a].button}</button>)}</div>
        <div aria-live="polite">{ask && <blockquote className={styles.ask}>{ASKS[ask].card}</blockquote>}</div>
      </section>
      <PhoneTimes times={map.times} free={map.free} />
      </>}
    </dialog>
    {map ? <ChildSheet times={map.times} free={map.free} /> : <div className={styles.sheet} />}
  </>, document.body);
}
