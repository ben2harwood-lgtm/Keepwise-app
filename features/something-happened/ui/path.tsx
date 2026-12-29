"use client";

import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { STEPS_KEY } from "../../../components/free-tools/leave";
import { exclusive, keptProblems, SWEPT } from "../browser";
import { PROBLEMS, type Problem } from "../key";
import { NEW, START } from "../words";
import { SHARED } from "../words-shared";
import { account } from "./account";
import { bullying } from "./bullying";
import { Path, type Handle } from "./frame";
import { money } from "./money";
import { P, Threats } from "./parts";
import { phone } from "./phone";
import { picture } from "./picture";
import { spending } from "./spending";
import styles from "./path.module.css";

export function SomethingHappened({ start = null, day }: { start?: Problem | null; day?: string }) {
  const [problem, setProblem] = useState<Problem | null>(start);
  const [visited, setVisited] = useState<readonly Problem[]>(start ? [start] : []);
  /** The saved record the adult has just asked for. An ordinary choice never opens one, and one request opens it once. */
  const [resume, setResume] = useState<Problem | null>(null);
  /** What can be asked of each open page. */
  const pages = useRef(new Map<Problem, Handle>());
  const [kept, setKept] = useState<readonly Problem[]>([]);
  /** What was kept isn't named until the adult asks, in case someone else is looking at the screen. */
  const [showKept, setShowKept] = useState(false);
  /** A problem chosen again while a plan for it is still open. It may be for someone else, so nothing on it is shown first. */
  const [asked, setAsked] = useState<Problem | null>(null);
  /** A saved record asked for while something else is open for the same problem. Opening it would replace that. */
  const [askedKept, setAskedKept] = useState<Problem | null>(null);
  /** Why a saved record couldn't be opened, so the reader stays on the list. */
  const [notOpened, setNotOpened] = useState<string | null>(null);
  /** Counts what the adult has asked for on the list. Opening a saved record may wait for another tab, and by its turn they may have cancelled or gone elsewhere. */
  const request = useRef(0);
  const question = useRef<HTMLHeadingElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const marks = useRef(new Map<string, Problem | null>());
  /** The mark and count of the step the tab is on. */
  const here = useRef<{ mark?: string; steps: number } | null>(null);

  function show(chosen: Problem | null) {
    request.current += 1;
    moved.current = true;
    if (chosen !== problem) {
      // A page that is fully kept is put away, so the next person to choose this problem doesn't find it still open.
      const done = [...pages.current].filter(([id, page]) => id !== chosen && page.settled()).map(([id]) => id);
      if (done.length) setVisited((list) => list.filter((id) => !done.includes(id)));
    }
    setProblem(chosen);
    setAsked(null);
    setAskedKept(null);
    setNotOpened(null);
    setResume(null);
    // Before the list is drawn again, so what was kept is never named for a moment first.
    setShowKept(false);
    if (chosen) setVisited((list) => list.includes(chosen) ? list : [...list, chosen]);
  }

  const look = () => exclusive(() => setKept(keptProblems()), () => undefined);

  /** Next writes the tab's state afresh when it refreshes the page, which loses the mark and the count. */
  function putBack() {
    const now = here.current, state = window.history.state;
    if (!now || window.kwLeaving || window.kwToHelp || (state?.mark === now.mark && state?.[STEPS_KEY] === now.steps)) return;
    window.history.replaceState({ ...state, mark: now.mark, [STEPS_KEY]: now.steps }, "");
  }

  // The browser's own back button returns to the question instead of leaving the page and losing what was typed. Its
  // history holds only a random mark. What the mark means stays in this open page, so nobody else can read it there.
  // It also counts these steps, so "Leave this page now" can go back over them (leave.tsx here).
  function choose(chosen: Problem | null, saved = false) {
    try {
      const mark = String(Math.random());
      // Emergency help was asked for and never came. The steps are gone, so this page becomes the first one again, with
      // what Next keeps for it: without that, Back would load the site afresh and lose what was typed.
      if (window.kwToHelp && window.kwBefore) {
        const { state, url } = window.kwBefore;
        window.history.replaceState({ ...state as object, [STEPS_KEY]: 0 }, "", url);
        window.kwToHelp = false;
        window.kwBefore = undefined;
        here.current = null;
      }
      putBack();
      const state = window.history.state, steps = Number(state?.[STEPS_KEY] ?? 0);
      window.history.replaceState({ ...state, [STEPS_KEY]: steps }, "");
      window.history.pushState({ ...state, mark, [STEPS_KEY]: steps + 1 }, "");
      marks.current.set(mark, chosen);
      here.current = { mark, steps: steps + 1 };
    } catch { /* the buttons still work */ }
    show(chosen);
    setResume(saved ? chosen : null);
  }
  /** A saved record, by its own button. It never opens something else under that name. */
  function pickKept(chosen: Problem) {
    request.current += 1;
    const page = pages.current.get(chosen);
    if (page?.touched() && !page.joined()) { setAsked(null); setNotOpened(null); setAskedKept(chosen); } else choose(chosen, true);
  }
  /** The adult has agreed to open it in place of what is there. */
  function openKept(chosen: Problem) {
    const mine = request.current += 1;
    setNotOpened(null);
    pages.current.get(chosen)?.openKept((problem) => { if (problem) setNotOpened(problem); else choose(chosen); }, () => mine === request.current);
  }
  /** Every problem open in this tab goes, with anything half-typed. What is kept on the device stays. */
  function clearAll() {
    marks.current.clear();
    setVisited([]);
    show(null);
    question.current?.focus();
  }
  /** From the list. What is already open for that problem is never shown without asking: it may be about another child. */
  function pick(chosen: Problem) {
    request.current += 1;
    if (pages.current.get(chosen)?.touched()) { setAskedKept(null); setAsked(chosen); } else choose(chosen);
  }

  // Leaving clears the page, and so does coming back to a copy the browser held on to.
  useEffect(() => {
    const wipe = () => { request.current += 1; marks.current.clear(); setVisited([]); setProblem(null); setAsked(null); setAskedKept(null); setNotOpened(null); setResume(null); setKept([]); setShowKept(false); };
    // Now, not at the next turn: the browser may freeze the page as it stands.
    const leaving = () => flushSync(wipe);
    const back = (event: PageTransitionEvent) => { if (event.persisted) { wipe(); look(); } };
    window.addEventListener("pagehide", leaving);
    window.addEventListener("pageshow", back);
    return () => { window.removeEventListener("pagehide", leaving); window.removeEventListener("pageshow", back); };
  }, []);
  // After a reload the tab still holds the count, and a refresh can lose it before anything is chosen.
  useEffect(() => {
    const state = window.history.state;
    if (!here.current && typeof state?.[STEPS_KEY] === "number") here.current = { mark: state.mark, steps: state[STEPS_KEY] };
  }, []);
  useEffect(putBack);
  const showNow = useRef(show);
  useEffect(() => { showNow.current = show; });
  useEffect(() => {
    // A link within the page also lands here, with no state at all. That isn't a move back.
    const back = (event: PopStateEvent) => {
      if (!event.state || window.kwToHelp) return;
      here.current = { mark: event.state.mark, steps: Number(event.state[STEPS_KEY] ?? 0) };
      showNow.current(marks.current.get(event.state.mark) ?? null);
    };
    // On the window, so it comes before "Leave this page now" and the links to emergency help hear the same press.
    window.addEventListener("click", putBack, true);
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("click", putBack, true); window.removeEventListener("popstate", back); };
  }, []);

  // A record can go in another tab, or run out, while this list is on show.
  useEffect(() => {
    if (problem !== null) return;
    window.addEventListener("storage", look);
    window.addEventListener(SWEPT, look);
    return () => { window.removeEventListener("storage", look); window.removeEventListener(SWEPT, look); };
  }, [problem]);

  useEffect(() => {
    if (problem === null) look();
    if (!moved.current) return;
    const target = problem ? heading.current : question.current;
    target?.focus({ preventScroll: true });
    target?.closest("section, div")?.scrollIntoView?.({ block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new choice moves the reader
  }, [problem]);

  // Only the open path holds the heading, so focus always goes to the one on show.
  const shared = (id: Problem) => ({
    day, headingRef: id === problem ? heading : undefined, shown: id === problem,
    resume: resume === id, took: () => setResume((now) => now === id ? null : now),
    alone: visited.length < 2, onClear: clearAll,
    handle: (page: Handle | null) => { if (page) pages.current.set(id, page); else pages.current.delete(id); },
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
          ? kept.map((id) => <React.Fragment key={id}>
            <button type="button" className={styles.problem} data-kept onClick={() => pickKept(id)}>
              <strong>{START.carryOn} {START[id].title.replace(/^./, (first) => first.toLowerCase())}</strong>
            </button>
            {askedKept === id && <div className={`${styles.warning} ${styles.ask}`} role="status">
              <P>{NEW.elsewhere}</P>
              <button type="button" className="button button-primary" onClick={() => choose(id)}>{NEW.backToIt}</button>
              <button type="button" className="button button-secondary" onClick={() => openKept(id)}>Open the kept record</button>
              <button type="button" className="button button-secondary" onClick={() => { request.current += 1; setAskedKept(null); }}>{NEW.cancel}</button>
            </div>}
          </React.Fragment>)
          : <button type="button" className="button button-secondary" onClick={() => setShowKept(true)}>{START.saved}</button>)}
        {notOpened && <p role="status" className={styles.warning}>{notOpened}</p>}
        {PROBLEMS.map((id) => <React.Fragment key={id}>
          <button type="button" className={styles.problem} onClick={() => pick(id)}>
            <strong>{START[id].title}</strong>
            <span>{START[id].text}</span>
          </button>
          {asked === id && <div className={`${styles.warning} ${styles.ask}`} role="status">
            <P>{NEW.startedAlready}</P>
            <button type="button" className="button button-primary" onClick={() => choose(id)}>{NEW.backToIt}</button>
            {pages.current.get(id)?.another
              ? <button type="button" className="button button-secondary" onClick={() => { pages.current.get(id)?.another?.(); choose(id); }}>{NEW.startOther}</button>
              : <P>{NEW.noRoom}</P>}
            <button type="button" className="button button-secondary" onClick={() => setAsked(null)}>{NEW.cancel}</button>
          </div>}
        </React.Fragment>)}
      </section>
      {visited.length > 0 && <section className={styles.start}>
        <P>{START.stillOpen}</P>
        <button type="button" className="button button-secondary" onClick={clearAll}>{START.clearOpen}</button>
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
