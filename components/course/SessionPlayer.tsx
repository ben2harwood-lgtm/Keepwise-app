"use client";

import { Disclosure, StartLine } from "./Disclosure";
import { Numbers } from "../safety/Dial";
import { localVoice } from "./voice";
import { HelpStrip, helpSpeech } from "./help";
import { printPage } from "../../lib/files/output";
import React, { useEffect, useRef, useState } from "react";
import { useStoreApp } from "../useStoreApp";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { TELLS } from "./tells";
import { PRACTICE, SAMPLE } from "./sample";
import type { MixedReview } from "./mixed-review";
import { CONSEQUENCE_HEADING, REAL_HEADING, TOGETHER, type Message, type Option, type Route, type Step } from "./types";
import { PhoneSurface } from "./PhoneSurface";
import { ArrangeStep, arrangementSpeech } from "./ArrangeStep";
import { TrackSession } from "./TrackSession";
import { coursePlace, keepCoursePlace, readCourseProgress, type CoursePlace } from "../../lib/course/progress";
import styles from "./SessionPlayer.module.css";

/**
 * Plays the family course (Team 8). Choices live in this component's memory only: nothing about the
 * family's answers is stored or sent. Optional progress keeps completion days and the last return card number.
 * Read aloud uses only a voice the browser says runs on this device (localService), so the words aren't sent to a
 * speech service. If there is no on-device voice, the button isn't shown.
 */

type Picked = { label: string; option: Option } | null;

const playerLabel = (option: Option) => option.playerLabel ?? option.label;
/** The step is complete: the model answer or a careful choice that also works. */
/** Recovery follow-ups (“What if you’d already…”) show on every risky miss too (Astra round 6, finding 1). */
const isRecovery = (text: string) => text.startsWith("What if");
const done = (picked: Picked) => picked?.option.outcome === "next" || picked?.option.outcome === "fine";

/** What to do if a risky choice has already happened: the option's repair, then any "What if" follow-up. Before any clue or rewind. */
export function recoveryFor(step: Step, picked: Picked): string {
  if (!picked || done(picked) || (step.kind !== "choice" && step.kind !== "contacts")) return "";
  const followUp = step.followUp && isRecovery(step.followUp) ? step.followUp : undefined;
  return [picked.option.repair, followUp].filter(Boolean).join(" ");
}

