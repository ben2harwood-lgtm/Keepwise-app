"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { keptProblems } from "../browser";
import { PROBLEMS, type Problem } from "../key";
import { APPROVED, START } from "../words";
import { account } from "./account";
import { bullying } from "./bullying";
import { Path } from "./frame";
import { money } from "./money";
import { picture } from "./picture";
import styles from "./path.module.css";

export function SomethingHappened({ start = null, day }: { start?: Problem | null; day?: string }) {
  const [problem, setProblem] = useState<Problem | null>(start);
  const [visited, setVisited] = useState<readonly Problem[]>(start ? [start] : []);
  const [kept, setKept] = useState<readonly Problem[]>([]);
  const question = useRef<HTMLHeadingElement>(null);
  const headings = { money: useRef<HTMLHeadingElement>(null), account: useRef<HTMLHeadingElement>(null), bullying: useRef<HTMLHeadingElement>(null),
    picture: useRef<HTMLHeadingElement>(null) };
  const moved = useRef(false);
  const marks = useRef(new Map<string, Problem | null>());

  function show(chosen: Problem | null) {
    moved.current = true;
    setProblem(chosen);
    if (chosen) setVisited((list) => list.includes(chosen) ? list : [...list, chosen]);
  }

  // The browser's own back button returns to the question instead of leaving the page and losing what was typed. Its
  // history holds only a random mark. What the mark means stays in this open page, so nobody else can read it there.
  function choose(chosen: Problem | null) {
    try {
      const mark = String(Math.random());
      window.history.pushState({ ...window.history.state, mark }, "");
      marks.current.set(mark, chosen);
    } catch { /* the buttons still work */ }
    show(chosen);
  }
  useEffect(() => {
    // A link within the page also lands here, with no state at all. That isn't a move back.
    const back = (event: PopStateEvent) => { if (event.state) show(marks.current.get(event.state.mark) ?? null); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  useEffect(() => {
    if (problem === null) setKept(keptProblems());
    if (!moved.current) return;
    const heading = problem ? headings[problem].current : question.current;
    heading?.focus({ preventScroll: true });
    heading?.closest("section, div")?.scrollIntoView?.({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new choice moves the reader
  }, [problem]);

  const paths = {
    money: <Path plan={money} day={day} headingRef={headings.money} />,
    account: <Path plan={account} day={day} headingRef={headings.account} />,
    bullying: <Path plan={bullying} day={day} headingRef={headings.bullying} />,
    picture: <Path plan={picture} day={day} headingRef={headings.picture} />,
  };

  return <>
    {problem === null && <div className={styles.path}>
      <p className={styles.urgent}>{APPROVED.danger}</p>
      <section className={styles.start}>
        <h2 ref={question} tabIndex={-1}>{START.question}</h2>
        {PROBLEMS.map((id) => <button key={id} type="button" className={styles.problem} onClick={() => choose(id)}>
          <strong>{START[id].title}</strong>
          <span>{START[id].text}</span>
          {kept.includes(id) && <small>{START.kept}</small>}
        </button>)}
      </section>
      <p>{START.intimate} {START.worried} <a href="/emergency">Emergency signpost</a></p>
      <p>{START.lost} <Link href="/guides/hacked-account-or-lost-phone">Lost phone guide</Link></p>
    </div>}
    {/* A path stays mounted once opened, so nothing typed is lost by looking at another. */}
    {visited.map((id) => <div key={id} hidden={problem !== id}>
      <button type="button" className={`button button-secondary ${styles.back}`} onClick={() => choose(null)}>{START.other}</button>
      {paths[id]}
    </div>)}
  </>;
}
