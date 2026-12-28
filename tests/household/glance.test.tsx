import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Glance, spokenTime, updatesShown } from "../../components/household/HouseholdGlance";
import { MEMBER_AREAS } from "../../lib/member/areas";
import { isLaunchPath } from "../../lib/launch";
import { OUTSIDE_VIEWER, markDone, setLater, setFamilyTime, startMap, updatePerson } from "../../lib/household/state";
import { allActions, buildPlan } from "../../lib/household/plan";
import React from "react";
import { readFileSync } from "node:fs";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { rememberConcern } from "../../lib/household/today";
import type { HouseholdMap } from "../../lib/household/state";
import { DESIGN_CHANGES, type DesignChanges } from "../../lib/household/design-changes";
import { pendingOpen } from "../helpers/switch-state";

const day = "2026-12-11"; // a Friday
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/\s+/g, " ");
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day), "p3", { devices: ["iphone"], away: "20:00" });

describe("family dashboard", () => {
  beforeEach(() => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
  });
  afterEach(() => { vi.unstubAllEnvs(); });
  it("leads with tonight's phone time, this week's steps, then a tile per person", () => {
    const map = setFamilyTime(family(), "weekend", "21:30");
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Today");
    expect(page).toContain("See this week's steps");
    expect(page).toMatch(/\d+ of \d+ things done/);
    expect(page).toContain("Phone times now: term time");
    expect(page).toContain("Tonight / Weekend 9.30 pm. Phones away.");
    expect(page).toContain("Phone times now: term time · 11 Dec");
    expect(page).toContain("Phones away by 9.30 pm at weekends.");
    expect(page).not.toMatch(/21:30|20:00|8 pm/);
    expect(page).toContain("You");
    expect(page).toContain("Grandparent");
    expect(page).not.toMatch(/\b(safe|safer|protected|guarantee)\b/i);
  });

  it("counts people and devices in the singular when there is one, once Ben approves those words (CLM-3977)", () => {
    const closed = text(renderToStaticMarkup(<Glance map={startMap({ adults: [], children: [], older: [] }, day)} viewer={null} today={day} />));
    expect(closed).toContain("1 people · 0 devices · 0 to check");
    expect(closed).not.toMatch(/1 person|1 device /);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,plurals");
    const summary = (map: HouseholdMap) => text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />)).match(/\d+ (people|person) · \d+ devices? · \d+ to check/)?.[0];
    expect(summary(family())).toBe("4 people · 1 device · 1 to check");
    expect(summary(updatePerson(family(), "p3", { devices: ["iphone", "switch"] }))).toMatch(/^4 people · 2 devices · /);
    expect(summary(startMap({ adults: [], children: [], older: [] }, day))).toBe("1 person · 0 devices · 0 to check");
  });

  it("counts only devices a step can check once checkedDevicesOnly is on, with the tiles to match; off, as approved", () => {
    const page = (map: HouseholdMap, on: boolean) => text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day}
      design={{ ...DESIGN_CHANGES, checkedDevicesOnly: on }} />));
    const summary = (map: HouseholdMap, on: boolean) => page(map, on).match(/\d+ people · \d+ devices · \d+ to check/)?.[0];
    const allDone = (map: HouseholdMap) => allActions(map).reduce((m, a) => markDone(m, a.key, a.v, day), map);
    // Only an adult relative, with a phone: no step checks an adult's device.
    const adult = allDone(updatePerson(startMap({ adults: ["partner"], children: [], older: [] }, day), "p2", { devices: ["iphone"] }));
    expect(page(adult, true)).toMatch(/(\d+) of \1 things done/);
    expect(summary(adult, true)).toBe("2 people · 1 devices · 0 to check");
    expect(page(adult, true)).not.toContain("No check recorded");
    // The adult's phone stays on their tile, by name alone, so the tiles still add up to "1 devices".
    const tiles = (map: HouseholdMap, on: boolean) => renderToStaticMarkup(<Glance map={map} viewer={null} today={day}
      design={{ ...DESIGN_CHANGES, checkedDevicesOnly: on }} />).match(/<li[^>]*>.*?<\/li>/g)!.map(text).map(t => t.trim());
    expect(tiles(adult, true)).toContain("P Partner iPhone");
    expect(tiles(adult, false)).toContain("P Partner iPhone · No check recorded");
    // A child's phone still counts until its check is marked done; the adult's phone and computer never do.
    const both = updatePerson(updatePerson(family(), "p2", { devices: ["android-phone", "windows"] }), "p3", { devices: ["iphone"] });
    expect(summary(both, true)).toBe("4 people · 3 devices · 1 to check");
    expect(summary(allDone(both), true)).toBe("4 people · 3 devices · 0 to check");
    expect(page(allDone(both), true)).not.toContain("No check recorded");
    expect(page(allDone(both), true)).toMatch(/Partner Android phone Windows computer /);
    // Off (the approved panel): every device without a step counts, and its tile says No check recorded, as before.
    expect(DESIGN_CHANGES.checkedDevicesOnly).toBe(false);
    expect(summary(adult, false)).toBe("2 people · 1 devices · 1 to check");
    expect(page(adult, false)).toContain("No check recorded");
    expect(summary(allDone(both), false)).toBe("4 people · 3 devices · 2 to check");
    expect(text(renderToStaticMarkup(<Glance map={adult} viewer={null} today={day} />))).toContain("1 devices · 1 to check");
  });

  it("says the time as people say it", () => {
    expect(["06:00", "07:15", "12:00", "19:00", "20:30", "21:45", "00:00"].map(spokenTime))
      .toEqual(["6 am", "7.15 am", "12 pm", "7 pm", "8.30 pm", "9.45 pm", "12 am"]);
  });

  it("asks for a phone time when none is agreed for tonight", () => {
    const page = text(renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} />));
    expect(page).toContain("Agree tonight's phone time.");
    expect(page).toContain("no time agreed yet");
    expect(page).not.toContain("Our phone times");
  });

  it("shows only picture tiles whose pages are switched on", () => {
    const html = renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} />);
    const hrefs = [...html.matchAll(/data-picture="\w+" href="([^"]+)"|href="([^"]+)"[^>]*data-picture/g)].map(m => m[1] ?? m[2]);
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.length).toBeLessThanOrEqual(3);
    for (const href of hrefs) expect(isLaunchPath(href), href).toBe(true);
  });

  it("calls nobody \"You\" until a sharing adult has said who they are", () => {
    const page = text(renderToStaticMarkup(<Glance map={family()} viewer={OUTSIDE_VIEWER} today={day} />));
    expect(page).not.toMatch(/\bYou\b/);
    expect(page).toContain("Adult who made the map");
  });

  it("says when nothing is due this week", () => {
    let map = setFamilyTime(family(), "weekend", "21:30");
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Nothing to do today. Your next step returns on 12 Mar");
    expect(page).not.toContain("All done for now");
  });

  it("distinguishes a deferred plan and a due review from completion", () => {
    let map = setFamilyTime(family(), "weekend", "21:30");
    for (const a of allActions(map)) map = setLater(map, a.key, "2026-12-18");
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Your next step returns on 18 Dec");
    expect(page).toContain(allActions(map).length + " set aside");
    expect(page).not.toMatch(/All done|up to date/);
    expect(renderToStaticMarkup(<Glance map={map} viewer={null} today="2027-03-12" />)).toContain('href="/library/household#check-in"');
  });

  it("links only to pages that are switched on at launch", () => {
    const hrefs = MEMBER_AREAS.flatMap((area) => area.links.map((l) => l.href));
    expect(hrefs.length).toBeGreaterThanOrEqual(20);
    for (const href of hrefs) expect(isLaunchPath(href.replace(/[?#].*$/, "")), href).toBe(true);
  });
});

describe("Today's first step, step links and slots (22 Dec)", () => {
  beforeEach(() => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    // The step and the problem line each wait for their own group (CLM-3897, CLM-3896): open here, closed in the test below.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,times-step,problem-line");
  });
  afterEach(() => { vi.unstubAllEnvs(); rememberConcern(null); });
  const html = (map: HouseholdMap, extra: Partial<React.ComponentProps<typeof Glance>> = {}) =>
    renderToStaticMarkup(<Glance map={map} viewer={null} today={day} {...extra} />);
  const steps = (page: string) => [...page.matchAll(/<li><a href="([^"]+)">.*?<b>([^<]+)<\/b>/g)].map((m) => [m[1], text(m[2]).trim()]);
  const home = (map: HouseholdMap, justMade = false) => text(renderToStaticMarkup(
    <ViewerProvider viewer={null}><MapHome map={map} today={day} justMade={justMade} save={() => true} clear={() => {}} /></ViewerProvider>));

  it("keeps the approved count of the plan's own steps; counting the phone-time step waits behind its switch", () => {
    // family() has no phone time agreed, so "Agree tonight's phone time" leads.
    const before = family();
    const agreedTonight = setFamilyTime(setFamilyTime(before, "school", "19:00"), "weekend", "21:00");
    const count = (map: HouseholdMap, design: DesignChanges = DESIGN_CHANGES) => text(html(map, { design })).match(/(\d+) of (\d+) things done/)!.slice(1).map(Number);
    const plan = buildPlan(before, day, allActions(before));
    expect(steps(html(before))[0][1]).toBe("Agree tonight's phone time");
    expect(steps(html(agreedTonight)).map(([, t]) => t)).not.toContain("Agree tonight's phone time");
    // Switch off (as built): the count is the plan's and doesn't move when the phone time is agreed.
    expect(DESIGN_CHANGES.timesStepCounts).toBe(false);
    expect(count(before)).toEqual([plan.done, plan.total]);
    expect(count(agreedTonight)).toEqual([plan.done, plan.total]);
    // Switch on: the step is one of the things, and agreeing it is the first one done.
    const on = { ...DESIGN_CHANGES, timesStepCounts: true };
    expect(count(before, on)).toEqual([plan.done, plan.total + 1]);
    expect(count(agreedTonight, on)).toEqual([plan.done + 1, plan.total + 1]);
    // Never in a home without children, and never while the step's own group is closed.
    const adults = startMap({ adults: ["partner"], children: [], older: [] }, day);
    const adultPlan = buildPlan(adults, day, allActions(adults));
    expect(count(adults, on)).toEqual([adultPlan.done, adultPlan.total]);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(count(agreedTonight, on)).toEqual([plan.done, plan.total]);
  });

  it("lists the plan's own steps, as before, while the step and the problem line wait for Ben", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    const map = family();
    const list = steps(html(map));
    const plan = buildPlan(map, day, allActions(map));
    expect(list.map(([, t]) => t)).not.toContain("Agree tonight's phone time");
    for (const [, title] of list) expect(plan.thisWeek.map((a) => a.title.replace(/’/g, "'"))).toContain(title);
    expect(home(map, true)).not.toContain("Agree tonight's phone time");
    vi.stubEnv("LAUNCH_ALL", "1");
    expect(text(html(map, { problem: { on: "2026-12-12" } }))).not.toContain("Carry on where you left off");
    // The picture keeps its approved heading (CLM-5301).
    expect(text(html(map))).toContain("Agree tonight's phone time.");
  });

  it("puts agreeing tonight's phone time first in a home with children, as the picture asks, in both places", () => {
    const map = family();
    const list = steps(html(map));
    expect(list[0]).toEqual(["/library/household#routines", "Agree tonight's phone time"]);
    expect(list.length).toBe(3);
    const plan = buildPlan(map, day, allActions(map));
    // Only the order changes: the rest are the plan's own steps.
    for (const [, title] of list.slice(1)) expect(plan.thisWeek.map((a) => a.title.replace(/’/g, "'"))).toContain(title);
    const page = home(map, true);
    expect(page.indexOf("Do one thing now")).toBeLessThan(page.indexOf("Agree tonight's phone time"));
    expect(page).toMatch(/Do one thing now It takes about 5 minutes\. Everything else waits in your plan\. Agree tonight's phone time/);
    // Once tonight's time is agreed, the plan's own first step leads again.
    const agreed = steps(html(setFamilyTime(map, "weekend", "21:30")));
    expect(agreed.map(([, t]) => t)).not.toContain("Agree tonight's phone time");
  });

  it("makes Do one thing now and Today's first step the same plan step", () => {
    const map = setFamilyTime(family(), "weekend", "21:30");
    const first = steps(html(map))[0];
    // The step travels in this tab's memory, never in the address (Astra B05 J05-4).
    expect(first[0]).toBe("/library/household#this-week");
    const page = home(map, true);
    expect(page).toMatch(new RegExp("Do one thing now It takes about \\d+ minutes?\\. Everything else waits in your plan\\. " + first[1].replace(/[.?*+()]/g, "\\$&")));
  });

  it("lets the set-up concern choose the step after the code word in this tab, without saving it", () => {
    // As set-up leaves it: you and one child, with the suggested app confirmed.
    const made = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"], apps: ["roblox"] });
    const map = setFamilyTime(made, "weekend", "21:30");
    const before = steps(html(map)).map(([, t]) => t);
    expect(before.slice(0, 2)).toEqual(["Agree a family code word and the callback rule", "Choose who you would check with"]);
    rememberConcern("apps", "p2");
    const after = steps(html(map)).map(([, t]) => t);
    // The code word still leads, whatever this tab remembers; the concern picks the next step.
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(after[1]).toMatch(/your child|Roblox|phone/i);
    expect(home(map, true)).toContain("Do one thing now It takes about 10 minutes. Everything else waits in your plan. Agree a family code word");
    expect(home(map, true).indexOf(after[1])).toBeGreaterThan(home(map, true).indexOf("This week"));
    expect(JSON.stringify(map)).not.toMatch(/apps"?:"?concern|scams/);
  });

  it("names the same day-one steps everywhere for a new home with one child: phone time, then the code word", () => {
    const fresh = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
    for (const concern of [null, "scams", "apps", "ai"] as const) {
      rememberConcern(concern, concern ? "p2" : undefined);
      const list = steps(html(fresh)).map(([, t]) => t);
      expect(list.slice(0, 2)).toEqual(["Agree tonight's phone time", "Agree a family code word and the callback rule"]);
      const page = home(fresh, true);
      expect(page).toMatch(/Do one thing now It takes about 5 minutes\. Everything else waits in your plan\. Agree tonight's phone time/);
      // The household page's This week then starts with the code word.
      expect(page.slice(page.indexOf("This week")).indexOf("Agree a family code word")).toBeGreaterThan(0);
      expect(page.slice(page.indexOf("This week"), page.indexOf("Agree a family code word", page.indexOf("This week")))).not.toMatch(/Choose who/);
    }
  });

  it("leads with the code word in both places in a home without children", () => {
    const adults = startMap({ adults: ["partner"], children: [], older: [] }, day);
    for (const concern of [null, "apps", "ai"] as const) {
      rememberConcern(concern, concern ? "p1" : undefined);
      expect(steps(html(adults))[0][1]).toBe("Agree a family code word and the callback rule");
      expect(home(adults, true)).toMatch(/Do one thing now It takes about 10 minutes\. Everything else waits in your plan\. Agree a family code word/);
    }
  });

  it("opens the step itself on the household page", () => {
    const map = setFamilyTime(family(), "weekend", "21:30");
    const list = steps(html(map));
    const page = renderToStaticMarkup(<ViewerProvider viewer={null}><MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} /></ViewerProvider>);
    for (const [href] of list) expect(page).toContain(`id="${href.split("#")[1]}"`);
  });

  it("says nothing about school nights beyond the picture in a home without children", () => {
    const adults = setFamilyTime(setFamilyTime(startMap({ adults: ["partner"], children: [], older: [] }, day), "school", "21:00"), "weekend", "22:00");
    const page = text(html(adults, {}));
    expect(steps(html(adults)).map(([, t]) => t)).not.toContain("Agree tonight's phone time");
    // "Our phone times" is on Ben's approved design (20 Dec), so it stays until he says otherwise; hiding it in a home
    // without children waits behind its own closed switch (lib/household/design-changes.ts).
    expect(page).toContain("Phones away by 9 pm on school nights and 10 pm at weekends.");
    const hidden = text(renderToStaticMarkup(<Glance map={adults} viewer={null} today={day} design={{ ...DESIGN_CHANGES, phoneTimesNeedChildren: true }} />));
    expect(hidden).not.toMatch(/school night/i);
    expect(hidden).not.toContain("Our phone times");
    const monday = text(renderToStaticMarkup(<Glance map={adults} viewer={null} today="2026-12-14" design={{ ...DESIGN_CHANGES, phoneTimesNeedChildren: true }} />));
    // The picture's kicker still names the night (its words wait for Ben); with the switch on, nothing else does.
    expect(monday.match(/school night/gi)).toEqual(["School night"]);
  });

  it("shows Something's happened as one line above the picture, never naming the problem, only when its page is open", () => {
    const map = family();
    // Closed, nothing; once /library/x/something-happened is on the launch list it shows exactly as below.
    if (!pendingOpen("/library/x/something-happened")) expect(text(html(map, { problem: { on: "2026-12-12" } }))).not.toContain("Carry on where you left off");
    else {
      const open = text(html(map, { problem: { on: "2026-12-12" } }));
      expect(open.match(/Carry on where you left off/g)).toHaveLength(1);
      expect(open).toContain("Carry on where you left off · 12 Dec");
      expect(open.indexOf("Carry on where you left off")).toBeLessThan(open.indexOf("Tonight"));
      expect(open).not.toMatch(/money|phone stolen|hacked|bullying|picture shared|spending/i);
    }
    vi.stubEnv("LAUNCH_ALL", "1");
    const page = html(map, { problem: { on: "2026-12-12" }, updates: <p>Family updates line</p> });
    const words = text(page);
    expect(words).toContain("Carry on where you left off · 12 Dec");
    expect(page).toContain('href="/library/x/something-happened"');
    expect(words.indexOf("Carry on where you left off")).toBeLessThan(words.indexOf("Tonight"));
    expect(words).not.toMatch(/money|phone stolen|hacked|bullying|picture shared|spending/i);
    expect(words).not.toContain("Family updates line");
    expect(text(html(map, { problem: { on: null } }))).toContain("Carry on where you left off · 11 Dec");
    // The day after the map was made (the updates line never shows on day one: see below).
    const quiet = text(html(map, { problem: null, updates: <p>Family updates line</p>, today: "2026-12-12" }));
    expect(quiet).not.toContain("Carry on where you left off");
    expect(quiet.indexOf("Family updates line")).toBeGreaterThan(quiet.indexOf("This week"));
  });

  it("keeps the family updates slot empty on day one, and before it", () => {
    const map = family();
    expect(map.madeOn).toBe(day);
    const line = <p>Family updates line</p>;
    expect(text(html(map, { updates: line }))).not.toContain("Family updates line");
    expect(text(html(map, { updates: line, today: "2026-12-10" }))).not.toContain("Family updates line");
    expect(text(html(map, { updates: line, today: "2026-12-12" }))).toContain("Family updates line");
    expect(updatesShown(map, day, false)).toBe(false);
    expect(updatesShown(map, "2026-12-12", false)).toBe(true);
    expect(updatesShown(map, "2026-12-12", true)).toBe(false);
  });

  it("keeps the pale tiles' text dark in every theme", () => {
    const css = readFileSync("components/household/glance.module.css", "utf8");
    for (const rule of css.match(/\.(tool|paper|stepIcon|avatar)[^{]*\{[^}]*\}/g) ?? []) {
      expect(rule, rule).not.toMatch(/color: var\(--kw-color-text/);
    }
  });
});
