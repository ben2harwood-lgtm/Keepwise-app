"use client";

import Link from "next/link";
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
            Saved in this browser: session {session.number} finished on {dayLabel(state.day)}.{" "}
            <Link href="/course">See your progress</Link>
          </p>
        ) : state.kind === "failed" ? (
          <p className={styles.text}>
            We couldn&apos;t save this session in this browser. You can mark it on your paper record.
          </p>
        ) : (
          <p className={styles.text}>
            This keeps in this browser that session {session.number} is finished, and the day. From then on, it also keeps the age route you chose and the step you reached in an unfinished session, so you can carry on. No names or answers, and nothing is sent to us. Anyone who uses this browser could see it, and you can forget it on the course page.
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
