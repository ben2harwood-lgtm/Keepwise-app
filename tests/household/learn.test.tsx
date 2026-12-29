import React from "react";
import { readFileSync, readdirSync } from "node:fs";
import { build } from "esbuild";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Glance, shownTiles } from "../../components/household/HouseholdGlance";
import { LearnRow } from "../../components/household/LearnRow";
import { LESSON_REASONS, NextLessonCard } from "../../components/household/NextLesson";
import { LookCloser } from "../../components/academy/LookCloser";
import { nextLesson } from "../../lib/academy/next-lesson";
import { COURSE_RULES, courseFallback } from "../../lib/academy/course-fallback";
import { fallbackTitles, openLessonTitles } from "../../lib/academy/course-titles";
import { CARDS, CARD_TRACKS, cardTracks, cardsFor } from "../../lib/academy/look-closer";
import { ROUND_SIZE, roundFrom, shuffle } from "../../lib/academy/look-closer-deal";
import { EMPTY_ACADEMY, markActivity } from "../../lib/academy/progress";
import { TRACKS, trackSummary } from "../../lib/academy/tracks";
import { DUE_SHOWN, dueThisWeek } from "../../lib/household/due";
import { allActions, buildPlan, CHECK_IN_DAYS } from "../../lib/household/plan";
import { addDays, markDone, setLater, startMap, updatePerson } from "../../lib/household/state";
import { claims } from "../../content/claims/register.json";
import { groupRowState, OPEN_GROUPS } from "../helpers/switch-state";

// The academy closed: LAUNCH_ALL opens it where a case needs it.
vi.mock("../../lib/academy/open.mjs", () => ({ ACADEMY_OPEN: [], academyOpens: () => false }));

const day = "2026-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&quot;|“|”/g, '"').replace(/\s+/g, " ");
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day), "p3", { devices: ["iphone"] });
const banned = /\b(safe|safer|protected|guarantee\w*|detect\w*|expert reviewed|accredited|number one)\b/i;

const LESSONS = TRACKS.map(trackSummary);

describe("suggested next lesson", () => {
  it("picks one lesson for a child's band, led by an open plan step's programme", () => {
    const map = family();
    const pick = nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY, LESSONS);
    expect(pick?.track.id).toBe("11-12");
    expect(pick?.activity.id).toBe("who-sees-where");
    expect(pick?.reason).toBe("programme");
    expect(pick?.href).toBe("/library/academy/11-12/who-sees-where");
  });

  it("falls back to devices, then the band, and skips what this browser marked done", () => {
    let map = family();
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    const actions = buildPlan(map, day).actions;
    expect(nextLesson(map, actions, EMPTY_ACADEMY, LESSONS)?.reason).toBe("device");
    let progress = EMPTY_ACADEMY;
    for (const a of TRACKS[1].activities) progress = markActivity(progress, `11-12/${a.id}`, true, day);
    const adults = nextLesson(map, actions, progress, LESSONS);
    expect(adults?.track.id).toBe("adults");
    const plain = updatePerson(family(), "p3", { devices: [] });
    const band = nextLesson(plain, buildPlan(plain, day).actions, markActivity(EMPTY_ACADEMY, "11-12/first-group-chat", true, day), LESSONS);
    expect(band?.track.id).toBe("11-12");
    expect(band?.reason).toBe("started");
  });

  it("offers the adults' track to a household without children, and nothing when the academy is off", () => {
    const map = startMap({ adults: [], children: [], older: ["grandparent"] }, day);
    const pick = nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY, LESSONS);
    expect(pick?.track.id).toBe("adults");
    expect(pick?.activity.id).toBe("help-without-taking-over");
    expect(nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY, LESSONS, () => false)).toBeNull();
    let all = EMPTY_ACADEMY;
    for (const t of TRACKS) for (const a of t.activities) all = markActivity(all, `${t.id}/${a.id}`, true, day);
    expect(nextLesson(family(), buildPlan(family(), day).actions, all, LESSONS)).toBeNull();
  });

  it("gives fixed reasons that name nobody", () => {
    for (const reason of Object.values(LESSON_REASONS)) {
      expect(reason).not.toMatch(banned);
      expect(reason).not.toMatch(/Child \d|Partner|Grandparent|\bYou\b/);
    }
  });
});

