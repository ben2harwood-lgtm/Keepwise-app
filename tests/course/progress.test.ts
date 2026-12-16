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
    const text = certificateText("2027-02-20");
    expect(text).toBe(
      "Our family marked all ten sessions of \"AI, Fakes & What to Trust\" finished on 20 February 2027. It records completion, not a score or a measured skill.",
    );
    expect(text).toContain("It records completion, not a score or a measured skill.");
    expect(text).not.toMatch(/certified|expert|AI-ready|%|score of/i);
  });
});

describe("course progress in the browser", () => {
  const g = globalThis as unknown as { window?: unknown };
  function fakeStorage(opts: { refuse?: boolean } = {}) {
    const data = new Map<string, string>();
    g.window = {
      localStorage: {
        getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
        setItem: (k: string, v: string) => {
          if (opts.refuse) throw new Error("QuotaExceededError");
          data.set(k, v);
        },
        removeItem: (k: string) => {
          if (opts.refuse) throw new Error("SecurityError");
          data.delete(k);
        },
      },
    };
    return data;
  }

  it("writes only the course key, and forgets it", async () => {
    const { writeCourseProgress, readCourseProgress, forgetCourseProgress, COURSE_PROGRESS_KEY } = await import("../../lib/course/progress");
    const data = fakeStorage();
    expect(readCourseProgress()).toBeNull();
    expect(writeCourseProgress({ version: 1, done: { "the-voice-and-the-ask": "2026-12-07" } })).toBe(true);
    expect([...data.keys()]).toEqual([COURSE_PROGRESS_KEY]);
    expect(readCourseProgress()?.done).toEqual({ "the-voice-and-the-ask": "2026-12-07" });
    expect(forgetCourseProgress()).toBe(true);
    expect(data.size).toBe(0);
  });

  it("reports a refusal instead of claiming it saved or forgot", async () => {
    const { writeCourseProgress, forgetCourseProgress } = await import("../../lib/course/progress");
    fakeStorage({ refuse: true });
    expect(writeCourseProgress({ version: 1, done: { "the-voice-and-the-ask": "2026-12-07" } })).toBe(false);
    expect(forgetCourseProgress()).toBe(true); // nothing was there, so nothing is left
  });

  it("forget reports failure when the key can't be removed", async () => {
    const { forgetCourseProgress, COURSE_PROGRESS_KEY } = await import("../../lib/course/progress");
    const data = fakeStorage({ refuse: true });
    data.set(COURSE_PROGRESS_KEY, "{}");
    expect(forgetCourseProgress()).toBe(false);
    delete g.window;
  });
});

describe("return message progress", () => {
  const [first, second, third, fourth, fifth, sixth, seventh, eighth, ninth, last] = COURSE_SESSIONS;
  const day = "2026-12-07";

  it("keeps just one case number for eligible finished sessions and preserves first days", () => {
    const done = Object.fromEntries([first, second, third, fourth, fifth, sixth, seventh, last].map(({ id }) => [id, day]));
    const saved = parseCourseProgress(JSON.stringify({
      version: 2, done, answers: ["private"],
      cases: {
        [first.id]: 1, [second.id]: 2, [third.id]: 3, [fourth.id]: 0, [fifth.id]: 4,
        [sixth.id]: 1.5, [seventh.id]: "2", [eighth.id]: 1, [last.id]: 2, unknown: 3,
      },
    }));
    const cases = { [second.id]: 2, [third.id]: 3 };
    expect(saved).toEqual({ version: 2, done, cases });
    expect(markSessionDone(saved, ninth.id, day)).toEqual({ version: 2, done: { ...done, [ninth.id]: day }, cases });
    expect(markSessionDone(saved, second.id, "2026-12-09")).toEqual(saved);
  });

  it("recovers the completion day without accepting invalid case data", () => {
    const done = { [second.id]: day };
    for (const cases of [null, [], "bad", { [second.id]: -1 }]) {
      expect(parseCourseProgress(JSON.stringify({ version: 2, done, cases })).done).toEqual(done);
    }
    expect(parseCourseProgress(JSON.stringify({ version: 1, done, cases: { [second.id]: 3 } }))).toEqual({ version: 1, done });
  });
});
