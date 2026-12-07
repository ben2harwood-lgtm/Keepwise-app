"use client";

import React, { useEffect, useState } from "react";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import {
  COURSE_PROGRESS_KEY,
  completionDay,
  dayLabel,
  forgetCourseProgress,
  readCourseProgress,
  type CourseProgress,
} from "../../lib/course/progress";
import { Certificate } from "./Certificate";
import styles from "./CoursePath.module.css";

/**
 * The progress path: which sessions are finished on this device. Shows completion only, never a score.
 * Reads storage after the page loads, so the first paint is the same for everyone.
 */
export function CoursePath() {
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setProgress(readCourseProgress());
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
      setMessage("This browser didn't let us remove it. Clear this site's data in the browser settings.");
    }
  }

  const finished = progress ? Object.keys(progress.done).length : 0;
  const day = progress ? completionDay(progress) : null;

  return (
    <>
      <section className={`kw-glass no-print ${styles.panel}`} aria-labelledby="path-title">
        <h2 id="path-title" className={styles.title}>
          Your path
        </h2>
        <p className={styles.summary} aria-live="polite">
          {finished === 0
            ? "Nothing is kept yet. At the end of a session you can choose to mark it finished on this device, or keep a paper record instead."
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
                    {done ? `Finished ${dayLabel(done)}` : session.number === 1 ? "Free sample" : session.href ? "Ready to play" : "Planned for February"}
                  </span>
                </span>
                {session.href && (
                  <a className={styles.play} href={session.href}>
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
            Kept in this browser only: which sessions are finished, and the day.{" "}
            <button type="button" className={styles.textButton} onClick={forget}>
              Forget progress on this device
            </button>
          </p>
        )}
        <p className={styles.forget}>
          Rather not keep anything on a device? <a href="/course/record">Print a paper record</a> and tick sessions off by hand.
        </p>
        <p className={styles.forget} role="status">
          {message}
        </p>
      </section>
      {day && <Certificate day={day} />}
    </>
  );
}
