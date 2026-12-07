"use client";

import React, { useEffect, useState } from "react";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import { dayLabel, localDay, markSessionDone, readCourseProgress, writeCourseProgress } from "../../lib/course/progress";
import styles from "./SessionPlayer.module.css";

/**
 * Opt-in progress for one session. Nothing is written until the family presses the button, and the page says
 * "saved" only after the browser has kept it. What is kept: the session and the day. Nothing else.
 */
export function TrackSession({ sessionId }: { sessionId: string }) {
  const session = COURSE_SESSIONS.find((s) => s.id === sessionId);
  const [state, setState] = useState<{ kind: "idle" } | { kind: "saved"; day: string } | { kind: "failed" }>({ kind: "idle" });
  // If progress is forgotten in another tab, don't keep showing "Saved" here.
  useEffect(() => {
    const sync = () => {
      setState((current) => (current.kind === "saved" && !readCourseProgress()?.done[sessionId] ? { kind: "idle" } : current));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [sessionId]);

  if (!session) return null;

  function save() {
    const current = readCourseProgress() ?? { version: 1 as const, done: {} };
    const next = markSessionDone(current, sessionId, localDay(new Date()));
    const day = next.done[sessionId];
    setState(day && writeCourseProgress(next) ? { kind: "saved", day } : { kind: "failed" });
  }

  return (
    <div className={styles.track}>
      <h3 className={styles.trackTitle}>Keep track of the course?</h3>
      <div aria-live="polite">
        {state.kind === "saved" ? (
          <p className={styles.text}>
            Saved on this device: session {session.number} finished on {dayLabel(state.day)}.{" "}
            <a href="/course">See your progress</a>
          </p>
        ) : state.kind === "failed" ? (
          <p className={styles.text}>
            This browser didn&apos;t let us keep it, so nothing was saved. Your callback card on paper is what counts.
          </p>
        ) : (
          <p className={styles.text}>
            This keeps one thing in this browser: that session {session.number} is finished, and the day. No names or
            answers, and nothing is sent to us. Anyone who uses this browser could see it, and you can forget it on the
            course page.
          </p>
        )}
      </div>
      {state.kind === "idle" && (
        <button type="button" className="button button-secondary" onClick={save}>
          Mark session {session.number} finished on this device
        </button>
      )}
    </div>
  );
}