describe("what's due this week", () => {
  it("lists review days and returning steps inside seven days, soonest first, then the check-in", () => {
    let map = family();
    const [first, second, third] = allActions(map);
    map = markDone(map, first.key, first.v, addDays(day, -first.review + 3));
    map = setLater(map, second.key, addDays(day, 2));
    map = setLater(map, third.key, addDays(day, 20));
    const due = dueThisWeek(map, buildPlan(map, day), day);
    expect(due.items.map(i => [i.key, i.kind, i.day])).toEqual([
      [second.key, "returns", addDays(day, 2)],
      [first.key, "recheck", addDays(day, 3)],
    ]);
    expect(due.checkIn).toEqual({ day: addDays(day, CHECK_IN_DAYS), due: false });
  });

  it("marks a passed review day as due now and leaves never-done steps to This week", () => {
    let map = family();
    const [first] = allActions(map);
    map = markDone(map, first.key, first.v, addDays(day, -first.review - 1));
    const due = dueThisWeek(map, buildPlan(map, day), day);
    expect(due.items).toEqual([{ key: first.key, title: first.title, day: addDays(day, -1), kind: "now" }]);
  });
});

const W3_LEARN = "dashboard,times,w3-due,w3-lesson,w3-look-closer,calendar-words,lesson-words";

describe("dashboard row (w3-due and w3-lesson)", () => {
  beforeEach(() => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("stays closed until the group is approved", () => {
    const map = family();
    const html = renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />);
    expect(html).not.toMatch(/What’s due this week|Suggested next lesson|look-closer/);
    const rows = claims.filter(c => c.owner === "KW-352/w3-learn");
    for (const row of rows) expect(text(html)).not.toContain(text(row.wording));
  });

  it("shows the week's dates with calendar buttons, and leaves the lesson to the top of Learn", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", W3_LEARN);
    let map = family();
    for (const a of allActions(map).slice(0, DUE_SHOWN + 2)) map = setLater(map, a.key, addDays(day, 1));
    const plan = buildPlan(map, day);
    const closed = text(renderToStaticMarkup(<LearnRow map={map} plan={plan} today={day} academy={EMPTY_ACADEMY} />));
    expect(closed).toContain("What's due this week");
    expect(closed).toContain("Back on your list 12 Dec");
    expect(closed).toContain("2 more in your household plan");
    expect(closed).toContain("Add recheck date to calendar");
    // The check-in has its own card on Today: it is never listed here as well.
    expect(closed).not.toMatch(/Family check-in|Add review date to calendar/);
    expect(closed).not.toMatch(banned);
    // Ben's approved picture has no lesson card on Today: it sits at the top of Learn (/library/courses) instead.
    expect(closed).not.toContain("Suggested next lesson");
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).not.toContain("Suggested next lesson");
  });

  it("puts the lesson card at the top of Learn: a parent course while the academy is closed, opening at that lesson", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", W3_LEARN);
    const map = family();
    const card = (done: Record<string, string> = {}) => renderToStaticMarkup(<NextLessonCard map={map} today={day} academy={EMPTY_ACADEMY} done={done} titles={fallbackTitles()} lessons={openLessonTitles()} />);
    expect(text(card())).toContain("Suggested next lesson Make the first-week plan Their First Phone");
    expect(text(card())).toContain(LESSON_REASONS.device);
    expect(card()).toContain('href="/library/courses/their-first-phone#lesson-1"');
    expect(text(card())).not.toMatch(/academy/i);
    expect(text(card())).not.toMatch(banned);
    // The card names lesson 2, and opens lesson 2.
    const later = card({ "their-first-phone:0": day });
    expect(text(later)).toContain("Suggested next lesson Try the set-up together Their First Phone");
    expect(later).toContain('href="/library/courses/their-first-phone#lesson-2"');
    expect(text(later)).toContain(text(LESSON_REASONS.started));
    vi.stubEnv("LAUNCH_ALL", "1");
    const open = text(card());
    expect(open).toContain("Suggested next lesson Who sees where you are Ages 11 to 12 · about 9 min");
    expect(open).toContain(LESSON_REASONS.programme);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-due,w3-look-closer");
    expect(card()).toBe("");
  });

  it("hides What's due this week completely when nothing is due, and opens each part on its own switch", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", W3_LEARN);
    const map = family();
    const plan = buildPlan(map, day);
    const page = text(renderToStaticMarkup(<LearnRow map={map} plan={plan} today={day} academy={EMPTY_ACADEMY} />));
    expect(page).not.toMatch(/What's due this week|Coming up|Family check-in|No rechecks|Suggested next lesson/);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-due");
    expect(renderToStaticMarkup(<LearnRow map={map} plan={plan} today={day} academy={EMPTY_ACADEMY} />)).toBe("");
    let soon = map;
    for (const a of allActions(map).slice(0, 1)) soon = setLater(soon, a.key, addDays(day, 2));
    const due = text(renderToStaticMarkup(<LearnRow map={soon} plan={buildPlan(soon, day)} today={day} academy={EMPTY_ACADEMY} />));
    expect(due).toContain("What's due this week");
    expect(due).not.toContain("Suggested next lesson");
  });

  it("lets Look closer take a free tile, never the Guides tile's place", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", W3_LEARN);
    const titles = (open: (t: { title: string }) => boolean) => shownTiles(open).map((t) => t.title);
    expect(titles(() => true)).toEqual(["Family code word", "Learning", "Guides"]);
    expect(titles((t) => t.title !== "Learning")).toEqual(["Family code word", "Look closer", "Guides"]);
    expect(titles((t) => t.title !== "Research")).toContain("Guides");
  });
});

