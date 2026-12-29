"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import {
  COURSE_PROGRESS_KEY,
  completionDay,
  dayLabel,
  forgetCourseProgress,
  readCourseProgress,
  courseProgressReadable,
  type CourseProgress,
} from "../../lib/course/progress";
import { TOGETHER, ALONGSIDE, HARD_CASES } from "./types";
import { Certificate } from "./Certificate";
import styles from "./CoursePath.module.css";

const ageRoutes = [TOGETHER, ALONGSIDE, HARD_CASES];

const situations = [
  { label: "A “Hi Mum” text", session: "the-voice-and-the-ask", guide: "hi-mum-texts", guideTitle: "“Hi Mum” texts" },
  { label: "Someone asking for a WhatsApp code", session: "the-code-on-your-phone", guide: "whatsapp-settings", guideTitle: "WhatsApp settings" },
  { label: "A chatbot asking about me", session: "what-never-goes-in", guide: "ai-chatbots", guideTitle: "AI chatbots" },
  { label: "AI and homework", session: "ai-and-schoolwork", guide: "ai-and-schoolwork", guideTitle: "AI and schoolwork" },
];

function suggestedSession(progress: CourseProgress | null, situation?: (typeof situations)[number]) {
  const playable = COURSE_SESSIONS.filter((session) => session.href);
  return playable.find((session) => session.id === situation?.session)
    ?? playable.find((session) => !progress?.done[session.id])
    ?? playable[0];
}

/**
 * The progress path: which sessions are finished on this device. Shows completion only, never a score.
 * Reads storage after the page loads, so the first paint is the same for everyone.
 */
