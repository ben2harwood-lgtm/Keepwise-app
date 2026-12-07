import { describe, expect, it } from "vitest";
import { COURSE_SESSIONS } from "../../lib/course/sessions";
import {
  EMPTY_COURSE_PROGRESS,
  completionDay,
  dayLabel,
  isCourseComplete,
  localDay,
  markSessionDone,
  parseCourseProgress,
} from "../../lib/course/progress";
import { certificateText } from "../../components/course/Certificate";

describe("course progress (device only)", () => {
  it("keeps only known sessions and real days", () => {
    const raw = JSON.stringify({ version: 1, done: { "the-voice-and-the-ask": "2026-12-07", nope: "2026-12-07", "what-never-goes-in": "x", names: "Sam" } });
    expect(parseCourseProgress(raw)).toEqual({ version: 1, done: { "the-voice-and-the-ask": "2026-12-07" } });
  });

  it("treats anything unreadable as nothing", () => {
    expect(parseCourseProgress("{")).toEqual(EMPTY_COURSE_PROGRESS);
    expect(parseCourseProgress(JSON.stringify({ version: 2, done: {} }))).toEqual(EMPTY_COURSE_PROGRESS);
    expect(parseCourseProgress(null)).toEqual(EMPTY_COURSE_PROGRESS);
  });

  it("stores the session and the day, nothing else, and keeps the first day", () => {
    const once = markSessionDone(EMPTY_COURSE_PROGRESS, "the-voice-and-the-ask", "2026-12-07");
    const again = markSessionDone(once, "the-voice-and-the-ask", "2026-12-09");
    expect(again).toEqual({ version: 1, done: { "the-voice-and-the-ask": "2026-12-07" } });
    expect(Object.keys(JSON.parse(JSON.stringify(again)))).toEqual(["version", "done"]);
  });

  it("is complete only when all ten are finished, dated by the last one", () => {
    let p = EMPTY_COURSE_PROGRESS;
    COURSE_SESSIONS.slice(0, 9).forEach((s, i) => (p = markSessionDone(p, s.id, `2027-02-0${i + 1}`)));
    expect(isCourseComplete(p)).toBe(false);
    expect(completionDay(p)).toBeNull();
    p = markSessionDone(p, COURSE_SESSIONS[9].id, "2027-02-20");
    expect(completionDay(p)).toBe("2027-02-20");
  });

  it("formats days without a time zone shift", () => {
    expect(localDay(new Date(2026, 11, 7, 23, 30))).toBe("2026-12-07");
    expect(dayLabel("2026-12-07")).toBe("7 December 2026");
  });

  it("certificate records completion only", () => {
    const text = certificateText("Sam and Alex", "2027-02-20");
    expect(text).toContain("completed \"AI, Fakes & What to Trust\" together");
    expect(text).toContain("It records completion, not a score or a measured skill.");
    expect(text).not.toMatch(/certified|expert|AI-ready|%|score of/i);
  });
});