describe("look closer rounds", () => {
  it("reuses only the academy's Spot the fakes choice steps", () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(ROUND_SIZE * 3);
    for (const card of CARDS) {
      const activity = TRACKS.find(t => t.id === card.track)!.activities.find(a => a.id === card.activity)!;
      expect(activity.pillar).toBe("spot");
      expect(activity.practice).toContain(card.step);
      expect(card.step.options.some(o => o.outcome === "next")).toBe(true);
      expect(card.step.lead ?? "").not.toMatch(/last activity/);
    }
    expect(CARD_TRACKS.map(t => t.id)).not.toContain("adults");
    expect(cardsFor("17-18").every(c => c.track === "17-18")).toBe(true);
  });

  it("deals repeatable rounds that wrap round the deck", () => {
    const deck = shuffle([1, 2, 3, 4, 5], () => 0.5);
    expect([...deck].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(roundFrom([1, 2, 3, 4], 3)).toEqual([4, 1, 2]);
    expect(roundFrom([1, 2], 0)).toEqual([1, 2]);
    expect(roundFrom([], 0)).toEqual([]);
  });

  it("frames the practice as slowing down and checking the source, and stores nothing", () => {
    const html = text(renderToStaticMarkup(<LookCloser tracks={cardTracks(TRACKS)} />));
    // Cards belong to one age group, so none is dealt until an age is picked.
    expect(html).not.toContain("Card 1 of");
    expect(html).not.toContain("All ages");
    for (const track of CARD_TRACKS) {
      expect(html).toContain(track.name);
      expect(cardsFor(track.id).every(card => card.track === track.id)).toBe(true);
    }
    const page = readFileSync("app/library/academy/look-closer/page.tsx", "utf8");
    expect(page).toContain("approved(\"w3-look-closer\")");
    expect(page).toContain("check where it came from");
    expect(page + html).not.toMatch(banned);
    const source = readFileSync("components/academy/LookCloser.tsx", "utf8");
    expect(source).not.toMatch(/localStorage|sessionStorage|fetch\(|useMember/);
  });
});

describe("w3-learn claims", () => {
  it("are contiguous from CLM-7600, in register order, approved only by Ben after their review", () => {
    const rows = claims.filter(c => c.owner === "KW-352/w3-learn");
    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row, i) => {
      expect(row.id).toBe("CLM-" + (7600 + i));
      // 22 Dec: Ben approved CLM-7602, 7603 and 7615 after their age-group review (docs/reviews/w3-learn-lines.md).
      if (["CLM-7602", "CLM-7603", "CLM-7615"].includes(row.id)) expect(row).toMatchObject({ status: "approved", approvedBy: "Ben", editor: "Ben" });
      // 22 Dec: the "nothing comes back" line was withdrawn; the list hides instead.
      else if (row.id === "CLM-7601") expect(row.status).toBe("withdrawn");
      // 26 Dec: four reasons replaced by lesson-words (Astra B04 J04-16 to J04-19).
      else if (["CLM-7604", "CLM-7605", "CLM-7606", "CLM-7608"].includes(row.id)) expect(row.status).toBe("withdrawn");
      // The rest wait while their group (w3-due, w3-lesson, w3-look-closer) is closed, and are approved, named and dated once it opens.
      else expect(groupRowState(row as never, row.id === "CLM-7600" ? "w3-due" : row.id === "CLM-7607" ? "w3-lesson" : "w3-look-closer"), row.id).toBe(true);
    });
  });
});

