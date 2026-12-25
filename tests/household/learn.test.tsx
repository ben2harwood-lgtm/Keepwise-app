import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Glance } from "../../components/household/HouseholdGlance";
import { LESSON_REASONS, LearnRow } from "../../components/household/LearnRow";
import { LookCloser } from "../../components/academy/LookCloser";
import { nextLesson } from "../../lib/academy/next-lesson";
import { CARDS, CARD_TRACKS, ROUND_SIZE, cardsFor, roundFrom, shuffle } from "../../lib/academy/look-closer";
import { EMPTY_ACADEMY, markActivity } from "../../lib/academy/progress";
import { TRACKS } from "../../lib/academy/tracks";
import { DUE_SHOWN, dueThisWeek } from "../../lib/household/due";
import { allActions, buildPlan, CHECK_IN_DAYS } from "../../lib/household/plan";
import { addDays, markDone, setLater, startMap, updatePerson } from "../../lib/household/state";
import { claims } from "../../content/claims/register.json";

const day = "2026-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&quot;|“|”/g, '"').replace(/\s+/g, " ");
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day), "p3", { devices: ["iphone"] });
const banned = /\b(safe|safer|protected|guarantee\w*|detect\w*|expert reviewed|accredited|number one)\b/i;

describe("suggested next lesson", () => {
  it("picks one lesson for a child's band, led by an open plan step's programme", () => {
    const map = family();
    const pick = nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY);
    expect(pick?.track.id).toBe("11-12");
    expect(pick?.activity.id).toBe("who-sees-where");
    expect(pick?.reason).toBe("programme");
    expect(pick?.href).toBe("/library/academy/11-12/who-sees-where");
  });

  it("falls back to devices, then the band, and skips what this browser marked done", () => {
    let map = family();
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    const actions = buildPlan(map, day).actions;
    expect(nextLesson(map, actions, EMPTY_ACADEMY)?.reason).toBe("device");
    let progress = EMPTY_ACADEMY;
    for (const a of TRACKS[1].activities) progress = markActivity(progress, `11-12/${a.id}`, true, day);
    const adults = nextLesson(map, actions, progress);
    expect(adults?.track.id).toBe("adults");
    const plain = updatePerson(family(), "p3", { devices: [] });
    const band = nextLesson(plain, buildPlan(plain, day).actions, markActivity(EMPTY_ACADEMY, "11-12/first-group-chat", true, day));
    expect(band?.track.id).toBe("11-12");
    expect(band?.reason).toBe("started");
  });

  it("offers the adults' track to a household without children, and nothing when the academy is off", () => {
    const map = startMap({ adults: [], children: [], older: ["grandparent"] }, day);
    const pick = nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY);
    expect(pick?.track.id).toBe("adults");
    expect(pick?.activity.id).toBe("help-without-taking-over");
    expect(nextLesson(map, buildPlan(map, day).actions, EMPTY_ACADEMY, () => false)).toBeNull();
    let all = EMPTY_ACADEMY;
    for (const t of TRACKS) for (const a of t.activities) all = markActivity(all, `${t.id}/${a.id}`, true, day);
    expect(nextLesson(family(), buildPlan(family(), day).actions, all)).toBeNull();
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

describe("dashboard row (w3-learn)", () => {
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

  it("shows the week's dates with calendar buttons, and the lesson only where the academy is served", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-learn");
    let map = family();
    for (const a of allActions(map).slice(0, DUE_SHOWN + 2)) map = setLater(map, a.key, addDays(day, 1));
    const plan = buildPlan(map, day);
    const closed = text(renderToStaticMarkup(<LearnRow map={map} plan={plan} today={day} academy={EMPTY_ACADEMY} />));
    expect(closed).toContain("What's due this week");
    expect(closed).toContain("Back on your list 12 Dec");
    expect(closed).toContain("2 more in your household plan");
    expect(closed).toContain("Family check-in");
    expect(closed).toContain("Add recheck date to calendar");
    expect(closed).toContain("Add review date to calendar");
    expect(closed).not.toContain("Suggested next lesson");
    expect(closed).not.toMatch(banned);
    vi.stubEnv("LAUNCH_ALL", "1");
    const open = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(open).toContain("Suggested next lesson Who sees where you are Ages 11 to 12 · about 9 min");
    expect(open).toContain(LESSON_REASONS.programme);
    expect(open).toContain("Look closer Practise pausing before you tap or pay");
    expect(open).not.toMatch(banned);
  });

  it("says when nothing comes back this week", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-learn");
    const map = family();
    const page = text(renderToStaticMarkup(<LearnRow map={map} plan={buildPlan(map, day)} today={day} academy={EMPTY_ACADEMY} />));
    expect(page).toContain("No rechecks or set-aside steps come back in the next seven days.");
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
    const html = text(renderToStaticMarkup(<LookCloser />));
    // Cards belong to one age group, so none is dealt until an age is picked.
    expect(html).not.toContain("Card 1 of");
    expect(html).not.toContain("All ages");
    for (const track of CARD_TRACKS) {
      expect(html).toContain(track.name);
      expect(cardsFor(track.id).every(card => card.track === track.id)).toBe(true);
    }
    const page = readFileSync("app/library/academy/look-closer/page.tsx", "utf8");
    expect(page).toContain("approved(\"w3-learn\")");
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
      else expect(row.status).toBe("pending-ben");
    });
  });
});
