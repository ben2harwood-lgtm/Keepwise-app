"use client";

import { useEffect, useState } from "react";
import { COURSE_PROGRESS_KEY, readCourseProgress } from "@/lib/course/progress";
import { COURSE_SESSIONS, COURSE_TITLE } from "@/lib/course/sessions";

type Item = { title: string; href: string };
type Session = Item & { number: number; id: string; duration: string | null };
type Props = { sessions: Session[]; guides: Item[]; research: Item[]; memberCourses: boolean };
const choices = ["Courses", "Guides", "Research"] as const;

export function Learn({ sessions, guides, research, memberCourses }: Props) {
  const available = sessions.length > 0 || memberCourses;
  const [choice, select] = useState<typeof choices[number]>(available ? "Courses" : "Guides");
  const items = choice === "Guides" ? guides : research;
  return (
    <>
      <div className="app-glass learn-switch" role="group" aria-label="What to learn">
        {choices.map(label => (
          <button key={label} type="button" aria-pressed={label === choice}
            disabled={label === "Courses" && !available} onClick={() => select(label)}>{label}</button>
        ))}
      </div>
      {choice === "Courses" ? (
        <>
          {sessions.length > 0 && <Course sessions={sessions} />}
          {memberCourses && <a className="app-glass learn-row" href="/library/courses">Member courses <span aria-hidden="true">→</span></a>}
        </>
      ) : (
        <ul className="app-glass learn-list" aria-label={choice}>
          {items.map(({ href, title }) => (
            <li key={href}><a className="learn-row" href={href}>{title}<span aria-hidden="true">›</span></a></li>
          ))}
        </ul>
      )}
    </>
  );
}

export function Course({ sessions }: { sessions: Session[] }) {
  const [done, setDone] = useState<Record<string, string>>({});
  useEffect(() => {
    const refresh = () => setDone(readCourseProgress()?.done ?? {});
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === COURSE_PROGRESS_KEY) refresh();
    };
    refresh();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const next = sessions.find(s => !done[s.id]);
  const completed = sessions.filter(s => done[s.id]).length;
  return (
    <>
      {/* One link, on the title, that covers the whole card: VoiceOver finds one full-size button, not a small one per line. */}
      <div className="learn-course">
        <strong>{next ? `${completed ? "Continue" : "Start"} · session ${next.number} of ${COURSE_SESSIONS.length}` : "Completed"}</strong>
        <span>{COURSE_TITLE}</span>
        <h2><a href={next?.href ?? "/course"}>{next?.title ?? "Course record"}</a></h2>
        <progress aria-label="Sessions completed" value={completed} max={sessions.length} />
        <div>
          {next?.duration && <span>About {next.duration} left</span>}
          <span className="app-brass" aria-hidden="true">{!next ? "Review" : completed ? "Resume" : "Start"} →</span>
        </div>
      </div>
      <ol className="app-glass learn-list" aria-label="Sessions">
        {sessions.map(s => (
          <li key={s.id}>
            <a className="learn-row" href={s.href}>
              <b className={done[s.id] ? "learn-done" : undefined}>{s.number}</b>
              {s.title}
              <small>{done[s.id] ? "Done" : s.duration}</small>
            </a>
          </li>
        ))}
      </ol>
    </>
  );
}
