"use client";
import { memberButton } from "../lib/member/ui";
import React, { useEffect, useState } from "react";
import type { Course, MemberSchema } from "../lib/member/types";
import { useMember } from "../lib/member/browser";
import type { MemberState } from "../lib/member/state";
import { formatDay } from "../lib/first-phone/assemble";
import { todayLocal } from "../lib/first-phone/progress";

/** "#lesson-3" names the third lesson (library search links to lessons this way). Anything else names none. */
export function lessonFromHash(hash: string, count: number): number | null {
  const match = /^#lesson-([1-9]\d{0,2})$/.exec(hash);
  const lesson = match ? Number(match[1]) : 0;
  return lesson >= 1 && lesson <= count ? lesson - 1 : null;
}

/**
 * Open a lesson and keep its place in the address (#lesson-3, the form library search already links with), so a
 * reload opens the same lesson. Replaces the address rather than adding to the history; nothing is stored.
 */
export function openLesson(index: number, setIndex: (index: number) => void) {
  setIndex(index);
  try { window.history.replaceState(window.history.state, "", `#lesson-${index + 1}`); } catch { /* The place is only lost on reload. */ }
}

export function MemberCourse({ course, schema, toolHref }: { course: Course; schema: MemberSchema; toolHref: string | null }) {
  const [index, setLesson] = useState(0);
  const setIndex = (next: number) => openLesson(next, setLesson);
  const { state, ready, update, message } = useMember(schema);
  useEffect(() => {
    const open = () => {
      const lesson = lessonFromHash(window.location.hash, course.lessons.length);
      if (lesson !== null) setLesson(lesson);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [course.lessons.length]);
  return <MemberCourseView course={course} toolHref={toolHref} index={index} setIndex={setIndex} state={state} ready={ready} update={update} message={message} />;
}
export function MemberCourseView({ course, toolHref, index, setIndex, state, ready, update, message }: {
  course: Course; toolHref: string | null; index: number; setIndex: (index: number) => void; state: MemberState;
  ready: boolean; update: (change: (current: MemberState) => MemberState) => void; message: string;
}) {
  const lesson = course.lessons[index];
  const key = `${course.id}:${index}`;
  const day = state.lessons[key];
  return <>
    <p>{course.summary}</p>
    <p>Prepared 12 November 2026. Follow the provider’s current instructions if a menu differs.</p>
    <nav aria-label="Course lessons" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", margin: "1rem 0" }}>
      {course.lessons.map((item, i) => <button key={item.title} type="button" style={memberButton} className="button button-secondary" aria-current={index === i ? "step" : undefined}
        onClick={() => setIndex(i)}>{i + 1}. {item.title}</button>)}
    </nav>
    <article aria-live="polite">
      <p>Lesson {index + 1} of {course.lessons.length}</p>
      <h2>{lesson.title}</h2>
      <h3>Understand</h3>{lesson.understand.map((text) => <p key={text}>{text}</p>)}
      <h3>Do</h3><ul>{lesson.do.map((text) => <li key={text}>{text}</li>)}</ul>
      <h3>Your output</h3><p>{lesson.output}</p>
      <label style={{ display: "block", padding: "1rem 0" }}><input type="checkbox" checked={Boolean(day)} disabled={!ready}
        onChange={(event) => {
          const checked = event.target.checked;
          update((current) => {
            const lessons = { ...current.lessons };
            if (checked) lessons[key] = todayLocal(); else delete lessons[key];
            return { ...current, lessons };
          });
        }} /> {day ? `Marked complete by you on ${day}` : "Mark this lesson complete"}</label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1rem" }}>
        <button type="button" style={memberButton} className="button button-secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous lesson</button>
        <button type="button" style={memberButton} className="button button-secondary" disabled={index === course.lessons.length - 1} onClick={() => setIndex(index + 1)}>Next lesson</button>
      </div>
    </article>
    <p role="status">{message}</p>
    <p>{toolHref && <><a href={toolHref}>Open the linked tool</a> · </>}<a href="/library/household#keep-a-copy">Download or restore your choices</a></p>
    {course.sources.length > 0 && <><h2>Sources</h2><ul>{course.sources.map((source) => <li key={source.url}>
      <a href={source.url} rel="noreferrer">{source.title}</a>, {source.publisher}{source.date && <>, <time dateTime={source.date}>{formatDay(source.date)}</time></>}
    </li>)}</ul></>}
    {course.guides.length > 0 && <><h2>Related topics</h2><ul>{course.guides.map((guide) => <li key={guide.href}>
      <a href={guide.href}>{guide.title}</a>
    </li>)}</ul></>}
  </>;
}