describe("parent course fallback", () => {
  const T = fallbackTitles();
  const courses = JSON.parse(readFileSync("lib/member/data/courses.json", "utf8")) as { id: string; title: string; visibility?: string; lessons: { title: string }[] }[];

  it("knows all 15 shown courses by their real titles, from the server, and only those", () => {
    const shown = courses.filter((c) => c.visibility === undefined);
    expect(shown).toHaveLength(15);
    const titles = fallbackTitles();
    expect(Object.keys(titles).sort()).toEqual(shown.map((c) => c.id).sort());
    expect(Object.keys(COURSE_RULES).sort()).toEqual(Object.keys(titles).sort());
    for (const [id, course] of Object.entries(titles)) {
      const real = shown.find((c) => c.id === id)!;
      expect(course.title, id).toBe(real.title);
      expect(course.lessons).toEqual(real.lessons.map((l) => l.title));
      expect(course.lessons.length, id).toBe(3);
    }
  });

  it("keeps every course and lesson title out of the client script (Astra B05 J05-10)", () => {
    const client = readFileSync("lib/academy/course-fallback.ts", "utf8") + readFileSync("components/household/NextLesson.tsx", "utf8");
    for (const course of courses) {
      expect(client, course.id).not.toContain(course.title);
      for (const lesson of course.lessons) expect(client, lesson.title).not.toContain(lesson.title);
    }
    // The courses page passes them only while the card can show.
    const page = readFileSync("app/library/courses/page.tsx", "utf8");
    expect(page).toMatch(/const card = approved\("w3-lesson"\) && approved\("lesson-words"\);/);
    expect(page).toContain("titles={card ? fallbackTitles() : undefined} lessons={card ? openLessonTitles() : undefined}");
  });

  it("keeps the academy's lessons out of every client script, so they aren't downloadable or packed into the server twice", async () => {
    const files = (dir: string) => readdirSync(dir, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => `${dir}/${f}`);
    const clients = ["app", "components", "features"].flatMap(files).filter((f) => /^"use client"/m.test(readFileSync(f, "utf8")));
    expect(clients).toContain("components/academy/LookCloser.tsx");
    const { metafile } = await build({ entryPoints: clients, bundle: true, write: false, metafile: true, outdir: "out", format: "esm", platform: "node",
      packages: "external", jsx: "automatic", logLevel: "silent", loader: { ".module.css": "empty", ".css": "empty", ".mjs": "js" } });
    expect(Object.keys(metafile.inputs).filter((f) => /^lib\/academy\/(tracks|advanced|look-closer)[\w-]*\.ts$|^content\/academy/.test(f) && !f.endsWith("look-closer-deal.ts"))).toEqual([]);
  });

  it("drops a started course once nothing on the map or in the plan calls for it (Astra B04 J04-15)", () => {
    const young = updatePerson(startMap({ adults: [], children: ["5-10"], older: [] }, day), "p2", { devices: ["ipad"] });
    expect(courseFallback(young, {}, undefined, [], T)?.course.id).toBe("their-first-tablet");
    const started = { "their-first-tablet:0": day };
    expect(courseFallback(young, started, undefined, [], T)).toMatchObject({ course: { id: "their-first-tablet" }, reason: "started" });
    // The tablet goes from the map: the tablet course is no longer offered, started or not.
    expect(courseFallback(updatePerson(young, "p2", { devices: [] }), started, undefined, [], T)?.course.id).not.toBe("their-first-tablet");
  });

  it("follows the map's fixed choices, skips finished courses and closed pages", () => {
    const adults = startMap({ adults: ["partner"], children: [], older: [] }, day);
    expect(courseFallback(adults, {}, undefined, [], T)?.course.id).toBe("scams-deepfakes-and-persuasive-content");
    expect(courseFallback(adults, {}, undefined, [], T)?.reason).toBe("adults");
    const map = family();
    const done = { "their-first-phone:0": day, "their-first-phone:1": day, "their-first-phone:2": day };
    expect(courseFallback(map, {}, undefined, [], T)?.course.id).toBe("their-first-phone");
    // Their first phone finished: the age band's course comes next.
    expect(courseFallback(map, done, undefined, [], T)).toMatchObject({ course: { id: "starting-secondary-school" }, reason: "band" });
    expect(courseFallback(map, {}, () => false, [], T)).toBeNull();
    const all = Object.fromEntries(Object.entries(T).flatMap(([id, c]) => c.lessons.map((_, i) => [`${id}:${i}`, day])));
    expect(courseFallback(map, all, undefined, [], T)).toBeNull();
  });

  it("finishes a course already started first, at the right lesson", () => {
    const pick = courseFallback(family(), { "screen-routines:0": day, "screen-routines:1": day }, undefined, [], T);
    expect(pick).toMatchObject({ course: { id: "screen-routines" }, index: 2, lesson: "Adjust after a real week", reason: "started",
      href: "/library/courses/screen-routines#lesson-3" });
  });

  it("never offers a course about something no child uses, or a children's course to a home without children", () => {
    const young = updatePerson(startMap({ adults: [], children: ["5-10"], older: [] }, day), "p2", {});
    expect(courseFallback(young, {}, undefined, [], T)?.course.id).toBe("screen-routines");
    expect(courseFallback(updatePerson(young, "p2", { devices: ["ipad"] }), {}, undefined, [], T)?.course.id).toBe("their-first-tablet");
    expect(courseFallback(updatePerson(young, "p2", { devices: ["switch"] }), {}, undefined, [], T)?.course.id).toBe("understanding-gaming");
    const teen = updatePerson(startMap({ adults: [], children: ["15-16"], older: [] }, day), "p2", { apps: ["instagram"] });
    expect(courseFallback(teen, {}, undefined, [], T)?.course.id).toBe("social-media-and-online-pressure");
    const nobody = startMap({ adults: [], children: [], older: ["parent"] }, day);
    const offered = courseFallback(nobody, {}, undefined, [], T)!;
    expect(["scams-deepfakes-and-persuasive-content", "getting-more-from-technology"]).toContain(offered.course.id);
  });

  it("picks by the youngest child's age band and the course's audience: older teenagers never get Their First Phone", () => {
    // The reviewers' home: children of 15-16 and 17-18, both with phones, one lesson of Their First Phone already done.
    let older = startMap({ adults: ["partner"], children: ["15-16", "17-18"], older: [] }, day);
    for (const p of older.people.filter((person) => person.role === "child")) older = updatePerson(older, p.id, { devices: ["iphone"] });
    for (const done of [{}, { "their-first-phone:0": day }] as Record<string, string>[]) {
      const pick = courseFallback(older, done, undefined, [], T)!;
      expect(pick.course.id).not.toBe("their-first-phone");
      expect(pick.course.id).toBe("more-independence-less-guesswork");
    }
    // Every band course offered fits a child on the map.
    for (const bands of [["15-16"], ["17-18"], ["13-14", "17-18"], ["5-10", "15-16"]] as const) {
      const map = startMap({ adults: [], children: [...bands], older: [] }, day);
      const pick = courseFallback(map, {}, undefined, [], T);
      const rule = pick && COURSE_RULES[pick.course.id as keyof typeof COURSE_RULES];
      if (rule?.bands) expect(rule.bands.some((band) => (bands as readonly string[]).includes(band)), pick!.course.id).toBe(true);
    }
    // Two children: the course for the youngest's band beats the one for the eldest's.
    const mixed = startMap({ adults: [], children: ["11-12", "17-18"], older: [] }, day);
    expect(courseFallback(mixed, {}, undefined, [], T)?.course.id).toBe("starting-secondary-school");
  });

  it("links every pick to the lesson it names", () => {
    for (const done of [{}, { "their-first-phone:0": day }, { "their-first-phone:0": day, "their-first-phone:1": day }] as Record<string, string>[]) {
      const pick = courseFallback(family(), done, undefined, [], T)!;
      expect(pick.href).toBe(`/library/courses/${pick.course.id}#lesson-${pick.index + 1}`);
      expect(pick.lesson).toBe(pick.course.lessons[pick.index]);
    }
  });
});
