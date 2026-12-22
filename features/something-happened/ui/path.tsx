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
import styles from "./path.module.css";

const chosenIn = (state: unknown): Problem | null => {
  const chosen = (state as { problem?: unknown } | null)?.problem;
  return PROBLEMS.find((problem) => problem === chosen) ?? null;
};

export function SomethingHappened({ start = null, day }: { start?: Problem | null; day?: string }) {
  const [problem, setProblem] = useState<Problem | null>(start);
  const [visited, setVisited] = useState<readonly Problem[]>(start ? [start] : []);
  const [kept, setKept] = useState<readonly Problem[]>([]);
  const question = useRef<HTMLHeadingElement>(null);
  const headings = { money: useRef<HTMLHeadingElement>(null), account: useRef<HTMLHeadingElement>(null), bullying: useRef<HTMLHeadingElement>(null) };
  const moved = useRef(false);

  function show(chosen: Problem | null) {
    moved.current = true;
    setProblem(chosen);
    if (chosen) setVisited((list) => list.includes(chosen) ? list : [...list, chosen]);
  }

  // The browser's own back button returns to the question instead of leaving the page and losing what was typed. The
  // address never changes, so the kind of problem isn't left in the browser's history for someone else to read.
  function choose(chosen: Problem | null) {
    try { window.history.pushState({ ...window.history.state, problem: chosen }, ""); } catch { /* the buttons still work */ }
    show(chosen);
  }
  useEffect(() => {
    // A reload stays on the same problem.
    const last = chosenIn(window.history.state);
    if (last) show(last);
    const back = (event: PopStateEvent) => show(chosenIn(event.state));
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