export function CoursePath({ clearing = "" }: { clearing?: string } = {}) {
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [checked, setChecked] = useState<"pending" | "ok" | "failed">("pending");
  const [situationId, setSituationId] = useState("");
  const [ageRoute, setAgeRoute] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    setProgress(readCourseProgress());
    setChecked(courseProgressReadable() ? "ok" : "failed");
    // Another tab marked or forgot progress: show the same thing here.
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === COURSE_PROGRESS_KEY) setProgress(readCourseProgress());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function forget() {
    if (forgetCourseProgress()) {
      setProgress(null);
      setMessage("Progress forgotten on this device.");
    } else {
      setMessage(`This browser didn't let us remove it. Clear this site's data in the browser settings.${clearing}`);
    }
  }

  const situation = situations.find((item) => item.session === situationId);
  const suggested = suggestedSession(progress, situation);
  // Fragments stay in the browser. Neither choice goes in the progress record.
  const route = ageRoutes.find((item) => item.id === ageRoute);
  const fragment = route ? `#route-${route.id}` : "";
  const finished = progress ? Object.keys(progress.done).length : 0;
  const day = progress ? completionDay(progress) : null;

  return (
    <>
      <section className={`kw-glass no-print ${styles.panel}`} aria-labelledby="start-title">
        <p className={styles.summary}>
          If anyone is in immediate danger or someone is threatening violence, call 999 now. For other urgent help, <a href="/emergency">get help now</a>. You don’t need to tell KeepWise what happened. If you call for help, tell the person who answers where help is needed and what’s happening if you can.
        </p>
        <nav className={styles.invitations} aria-label="Ways to start">
          <a href="#suggestion">Play a round together</a>
          <a href="#prediction">Parents, make a prediction</a>
          <a href="#rehearsal">Rehearse a reply</a>
        </nav>
        <h2 id="start-title" className={styles.title}>
          <label htmlFor="situation">What would you like to practise?</label>
        </h2>
        <select id="situation" className={styles.input} value={situationId} onChange={(event) => setSituationId(event.target.value)}>
          <option value="">Just practising</option>
          {situations.map((item) => <option key={item.session} value={item.session}>{item.label}</option>)}
        </select>
        <label className={styles.label} htmlFor="age-route">Age route for the youngest player</label>
        <select id="age-route" className={styles.input} value={ageRoute} onChange={(event) => setAgeRoute(event.target.value)}>
          <option value="">Choose later</option>
          {ageRoutes.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.ages}</option>)}
        </select>
        <p className={styles.hint}>
          Play with an adult you trust. If you’re worried, tell an adult you trust. If they can’t help, or the worry is about the adult with you, tell another adult you trust. Switching routes during a session takes you back to step 1 of that session. You lose the answers from this round. Finished sessions stay ticked.
        </p>
        <div aria-live="polite" aria-atomic="true">
          {situation && (
            <p className={styles.summary}>
              <a href={`/guides/${situation.guide}`}>Read the guide to {situation.guideTitle}</a>
            </p>
          )}
          {suggested?.href && (
            <>
              <h3 id="suggestion" tabIndex={-1} className={styles.label}>Suggested practice round{route && ` · ${route.name}`}</h3>
              <a className={`button button-primary ${styles.suggestion}`} href={suggested.href + fragment}>
                {progress?.done[suggested.id] ? "Play again" : "Play"} · {suggested.title}
              </a>
            </>
          )}
        </div>
      </section>
      <section className={`kw-glass no-print ${styles.panel}`} aria-labelledby="parent-title">
        <h2 id="parent-title" className={styles.title}>For parents and carers</h2>
        <h3 id="prediction" tabIndex={-1} className={styles.label}>Before the first choice</h3>
        <p className={styles.summary}>
          What do you think your child will choose in this round? Keep your guess to yourself. Let them decide first, then ask what made them choose.
        </p>
        <h3 id="rehearsal" tabIndex={-1} className={styles.label}>Swap roles after the round</h3>
        <p className={styles.summary}>
          Ask your child to read you one of the made-up messages. Say what you would do out loud. Let them ask you why, then try it the other way round.
        </p>
        <a href="#suggestion">Back to your suggested round</a>
      </section>
      <section className={`kw-glass no-print ${styles.panel}`} aria-labelledby="path-title">
        <h2 id="path-title" className={styles.title}>
          Your path
        </h2>
        <p className={styles.summary} aria-live="polite">
          {checked === "pending"
            ? "Checking for saved sessions…"
            : checked === "failed"
            ? "We couldn’t check for saved sessions. Progress may still be stored in this browser."
            : finished === 0
            ? "You haven’t marked any sessions finished in this browser yet. At the end of a session you can choose to mark it finished on this device, or keep a paper record instead."
            : `${finished} of ${COURSE_SESSIONS.length} sessions finished on this device.`}
        </p>
        <ol className={styles.path}>
          {COURSE_SESSIONS.map((session) => {
            const done = progress?.done[session.id];
            return (
              <li key={session.id} className={`${styles.stop} ${done ? styles.done : ""}`}>
                <span className={styles.number} aria-hidden="true">
                  {done ? "✓" : session.number}
                </span>
                <span className={styles.body}>
                  <span className={styles.name}>
                    <span className={styles.srOnly}>Session {session.number}: </span>
                    {session.title}
                  </span>
                  <span className={styles.status}>
                    {done ? `Finished ${dayLabel(done)}` : session.href ? "Not marked finished" : "Unavailable"}
                  </span>
                </span>
                {session.href && (
                  <a className={styles.play} href={session.href + fragment}>
                    {done ? "Play again" : "Play"}
                    <span className={styles.srOnly}> {session.title}</span>
                  </a>
                )}
              </li>
            );
          })}
        </ol>
        {finished > 0 && (
          <p className={styles.forget}>
            Kept on this device only: which sessions are finished, the day, and the age route and step you reached in an unfinished session. The phone app also keeps which session to carry on.{" "}
            <button type="button" className={styles.textButton} onClick={forget}>
              Forget progress on this device
            </button>
          </p>
        )}
        <p className={styles.forget}>
          Rather not keep anything on a device? <Link href="/course/record" prefetch={false}>Print a paper record</Link> and tick sessions off by hand.
        </p>
        <p className={styles.forget} role="status">
          {message}
        </p>
      </section>
      {day && <Certificate day={day} />}
    </>
  );
}