/** On a small phone the next step, or the reply to a choice, can sit outside the screen. Older browsers just stay put. */
function bringIntoView(element: Element | null | undefined, block: ScrollLogicalPosition) {
  if (typeof window === "undefined") return;
  element?.scrollIntoView?.({ block, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

export function stepFeedback(step: Step, picked: Picked, misses: number) {
  const feedback = picked?.option.feedback;
  if (step.kind !== "choice" && step.kind !== "contacts") return feedback;
  const hint = step.hints?.[0];
  if (!hint || misses < 2 || picked?.option.outcome === "next" || picked?.option.outcome === "fine") return feedback;
  if (misses === 2) return `A clue to try. ${hint}`;
  const options = step.kind === "choice" ? step.options : step.contacts;
  const answer = options.find(option => option.outcome === "next");
  if (!answer) return feedback;
  const label = playerLabel(answer);
  const action = label.startsWith("“") ? label : `“${label}”`;
  return `One way to do it. ${action} ${step.answerReason ?? answer.feedback}`;
}


export function roles(route: Route | typeof SAMPLE, step: Step) {
  if (!("id" in route)) return step.kind === "end" ? "" : SAMPLE.how;
  if (step.kind === "read" || step.kind === "end") return "Read together or silently.";
  if (step.kind === "say" || step.kind === "plan") return "You can point, speak, think or pass. Adult, listen for what changed, why it matters and what they would do next.";
  if (route.decisionCue) return route.decisionCue;
  if (route.id === "together") return "Adult, read without hints. Child, choose first.";
  if (route.id === "alongside") return "Young player, choose first. Adult, listen before you share your idea.";
  return "Teen, lead this round. Adult, wait for their choice before asking why.";
}

/** Everything on a step, in reading order, for read aloud. */
export function stepSpeech(step: Step, revealed: boolean, feedback?: string, consequenceOrDraft?: string[], recovery?: string, clued = false, arrangedNext?: string): string {
  const parts: string[] = [step.title];
  if (step.kind === "read" || step.kind === "end") parts.push(...step.body);
  if (step.kind === "read" && step.cards) parts.push(...step.cards.map((c) => `${c.from}: ${c.text}`));
  if (step.kind === "read" && step.tells) parts.push(...TELLS.map((t) => `${t.name}: ${t.note}.`));
  if (step.kind === "choice") {
    // The post comes before the results to check, as on screen and paper (Astra round 6, addendum 1).
    if (step.lead) parts.push(step.lead);
    if (step.message) parts.push(`Made up. ${step.message.from}: ${step.message.text}`);
    if (step.cards) parts.push(...step.cards.map((c) => `${c.from}: ${c.text}`));
    parts.push("What do you do?", ...step.options.map((o) => `${playerLabel(o)}.`));
  }
  if (step.kind === "phrase") parts.push(step.lead, `Made up. ${step.whole}`, "Choices:", ...step.options.map((o, i) => `Choice ${i + 1}: ${o.label}`));
  if (step.kind === "contacts") parts.push(step.lead, ...(step.known ? [step.known] : []), "Contacts:", ...step.contacts.map((o) => `${playerLabel(o)}.`));
  // A clue the family asked for is read whenever it shows, before and after the example.
  if (step.kind === "say") parts.push(step.prompt, ...(step.clue && (clued || revealed) ? [step.clue] : []), ...(revealed ? step.example : []));
  if (step.kind === "plan") {
    parts.push(step.prompt, ...step.routines.map((r, i) => `${i + 1}. ${r.when}, then I`));
    if (revealed) parts.push(...step.routines.map((r, i) => `${i + 1}. ${r.example}`));
  }
  if (step.kind === "order" || step.kind === "sort") {
    parts.push(step.lead, ...arrangementSpeech(step, consequenceOrDraft ?? [], arrangedNext));
  } else if (feedback && recovery) {
    parts.push(`${REAL_HEADING}.`, recovery);
  }
  if (step.kind !== "order" && step.kind !== "sort" && feedback && consequenceOrDraft) {
    parts.push(CONSEQUENCE_HEADING, ...consequenceOrDraft);
  }
  if (feedback) parts.push(feedback);
  return parts.join(" ");
}

/** Check availability without creating speech. Only a button press may start a reading. */
function useReadAloud(step: Step | undefined, picked: Picked, revealed: boolean, draft: string[]) {
  const [available, setAvailable] = useState(false);
  const [state, setState] = useState<"idle" | "playing" | "paused" | "failed">("idle");
  const reading = useRef<SpeechSynthesisUtterance | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance !== "function") return;
    if (![synth.speak, synth.cancel, synth.pause, synth.resume].every((method) => typeof method === "function")) return;
    const check = () => {
      const found = localVoice(synth) !== null;
      setAvailable(found);
      if (!found && reading.current) {
        cancel();
        setState("failed");
      }
    };
    check();
    synth.addEventListener?.("voiceschanged", check);
    return () => synth.removeEventListener?.("voiceschanged", check);
  }, []);

  // The speech queue belongs to the whole page. Leave it alone unless we started a reading.
  function cancel() {
    if (!reading.current) return;
    reading.current = null;
    const synth = window.speechSynthesis;
    try {
      synth.cancel();
      if (synth.paused) synth.resume();
    } catch {
      // An unavailable speech engine must not block a choice or navigation.
    }
  }

  useEffect(() => {
    setState("idle");
    return cancel;
  }, [step, picked, revealed, draft]);

  /** Lesson readings need a step. Help readings can start before a route is chosen (Astra round 6, finding 3). */
  function play(text: string, help = false) {
    if (!step && !help) return;
    cancel();
    const synth = window.speechSynthesis;
    const voice = localVoice(synth);
    if (!voice) {
      setAvailable(false);
      setState("failed");
      return;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = 0.95;
      // A cancelled reading can report its end after Replay has started another.
      function finish(result: "idle" | "failed") {
        if (reading.current !== utterance) return;
        reading.current = null;
        if (button.current?.parentElement?.contains(document.activeElement)) button.current.focus();
        setState(result);
      }
      utterance.onend = () => finish("idle");
      utterance.onerror = () => finish("failed");
      reading.current = utterance;
      setState("playing");
      synth.speak(utterance);
    } catch {
      cancel();
      setState("failed");
    }
  }

  function togglePause() {
    if (!reading.current) return;
    try {
      if (state === "paused") window.speechSynthesis.resume();
      else window.speechSynthesis.pause();
      setState(state === "paused" ? "playing" : "paused");
    } catch {
      cancel();
      setState("failed");
      button.current?.focus();
    }
  }

  function stop() {
    cancel();
    setState("idle");
    button.current?.focus();
  }

  return {
    available, button, play, togglePause, stop,
    active: state === "playing" || state === "paused", paused: state === "paused", failed: state === "failed",
  };
}

export type RouteSummary = Pick<Route, "id" | "name" | "ages" | "how" | "recapIndex"> & { later?: number };

