import { Numbers } from "../safety/Dial";
import React from "react";
import type { LearningContent } from "../../contracts/learning-content";
import type { Item } from "../../lib/academy/practice-library";
import { SomethingReal } from "./SomethingReal";
import styles from "./academy.module.css";

/** Read before starting: what it is for, and what the adult says if someone gets stuck. */
export function BeforeYouStart({ item }: { item: Item<unknown> }) {
  return <section className={styles.glass} aria-labelledby="adult-title">
    <h2 id="adult-title" className={styles.h2}>{item.adultsOnly ? "Before you start" : "For the adult, before you start"}</h2>
    <ul className={styles.steps}>
      <li><strong>The aim:</strong> {item.aim}</li>
      <li><strong>If someone gets stuck:</strong> {item.ifStuck}</li>
    </ul>
    <p className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>Anyone can skip a question, make up an answer or keep it to themselves.</p>
  </section>;
}

export function TalkAboutIt({ item }: { item: Item<unknown> }) {
  return <section className={styles.glass} aria-labelledby="talk-title">
    <h2 id="talk-title" className={styles.h2}>Talk about it</h2>
    <ul className={styles.steps}>{item.talk.map((question) => <li key={question}><Numbers>{question}</Numbers></li>)}</ul>
    <p className={styles.small} style={{ margin: "var(--kw-space-3) 0 0" }}>Anyone can skip a question. Nobody has to say who they would tell.</p>
    <SomethingReal />
  </section>;
}

/** Official pages the content names for a real problem. Nothing is opened by the practice itself. */
export function OfficialHelp({ routes }: { routes: LearningContent["helpRoutes"] }) {
  if (!routes.length) return null;
  return <section className={styles.glass} aria-labelledby="official-title">
    <h2 id="official-title" className={styles.h2}>Official help and guides</h2>
    <ul className={styles.steps}>{routes.map(({ id, url, conditions, checkedDate }) => <li key={id}>
      <Numbers>{conditions}</Numbers> <a href={url} rel="noreferrer" aria-label={`Open ${new URL(url).hostname.replace(/^www\./, "")}: ${conditions}`}>Open {new URL(url).hostname.replace(/^www\./, "")}</a>{" "}
      <span className={styles.small}>(link checked <time dateTime={checkedDate}>{new Date(`${checkedDate}T00:00:00Z`)
        .toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</time>)</span>
    </li>)}</ul>
  </section>;
}
