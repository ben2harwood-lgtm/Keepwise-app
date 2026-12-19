"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Option } from "../../components/course/types";
import tools from "../../components/free-tools/FreeTools.module.css";
import { rounds } from "./rounds";
import styles from "./practice.module.css";

export type Turn =
  | { index: number; phrase?: never; action?: never }
  | { index: number; phrase: string; action?: Option };

const start: Turn = { index: 0 };

function WhatNext() {
  return <p>Take turns finishing this sentence out loud. “If a message makes me feel rushed, I can…”</p>;
}

function suggestion(choice: typeof rounds[number]["choice"]) {
  return choice.options.find(option => option.outcome === "next")!;
}

type Button = { label: string; next: Turn };

export function playTurn({ index, phrase, action }: Turn): {
  title: string;
  body: React.ReactNode;
  buttons: Button[];
} {
  const round = rounds[index];
  if (!round) return {
    title: "What next?",
    body: <WhatNext />,
    buttons: [{ label: "Play again", next: { index: 0 } }],
  };

  const { mark, choice } = round;
  if (!phrase) return {
    title: "Which words made you feel rushed?",
    body: <p>Tap a phrase or use Tab and Enter to choose one.</p>,
    buttons: mark.phrases.map(words => ({ label: words, next: { index, phrase: words } })),
  };
  if (!action) return {
    title: choice.title,
    body: (
      <p className={tools.callout}>{mark.phrases.map(words =>
        <React.Fragment key={words}>{words === phrase ? <strong>{words}</strong> : words}{" "}</React.Fragment>)}</p>
    ),
    buttons: choice.options.map(option => ({ label: option.label, next: { index, phrase, action: option } })),
  };

  const suggested = suggestion(choice);
  return {
    title: "What put the pressure on?",
    body: (
      <>
        {phrase !== mark.phrases[mark.clue] && <p>You marked “{phrase}”</p>}
        <p className={tools.callout}><strong>“{mark.phrases[mark.clue]}”</strong> {mark.why}</p>
        <p>You chose “{action.label}” {action.feedback}</p>
        {action.outcome !== "next" && <p><strong>{suggested.label}</strong> {suggested.feedback}</p>}
      </>
    ),
    buttons: [{ label: index === rounds.length - 1 ? "Finish together" : "Next message", next: { index: index + 1 } }],
  };
}

export function SpotIt() {
  const [turn, setTurn] = useState<Turn>(start);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (turn !== start) heading.current?.focus();
  }, [turn]);

  const round = rounds[turn.index];
  const { title, body, buttons } = playTurn(turn);
  return (
    <main className={`${tools.page} kw-backdrop`}>
      <div className={`narrow ${tools.stack} ${tools.screenOnly}`}>
        <header className={tools.hero}>
          <p className={tools.kicker}>Free practice · No account needed</p>
          <h1 className={tools.title}>Spot it</h1>
          <p className={tools.lede}>Read five made-up messages together. Teen, choose first. Adult, listen and then share what you noticed.</p>
          <p className={tools.privacyNote}>We don’t save or send your choices.</p>
        </header>
        <section id="play" tabIndex={-1} className={`${tools.panel} ${styles.play}`}>
          <h2 className={tools.panelTitle} tabIndex={-1} ref={heading} aria-describedby="turn-details">{title}</h2>
          <div id="turn-details" className={styles.details}>
            {round && <p className={tools.kicker}>Message {turn.index + 1} of {rounds.length} · {round.mark.title}</p>}
            {body}
          </div>
          {buttons.map(({ label, next }) => (
            <button type="button" key={label} onClick={() => setTurn(next)}>{label}</button>
          ))}
        </section>
        <a className={styles.link} href="#paper">Play on paper</a>
      </div>
      <Paper />
    </main>
  );
}

function Paper() {
  return (
    <section id="paper" tabIndex={-1} className={`narrow ${styles.paper}`}>
      <h2>Spot it on paper</h2>
      <p>Print this page or copy the messages. Teen, underline the words that make you feel rushed and circle an action. Adult, keep the reveals separate until you’ve both had a turn.</p>
      {rounds.map(({ mark, choice }, i) => (
        <article key={mark.title}>
          <h3>{i + 1}. {mark.title}</h3>
          <p>{mark.phrases.join(" ")}</p>
          <ol type="A">{choice.options.map(option => <li key={option.label}>{option.label}</li>)}</ol>
        </article>
      ))}
      <div className={styles.answers}>
        <h2>Reveals for the adult</h2>
        {rounds.map(({ mark, choice }, i) => {
          const suggested = suggestion(choice);
          return (
            <div key={mark.title}>
              <h3>{i + 1}. {mark.title}</h3>
              <p>“{mark.phrases[mark.clue]}” {mark.why}</p>
              <p><strong>{suggested.label}</strong> {suggested.feedback}</p>
            </div>
          );
        })}
        <h2>What next?</h2>
        <WhatNext />
      </div>
      <a className={`${styles.link} no-print`} href="#play">Back to play</a>
    </section>
  );
}