/**
 * The session's steps arrive as JSON in the page (see SessionData), not as props: React then doesn't parse and hydrate
 * every step of all three routes at load, which kept the page inside the gate's blocking-time budget.
 */
function loadRoute(dataId: string, id: Route["id"]): Route | null {
  try {
    const all = JSON.parse(document.getElementById(dataId)?.textContent ?? "[]") as Route[];
    return all.find((r) => r.id === id) ?? null;
  } catch {
    return null;
  }
}

export function SessionPlayer({
  sessionId,
  routes,
  paperHref,
  dataId,
  returnCards,
  phoneSurface = false,
  review,
}: {
  sessionId: string;
  routes: readonly RouteSummary[];
  paperHref: string;
  dataId: string;
  returnCards?: readonly Extract<Step, { kind: "choice" }>[];
  phoneSurface?: boolean;
  review?: MixedReview;
}) {
  const [route, setRoute] = useState<(Route & { practice?: boolean }) | typeof SAMPLE | null>(null);
  const [finished, setFinished] = useState(false);
  const [lastCard, setLastCard] = useState<number>();
  const course = routes.length > 1;
  const inApp = useStoreApp();
  const session = course && inApp && COURSE_SESSIONS.find(s => s.id === sessionId);
  const offersSample = course && sessionId === "the-voice-and-the-ask";
  const [preferred, setPreferred] = useState<RouteSummary>();
  const [changing, setChanging] = useState(false);
  const [index, setIndex] = useState(0);
  const [reviewing, setReviewing] = useState(false);
  const round = reviewing ? review : undefined;
  const steps = round?.cases ?? route?.steps;
  const [picked, setPicked] = useState<Picked>(null);
  const [misses, setMisses] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [clued, setClued] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const step = changing ? undefined : steps?.[index];
  const reading = useReadAloud(step, picked, revealed, draft);
  const [helpSection, setHelpSection] = useState<number | undefined>(undefined);
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  // The step reached last time in this session, kept only for a family that keeps track in this browser.
  const [place, setPlace] = useState<CoursePlace>();

  useEffect(() => {
    if (!returnCards) return;
    const sync = () => setFinished(Boolean(readCourseProgress()?.done[sessionId]));
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [sessionId, returnCards]);

  useEffect(() => {
    if (!course) return;
    // Read again when another tab forgets or changes the record, so only a place that is still kept is offered.
    const sync = () => {
      const kept = coursePlace(sessionId);
      setPlace(kept && routes.some(option => option.id === kept.route) ? kept : undefined);
    };
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [course, sessionId, routes]);

  // Keep the place as the family moves on: only the session, the route and the step number (rehearsal 2, item 10).
  const placeRoute = route && "id" in route && !route.practice ? route.id : undefined;
  const atEnd = step?.kind === "end";
  useEffect(() => {
    if (!course || !placeRoute || reviewing || changing) return;
    if (atEnd) {
      keepCoursePlace(sessionId, null);
      setPlace(undefined);
    } else if (index > 0 && keepCoursePlace(sessionId, { route: placeRoute, step: index })) {
      setPlace({ session: sessionId, route: placeRoute, step: index });
    }
  }, [course, sessionId, placeRoute, index, reviewing, changing, atEnd]);

  // Keep the introduction and adult guidance before the first decision, even for a preselected route.
  useEffect(() => {
    if (routes.length === 1) return;
    const match = routes.find((item) => window.location.hash === `#route-${item.id}`);
    if (match) {
      setPreferred(match);
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  }, [routes]);

  useEffect(() => {
    // Move focus to the new step's heading, but not on first page load.
    if (!started.current) return;
    heading.current?.focus({ preventScroll: true });
    bringIntoView(heading.current?.closest("section"), "start");
  }, [route, index, changing, reviewing]);

  function chooseRoute(next: typeof route, startIndex = 0) {
    started.current = true;
    setChanging(false);
    setPreferred(undefined);
    setRoute(next);
    setReviewing(false);
    setIndex(startIndex);
    // A fresh start drops an older place for this session, so "Carry on" never goes back to it.
    if (course && next && "id" in next && !next.practice && startIndex === 0 && place) {
      keepCoursePlace(sessionId, null);
      setPlace(undefined);
    }
    setMisses(0);
    setPicked(null);
    setRevealed(false);
    setClued(false);
    setDraft([]);
  }

  function advance() {
    if (round && route && index === round.cases.length - 1) {
      setReviewing(false);
      setIndex(route.steps.length - 1);
    } else {
      if (returnCards && steps?.[index + 1]?.kind === "end") setFinished(true);
      setIndex((value) => value + 1);
    }
    setMisses(0);
    setPicked(null);
    setRevealed(false);
    setClued(false);
    setDraft([]);
  }

  function tryAnother() {
    if (!returnCards?.length) return;
    // Rotates in memory only: the card number is never saved (Astra round 3, finding 20; standard C12).
    const number = (lastCard ?? 0) % returnCards.length + 1;
    setLastCard(number);
    chooseRoute({
      ...TOGETHER, name: "Another message", how: "", practice: true,
      steps: [returnCards[number - 1], {
        kind: "end", title: "Time to pause", body: ["Choose “Try another message” for a different case while this page is open, or pick another card on paper."],
      }],
    });
  }

  const practiceOffer = returnCards && finished && !changing && (
    <div className={styles.track}>
      <p id="practice-note" className={styles.text}>
        While this page is open, you can try a different message. We don’t save which card you tried or how you answered.
      </p>
      <button type="button" className="button button-secondary" aria-describedby="practice-note" onClick={tryAnother}>
        Try another message
      </button>
    </div>
  );

  const inPhone = course && phoneSurface &&
    (step?.kind === "contacts" || (step?.kind === "choice" && !!step.message));
  const paperSection = round ? "#mixed-review" : route === SAMPLE ? "#sample" : "";
  const later = route && "id" in route && !route.practice && !round && !changing && index === 0
    ? routes.find(option => option.id === route.id)?.later : undefined;
  const controls = course && (
    <div className={`${styles.controls} ${step?.kind === "plan" ? styles.noPrint : ""}`}>
      {session && (
        <div className={styles.appProgress}>
          <a href="/app/learn" aria-label="Back to Learn">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="2" fill="none" />
            </svg>
          </a>
          <div>
            Session {session.number}{step && steps && ` · Step ${index + 1} of ${steps.length}`}
            <div className={styles.bar} aria-hidden="true">
              <span style={{ width: step && steps ? `${(index + 1) / steps.length * 100}%` : "0%" }} />
            </div>
          </div>
        </div>
      )}
      {route && <button type="button" className={styles.stop} onClick={() => chooseRoute(null)}>Stop</button>}
      {later !== undefined && later > 0 && (
        <button type="button" className={styles.textButton}
          onClick={() => chooseRoute(route, later)}>Practise a pretend week now</button>
      )}
      <a href="#help-now">Help now</a>
      <a href="#for-adults">Adult notes</a>
      <a href={paperHref + paperSection}>Paper</a>
    </div>
  );

  const keptRoute = place && !changing && routes.find(option => option.id === place.route);
  const resume = keptRoute && (
    <div className={styles.track}>
      <button type="button" className="button button-primary"
        onClick={() => {
          const next = loadRoute(dataId, keptRoute.id);
          chooseRoute(next, next && place.step < next.steps.length ? place.step : 0);
        }}>
        Carry on where you left off
      </button>
      <span className={styles.routeAges}>{keptRoute.name}</span>
    </div>
  );

  if (!route || !steps || !step) {
    const question = offersSample ? "Youngest player’s age?" : "Who’s doing this together?";
    const showAgesFirst = offersSample && !changing && !preferred;
    const guidance = (
      <>
        {course && (
          <p className={styles.text}>
            {PRACTICE} Read together or silently. You can point instead of speaking and stop without saying why.
          </p>
        )}
        {offersSample && !changing && (
          <div className={styles.sample}>
            <button type="button" className="button button-primary" onClick={() => chooseRoute(SAMPLE)}>
              {SAMPLE.name}
            </button>
            <a href={`${paperHref}#sample`}>Sample on paper</a>
          </div>
        )}
      </>
    );
    return (
      <section className={styles.panel} aria-labelledby="choose-route">
        {controls}
        <h2 id="choose-route" ref={heading} tabIndex={-1} className={styles.stepTitle}>
          {changing ? "Restart this session?" : preferred || !course ? "Ready to start?" : question}
        </h2>
        {changing && route ? (
          <>
            <p className={styles.text}>
              Pick an age route to start this session again at step 1. Your answers will clear.
              Any sessions you’ve marked finished will stay ticked.
            </p>
            <button type="button" className={styles.textButton} onClick={() => setChanging(false)}>
              Keep playing {route.name} at step {index + 1}
            </button>
          </>
        ) : preferred ? (
          <button type="button" className={styles.textButton} onClick={() => {
            setPreferred(undefined);
            heading.current?.focus();
          }}>
            Choose a different age route
          </button>
        ) : course && !offersSample && (
          <p className={styles.text}>Pick the route that fits the youngest person taking part. You can switch routes. Switching starts this session again and clears this round’s answers. Finished sessions stay marked.</p>
        )}
        {!showAgesFirst && guidance}
        {practiceOffer}
        {resume}
        <ul className={styles.routes}>
          {(preferred ? [preferred] : routes).map((option) => (
            <li key={option.id}>
              <button type="button" className={styles.routeButton} onClick={() => chooseRoute(loadRoute(dataId, option.id))}>
                <span className={styles.routeName}>{!course ? "Start" : changing ? "Restart on " : preferred ? "Start " : ""}{course && option.name}</span>
                <span className={styles.routeAges}>{option.ages}</span>
                <span className={styles.routeHow}>{option.how}</span>
              </button>
              {!changing && option.recapIndex !== undefined && (
                <button type="button" className={styles.textButton}
                  onClick={() => chooseRoute(loadRoute(dataId, option.id), option.recapIndex)}>
                  Start part two
                </button>
              )}
            </li>
          ))}
        </ul>
        {showAgesFirst && guidance}
        <div className={styles.before}>
          <StartLine />
          {offersSample && (
            <p>Let the youngest player choose first, then talk it through together. You can switch routes, but switching starts this session again.</p>
          )}
          <p>
            <strong>Before you start:</strong> any of you can skip a step or stop at any time. Every message is made up.{course && " If they get stuck, ask what changed. Offer to show one example, take a break or stop."}
          </p>
          {course && <>
            <Disclosure numberClass={styles.nowrap} />
            <HelpStrip className={styles.help} brief onHear={reading.available ? (text, index) => { setHelpSection(index); reading.play(text, true); } : undefined}
              activeSection={reading.active ? helpSection : undefined}
              controls={<>
                {" "}
                <button type="button" className={styles.textButton} onClick={reading.togglePause}>{reading.paused ? "Resume" : "Pause"}</button>{" "}
                <button type="button" className={styles.textButton} onClick={reading.stop}>Stop</button>
              </>} />
            {reading.available && (
              <p role="group" aria-label="Read Help now with this device">
                <button type="button" ref={reading.button} className={styles.textButton} onClick={() => reading.play(helpSpeech(), true)}>
                  Read Help now
                </button>
                {reading.active && (
                  <>
                    {" "}
                    <button type="button" className={styles.textButton} onClick={reading.togglePause}>
                      {reading.paused ? "Resume" : "Pause"}
                    </button>{" "}
                    <button type="button" className={styles.textButton} onClick={reading.stop}>Stop</button>
                  </>
                )}
              </p>
            )}
            {reading.failed && <p role="status">Voice unavailable. You can keep reading on screen.</p>}
          </>}
          <p>
            <strong>Read together</strong> on screen. <strong>Listen</strong> {reading.available
              ? "by choosing Read aloud on each step to hear this device read it"
              : "as you take turns, or ask someone to read to you"}.
            {" "}<a href={paperHref}>Print the {routes.length === 1 ? "practice round" : "session"} on paper</a>.
          </p>
          {offersSample && <p>No account needed. This exercise doesn’t save or send your answers.</p>}
        </div>
      </section>
    );
  }

  const feedback = stepFeedback(step, picked, misses);
  const total = steps.length;
  const sample = route === SAMPLE;
  const practice = "practice" in route && route.practice;
  const endReview = step.kind === "end" && !practice ? review : undefined;
  const cue = course && roles(route, step);
  const previous = steps[index - 1];
  const reminders: Message[] = [];
  if (step.kind === "contacts" && !(inPhone && step.standalone) && previous?.kind === "choice" && previous.message) {
    reminders.push(previous.message);
  }
  if (sample && step.kind === "end") {
    for (const scene of route.steps) {
      if (scene.kind === "choice" && scene.message) reminders.push(scene.message);
    }
  }

  const readStep = () => {
    const consequenceOrDraft = step.kind === "order" || step.kind === "sort" ? draft : picked?.option.consequence;
    reading.play([
      course && PRACTICE, cue,
      ...reminders.map((message) => `${message.from}: ${message.text}`),
      stepSpeech(step, revealed, feedback, consequenceOrDraft, recoveryFor(step, picked), clued,
        (step.kind === "order" || step.kind === "sort") && picked?.option.outcome === "next" ? (session ? "Next" : "Continue") : undefined),
      endReview?.title,
      step.kind === "contacts" && done(picked) && step.after?.join(" "),
      (step.kind === "choice" || step.kind === "contacts") && step.followUp && done(picked) && step.followUp,
    ].filter(Boolean).join(" "));
  };

  return (
    <section className={styles.panel} aria-labelledby="session-step">
      {controls}
      <div className={`${styles.topline} ${step.kind === "plan" ? styles.noPrint : ""}`}>
        <p className={styles.progress}>
          {session ? round?.title ?? route.name : <>{round?.title ?? route.name} · Step {index + 1} of {total}</>}
        </p>
        <div className={styles.tools}>
          {reading.available && (
            <div className={styles.tools} role="group" aria-label="Read aloud with this device">
              <button type="button" ref={reading.button} className={styles.textButton} onClick={readStep}>
                {reading.active ? "Replay" : "Read aloud"}
              </button>
              {course && <button type="button" className={styles.textButton} onClick={() => reading.play(helpSpeech(), true)}>
                Read Help now
              </button>}
              {reading.active && (
                <>
                  <button type="button" className={styles.textButton} onClick={reading.togglePause}>
                    {reading.paused ? "Resume" : "Pause"}
                  </button>
                  <button type="button" className={styles.textButton} onClick={reading.stop}>Stop</button>
                </>
              )}
            </div>
          )}
          {reading.failed && <span role="status">Voice unavailable. You can keep reading on screen.</span>}
          {step.kind !== "end" && (
            <button type="button" className={styles.textButton} onClick={advance}>
              Skip this step
            </button>
          )}
          {course && !sample && !practice && step.kind !== "end" && (
            <button type="button" className={styles.textButton} onClick={() => setChanging(true)}>
              Change route or restart
            </button>
          )}
        </div>
      </div>
      {!round && !session && (
        <div className={`${styles.bar} ${step.kind === "plan" ? styles.noPrint : ""}`} aria-hidden="true">
          <span style={{ width: `${((index + 1) / total) * 100}%` }} />
        </div>
      )}

      <h2 id="session-step" ref={heading} tabIndex={-1} className={styles.stepTitle}>
        {step.title}
      </h2>
      {course && <p id={inPhone ? "phone-practice" : undefined} className={`${styles.context} ${step.kind === "plan" ? styles.noPrint : ""}`}>{PRACTICE}</p>}
      {cue && <p className={styles.text}><Numbers>{cue}</Numbers></p>}
      {!inPhone && reminders.map((message) => <MessageCard key={message.from} message={message} />)}

      <StepBody
        course={course}
        nextLabel={session ? "Next" : "Continue"}
        step={step}
        phone={inPhone ? { reminder: reminders[0] } : undefined}
        picked={picked}
        feedback={feedback}
        revealed={revealed}
        clued={clued}
        onClue={() => setClued(true)}
        draft={draft}
        onDraft={setDraft}
        onPick={(value) => {
          setPicked(value);
          if (value && !done(value) && "hints" in step && step.hints?.length) {
            setMisses(count => Math.min(count + 1, 3));
          }
        }}
        showRewind={misses < 3}
        onReveal={() => setRevealed(true)}
        onNext={advance}
      />

      {step.kind === "end" && (
        <>
          {endReview && (
            <div className={styles.actions}>
              <button type="button" className="button button-secondary" onClick={() => {
                setIndex(0);
                setReviewing(true);
              }}>
                {endReview.title}
              </button>
            </div>
          )}
          {step.links && step.links.length > 0 && (
            <div className={styles.actions}>
              {/* Plain links keep next/link's router code out of this page's bundle (TBT budget). */}
              {step.links.map((link, i) => (
                <a key={link.href} className={`button ${i === 0 ? "button-primary" : "button-secondary"}`} href={link.href}>
                  {link.label}
                </a>
              ))}
            </div>
          )}
          <div className={styles.actions}>
            <button type="button" className={styles.textButton} onClick={() => chooseRoute(route)}>
              {sample || practice || !course ? "Play again" : "Play this route again"}
            </button>
            {course && <button type="button" className={styles.textButton} onClick={() => chooseRoute(null)}>
              {sample || practice ? "Choose a full session route" : "Try another route"}
            </button>}
          </div>
          {!sample && !practice && <TrackSession sessionId={sessionId} />}
          {practiceOffer}
        </>
      )}
    </section>
  );
}

export function StepBody({
  course = true,
  step,
  phone,
  picked,
  feedback,
  showRewind = true,
  revealed,
  clued = false,
  onClue = () => {},
  draft,
  onDraft,
  onPick,
  onReveal,
  onNext,
  nextLabel = "Continue",
}: {
  nextLabel?: string;
  /** The academy plays one lesson with this player and shows an example first. */
  course?: boolean;
  step: Step;
  phone?: { reminder?: Message };
  picked: Picked;
  feedback?: string;
  showRewind?: boolean;
  revealed: boolean;
  clued?: boolean;
  onClue?: () => void;
  draft: string[];
  onDraft: (draft: string[]) => void;
  onPick: (value: Picked) => void;
  onReveal: () => void;
  onNext: () => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // After a choice or a reveal, bring the buttons row under the reply into view: on a phone it often sat below the screen.
    if (picked || feedback !== undefined || revealed) bringIntoView(typeof document === "undefined" ? null : document.querySelector?.("[data-reply-row]"), "nearest");
  }, [picked, feedback, revealed]);

  if (step.kind === "read" || step.kind === "end") {
    return (
      <>
        {step.body.map((line) => (
          <p key={line} className={styles.text}>
            <Numbers>{line}</Numbers>
          </p>
        ))}
        {step.kind === "read" && step.cards && <Cards cards={step.cards} />}
        {step.kind === "read" && step.tells && <Tells />}
        {step.kind === "read" && (
          <div className={styles.actions}>
            <button type="button" className="button button-primary" onClick={onNext}>
              {nextLabel}
            </button>
          </div>
        )}
      </>
    );
  }

  if (step.kind === "say") return sayStep({ course, step, revealed, clued, onClue, onReveal, onNext, nextLabel });
  if (step.kind === "plan") return <PlanStep nextLabel={nextLabel} step={step} revealed={revealed} onReveal={onReveal} onNext={onNext} />;

  if (step.kind === "order" || step.kind === "sort") {
    return <ArrangeStep nextLabel={nextLabel} step={step} draft={draft} feedback={picked?.option} onNext={onNext}
      change={next => { onPick(null); onDraft(next); }}
      check={option => onPick({ label: option.label, option })} />;
  }

  const options = step.kind === "contacts" ? step.contacts : step.options;
  const resolved = done(picked);
  const after = step.kind === "contacts" ? step.after ?? [] : [];

  function retry() {
    onPick(null);
    // Put focus back on the choices, so keyboard and screen-reader users land where they try again.
    requestAnimationFrame(() => group.current?.querySelector("button")?.focus());
  }

  const choices = (
    <>
      {step.kind === "choice" && step.cards && <Cards cards={step.cards} />}

      <div
        ref={group}
        role="group"
        aria-label={step.kind === "contacts" ? "Contacts" : step.kind === "phrase" ? step.lead : "What do you do?"}
        className={step.kind === "contacts" ? styles.contacts : step.kind === "phrase" ? styles.phrases : styles.options}
      >
        {options.map((option) => (
          <button
            key={option.label}
            type="button"
            className={step.kind === "contacts" ? styles.contact : styles.option}
            aria-pressed={picked?.label === option.label}
            disabled={resolved && picked?.label !== option.label}
            onClick={() => onPick({ label: option.label, option })}
          >
            {step.kind === "contacts" && (
              <span className={styles.avatar} aria-hidden="true">
                {option.label.charAt(0)}
              </span>
            )}
            <span>{playerLabel(option)}</span>
          </button>
        ))}
      </div>
    </>
  );

  return (
    <>
      {step.lead && <p className={styles.text}><Numbers>{step.lead}</Numbers></p>}
      {step.kind === "contacts" && step.known && <p className={styles.known}>{step.known}</p>}
      {phone ? (
        <PhoneSurface message={step.kind === "choice" ? step.message : phone.reminder}>
          {choices}
        </PhoneSurface>
      ) : (
        <>
          {step.kind === "choice" && step.message && <MessageCard message={step.message} />}
          {step.kind === "phrase" && <MessageCard message={{ from: "Made-up message", text: step.whole }} />}
          {choices}
        </>
      )}

      <div aria-live="polite" aria-atomic="true">
        {feedback !== undefined && (
          <div className={`${styles.feedback} ${styles[picked?.option.outcome === "fine" ? "next" : picked?.option.outcome ?? "stay"]}`}>
            {recoveryFor(step, picked) && <>
              <strong>{REAL_HEADING}</strong>
              <p><strong><Numbers>{recoveryFor(step, picked)}</Numbers></strong></p>
            </>}
            {picked?.option.consequence && (
              <>
                <strong>{CONSEQUENCE_HEADING}</strong>
                {picked.option.consequence.map((line) => <p key={line}><Numbers>{line}</Numbers></p>)}
              </>
            )}
            <p><Numbers>{feedback}</Numbers></p>
            {resolved && after.length > 0 && (
              <ul className={styles.after}>
                {after.map((line) => (
                  <li key={line}><Numbers>{line}</Numbers></li>
                ))}
              </ul>
            )}
            {"followUp" in step && step.followUp && resolved && <p><Numbers>{step.followUp}</Numbers></p>}
          </div>
        )}
      </div>

      <div data-reply-row className={styles.actions}>
        {showRewind && picked?.option.outcome === "retry" && (
          <button type="button" className="button button-secondary" onClick={retry}>
            Rewind and try again
          </button>
        )}
        {resolved && (
          <button type="button" className="button button-primary" onClick={onNext}>
            {nextLabel}
          </button>
        )}
      </div>
    </>
  );
}

function PlanStep({ step, revealed, onReveal, onNext, nextLabel = "Continue" }: {
  step: Extract<Step, { kind: "plan" }>; revealed: boolean; onReveal: () => void; onNext: () => void; nextLabel?: string;
}) {
  return (
    <>
      <p className={styles.planWarning}>{step.prompt}</p>
      <ol className={styles.plan}>
        {step.routines.map((routine) => (
          <li key={routine.when}>
            <strong>{routine.when}, then I ____________________</strong>
            {revealed && <span className={styles.planExample}>{routine.example}</span>}
          </li>
        ))}
      </ol>
      <HelpStrip className={styles.planHelp} brief />
      <div className={`${styles.actions} ${styles.noPrint}`}>
        {!revealed && <button type="button" className="button button-secondary" onClick={onReveal}>Show examples</button>}
        <button type="button" className="button button-secondary" data-kw-print onClick={() => void printPage()}>Print blank routines</button>
        <button type="button" className="button button-primary" onClick={onNext}>{nextLabel}</button>
      </div>
    </>
  );
}

function MessageCard({ message }: { message: Message }) {
  return (
    <figure className={styles.message}>
      <figcaption className={styles.messageFrom}>Made up · {message.from}</figcaption>
      <blockquote className={styles.bubble}>{message.text}</blockquote>
    </figure>
  );
}

function Cards({ cards }: { cards: Message[] }) {
  return (
    <ul className={styles.cards} aria-label="Sources to check">
      {cards.map((card) => (
        <li key={card.from + card.text} className={styles.card}>
          <span className={styles.cardFrom}>{card.from}</span>
          <span>{card.text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Simple drawn pictures for the four tells, so younger children can point to them. Decorative: the words carry it. */
const TELL_ICONS: Record<string, React.ReactNode> = {
  Trouble: <path d="M24 6 L44 40 H4 Z M24 18 V28 M24 33 V34" />,
  "A deadline": (
    <>
      <circle cx="24" cy="26" r="16" />
      <path d="M24 16 V26 L31 31 M18 6 H30" />
    </>
  ),
  "A secret": (
    <>
      <rect x="10" y="22" width="28" height="20" rx="4" />
      <path d="M16 22 V16 A8 8 0 0 1 32 16 V22 M24 30 V34" />
    </>
  ),
  "An ask": (
    <>
      <path d="M8 30 H18 L26 24 C29 22 32 25 29 28 L24 32 H32 L40 26 C42 25 44 28 42 30 L32 38 H8" />
      <circle cx="30" cy="12" r="6" />
    </>
  ),
};

function Tells() {
  return (
    <ul className={styles.tells} aria-label="Four things to look out for">
      {TELLS.map((tell) => (
        <li key={tell.name} className={styles.tell}>
          <svg className={styles.tellIcon} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
            {TELL_ICONS[tell.name]}
          </svg>
          <strong>{tell.name}</strong>
          <span>{tell.note}</span>
        </li>
      ))}
    </ul>
  );
}

/** Recall first, then an optional clue, then the answer: never the answer with the question (Astra round 7, finding 14). */
function sayStep({ course, step, revealed, clued, onClue, onReveal, onNext, nextLabel = "Continue" }: {
  step: Extract<Step, { kind: "say" }>; revealed: boolean; clued: boolean; onClue: () => void; onReveal: () => void; onNext: () => void; nextLabel?: string; course: boolean;
}) {
    return (
      <>
        <p className={styles.text}><Numbers>{step.prompt}</Numbers></p>
        <div aria-live="polite" className={styles.live}>
          {step.clue && (clued || revealed) && <p className={styles.text}><Numbers>{step.clue}</Numbers></p>}
          {revealed && (
            <div className={`${styles.feedback} ${styles.next}`}>
              {step.example.map((line) => (
                <p key={line}><Numbers>{line}</Numbers></p>
              ))}
            </div>
          )}
        </div>
        <div data-reply-row className={styles.actions}>
          {revealed ? (
            <button type="button" className="button button-primary" onClick={onNext}>
              {nextLabel}
            </button>
          ) : (
            <>
              {step.clue && !clued && (
                <button type="button" className="button button-secondary" onClick={onClue}>
                  Show a clue
                </button>
              )}
              <button type="button" className={`button ${course ? "button-secondary" : "button-primary"}`} onClick={onReveal}>
                Show an example
              </button>
              {course && <button type="button" className="button button-primary" onClick={onNext}>
                Continue without an example
              </button>}
            </>
          )}
        </div>
      </>
    );
}
