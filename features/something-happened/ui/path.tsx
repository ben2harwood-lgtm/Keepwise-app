"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { exclusive, keptProblems, SWEPT } from "../browser";
import { PROBLEMS, type Problem } from "../key";
import { START } from "../words";
import { SHARED } from "../words-shared";
import { account } from "./account";
import { bullying } from "./bullying";
import { Path } from "./frame";
import { money } from "./money";
import { P, Threats } from "./parts";
import { phone } from "./phone";
import { picture } from "./picture";
import { spending } from "./spending";
import styles from "./path.module.css";

export function SomethingHappened({ start = null, day }: { start?: Problem | null; day?: string }) {
  const [problem, setProblem] = useState<Problem | null>(start);
  const [visited, setVisited] = useState<readonly Problem[]>(start ? [start] : []);
  /** How many times the adult has asked for each saved record. An ordinary choice never opens one. */
  const [resumed, setResumed] = useState<Partial<Record<Problem, number>>>({});
  /** Whether everything on each open page is kept. */
  const settled = useRef(new Map<Problem, () => boolean>());
  const [kept, setKept] = useState<readonly Problem[]>([]);
  /** What was kept isn't named until the adult asks, in case someone else is looking at the screen. */
  const [showKept, setShowKept] = useState(false);
  const question = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const marks = useRef(new Map<string, Problem | null>());

  function show(chosen: Problem | null) {
    moved.current = true;
    if (chosen !== problem) {
      // A page that is fully kept is put away, so the next person to choose this problem doesn't find it still open.
      const away = [...settled.current].filter(([id, ask]) => id !== chosen && ask()).map(([id]) => id);
      if (away.length) { setVisited((list) => list.filter((id) => !away.includes(id))); setResumed((counts) => ({ ...counts, ...Object.fromEntries(away.map((id) => [id, 0])) })); }
    }
    setProblem(chosen);
    if (chosen) setVisited((list) => list.includes(chosen) ? list : [...list, chosen]);
  }

  // The browser's own back button returns to the question instead of leaving the page and losing what was typed. Its
  // history holds only a random mark. What the mark means stays in this open page, so nobody else can read it there.
  function choose(chosen: Problem | null, saved = false) {
    try {
      const mark = String(Math.random());
      window.history.pushState({ ...window.history.state, mark }, "");
      marks.current.set(mark, chosen);
    } catch { /* the buttons still work */ }
    show(chosen);
    if (chosen && saved) setResumed((counts) => ({ ...counts, [chosen]: (counts[chosen] ?? 0) + 1 }));
  }
  const showNow = useRef(show);
  useEffect(() => { showNow.current = show; });
  useEffect(() => {
    // A link within the page also lands here, with no state at all. That isn't a move back.
    const back = (event: PopStateEvent) => { if (event.state) showNow.current(marks.current.get(event.state.mark) ?? null); };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  const look = () => exclusive(() => setKept(keptProblems()), () => undefined);
  // A record can go in another tab, or run out, while this list is on show.
  useEffect(() => {
    if (problem !== null) return;
    window.addEventListener("storage", look);
    window.addEventListener(SWEPT, look);
    return () => { window.removeEventListener("storage", look); window.removeEventListener(SWEPT, look); };
  }, [problem]);

  useEffect(() => {
    if (problem === null) { look(); setShowKept(false); }
    if (!moved.current) return;
    const target = problem ? heading.current : question.current;
    target?.focus({ preventScroll: true });
    target?.closest("section, div")?.scrollIntoView?.({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new choice moves the reader
  }, [problem]);

  // Only the open path holds the heading, so focus always goes to the one on show.
  const shared = (id: Problem) => ({
    day, headingRef: id === problem ? heading : undefined, shown: id === problem, resume: resumed[id] ?? 0,
    settled: (ask: (() => boolean) | null) => { if (ask) settled.current.set(id, ask); else settled.current.delete(id); },
  });
  const paths: Record<Problem, () => ReactNode> = {
    money: () => <Path plan={money} {...shared("money")} />,
    phone: () => <Path plan={phone} {...shared("phone")} />,
    account: () => <Path plan={account} {...shared("account")} />,
    bullying: () => <Path plan={bullying} {...shared("bullying")} />,
    picture: () => <Path plan={picture} {...shared("picture")} />,
    spending: () => <Path plan={spending} {...shared("spending")} />,
  };

  return <>
    {problem === null && <div className={styles.path}>
      <P className={styles.urgent}>{SHARED.urgent}</P>
      <section className={styles.start}>
        <h2 ref={question} tabIndex={-1}>{START.question}</h2>
        {kept.length > 0 && (showKept
          ? kept.map((id) => <button key={id} type="button" className={styles.problem} data-kept onClick={() => choose(id, true)}>
            <strong>{START.carryOn} {START[id].title.replace(/^./, (first) => first.toLowerCase())}</strong>
          </button>)
          : <button type="button" className="button button-secondary" onClick={() => setShowKept(true)}>{START.saved}</button>)}
        {PROBLEMS.map((id) => <button key={id} type="button" className={styles.problem} onClick={() => choose(id)}>
          <strong>{START[id].title}</strong>
          <span>{START[id].text}</span>
        </button>)}
      </section>
      {visited.length > 0 && <section className={styles.start}>
        <P>{START.stillOpen}</P>
        <button type="button" className="button button-secondary" onClick={() => { setVisited([]); question.current?.focus(); }}>{START.clearOpen}</button>
      </section>}
      <P><Threats /></P>
      <P>{START.worried} <a href="/emergency#grooming">{START.help}</a></P>
      <P>{START.intimate} <a href="/emergency#child-threatened">{START.help}</a></P>
    </div>}
    {/* A path stays mounted once opened, so nothing typed is lost by looking at another. */}
    {visited.map((id) => <div key={id} hidden={problem !== id}>
      <button type="button" className={`button button-secondary ${styles.back}`} onClick={() => choose(null)}>{START.other}</button>
      {paths[id]()}
    </div>)}
  </>;
}
