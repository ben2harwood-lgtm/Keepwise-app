"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { Lesson } from "../../../contracts/lesson";
import { memberButton } from "../../../lib/member/ui";
import { canBookmark, lessonBookmarkKey, lessonSections, previewLessonToolId, readLessonBookmark, type lessonsForPreview } from "./records";

type Format = ReturnType<typeof lessonsForPreview>[number];
type Session = { lesson: Lesson; step: number; stage: "reading" | "paused" | "ended" };

export function LessonPlayer({ formats, tool }: {
  formats: readonly Format[];
  tool?: { id: string; title: string };
}) {
  const [session, setSession] = useState<Session>();
  const [ready, setReady] = useState(false);
  const [online, setOnline] = useState(true);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const headingId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);

  useEffect(() => {
    function updateConnection() { setOnline(navigator.onLine); }
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    const adult = formats.find(({ variant }) => variant === "adult")?.lesson;
    try {
      const raw = window.sessionStorage.getItem(lessonBookmarkKey);
      const step = adult ? readLessonBookmark(raw, adult.content) : null;
      if (step !== null && adult) {
        focusHeading.current = true;
        setSession({ lesson: adult, step, stage: "reading" });
      } else if (raw !== null) {
        window.sessionStorage.removeItem(lessonBookmarkKey);
      }
    } catch {
      setStorageAvailable(false);
    }
    setReady(true);
  }, [formats]);

  useEffect(() => {
    if (!ready || !focusHeading.current) return;
    focusHeading.current = false;
    heading.current?.focus();
  }, [ready, session]);

  function change(next?: Session) {
    try {
      if (next && next.stage !== "ended" && canBookmark(next.lesson.content)) {
        const { id, version } = next.lesson.content;
        window.sessionStorage.setItem(lessonBookmarkKey, JSON.stringify({ content: { id, version }, step: next.step }));
      } else {
        window.sessionStorage.removeItem(lessonBookmarkKey);
      }
    } catch {
      setStorageAvailable(false);
    }
    focusHeading.current = true;
    setSession(next);
  }

  if (!session) return <>
    <h2 tabIndex={-1} ref={heading}>Choose how to read</h2>
    <p>Choose a version of this fictional lesson. Each version is in UK English.</p>
    <ul style={{ display: "grid", gap: "0.5rem", paddingLeft: "1.25rem" }}>
      {formats.map(({ variant, label, lesson }) => <li key={variant}>
        <button type="button" style={memberButton} className="button button-secondary" disabled={!ready || !lesson}
          onClick={() => lesson && change({ lesson, step: 0, stage: "reading" })}>{label}</button>
        {!lesson && <span> This version is unavailable.</span>}
      </li>)}
    </ul>
  </>;

  const { lesson, step, stage } = session;
  const label = formats.find(({ variant }) => variant === lesson.content.variant)?.label;
  const title = stage === "paused" ? "Lesson paused" : stage === "ended" ? "End of lesson" : lessonSections[step];
  const linkedTool = tool?.id === previewLessonToolId && tool.id === lesson.actionId && canBookmark(lesson.content) ? tool : undefined;

  return <article lang={lesson.content.locale} aria-labelledby={headingId}>
    <h2>{lesson.content.title}</h2>
    <p>{label} · UK English</p>
    <h3 id={headingId} tabIndex={-1} ref={heading}>{title}</h3>

    {stage === "reading" && <>
      {step === 0 && lesson.understand.map((line) => <p key={line}>{line}</p>)}
      {step === 1 && <>
        <ul>{lesson.do.map((line) => <li key={line}>{line}</li>)}</ul>
        <p>{lesson.activity}</p>
        <details><summary>Read an example and feedback</summary>
          {lesson.examples.map(({ example, feedback }) => <div key={example}><p>{example}</p><p>{feedback}</p></div>)}
        </details>
      </>}
      {step === 2 && <>
        <p>{lesson.feedback}</p><p>{lesson.output}</p>
        {linkedTool && online && <p><a href={`/library/tools/${previewLessonToolId}`}>Open {linkedTool.title}</a>. Use your browser’s Back button to return to this lesson.</p>}
        {lesson.actionId && (!linkedTool || !online) &&
          <p role="status">{online ? "The linked tool is unavailable in this preview." : "You’re offline. You can finish the example here and open the tool when you reconnect."}</p>}
      </>}
      <details><summary>Lesson transcript</summary><p>{lesson.transcript}</p></details>
      <details><summary>Text for printing</summary><p style={{ whiteSpace: "pre-wrap" }}>{lesson.print}</p></details>
    </>}

    {stage === "paused" && <p role="status">{canBookmark(lesson.content) && storageAvailable
      ? "You can resume in this browser tab."
      : "Keep this page open to resume here."}</p>}
    {stage === "ended" && <p>{lesson.content.completionMeaning}</p>}
    {stage === "reading" && canBookmark(lesson.content) && !storageAvailable &&
      <p role="status">This browser can resume only while the page stays open.</p>}

    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "1rem" }}>
      {stage === "reading" && <>
        {step > 0 && <button type="button" style={memberButton} className="button button-secondary"
          onClick={() => change({ ...session, step: step - 1 })}>Previous section</button>}
        {step < lessonSections.length - 1 ? <>
          <button type="button" style={memberButton} className="button"
            onClick={() => change({ ...session, step: step + 1 })}>Continue</button>
          <button type="button" style={memberButton} className="button button-secondary"
            onClick={() => change({ ...session, step: step + 1 })}>Skip this section</button>
        </> : <button type="button" style={memberButton} className="button"
          onClick={() => change({ ...session, stage: "ended" })}>Finish lesson</button>}
        <button type="button" style={memberButton} className="button button-secondary"
          onClick={() => change({ ...session, stage: "paused" })}>Pause lesson</button>
      </>}
      {stage === "paused" && <button type="button" style={memberButton} className="button"
        onClick={() => change({ ...session, stage: "reading" })}>Resume lesson</button>}
      {stage !== "reading" && <button type="button" style={memberButton} className="button button-secondary"
        onClick={() => change({ ...session, step: 0, stage: "reading" })}>Start again</button>}
      <button type="button" style={memberButton} className="button button-secondary"
        onClick={() => change()}>{stage === "ended" ? "Choose another version" : "Exit lesson"}</button>
    </div>
  </article>;
}
