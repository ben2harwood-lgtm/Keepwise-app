import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Glance, spokenTime } from "../../components/household/HouseholdGlance";
import { MEMBER_AREAS } from "../../lib/member/areas";
import { isLaunchPath } from "../../lib/launch";
import { OUTSIDE_VIEWER, markDone, setLater, setFamilyTime, startMap, updatePerson } from "../../lib/household/state";
import { allActions } from "../../lib/household/plan";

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
    let map = family();
    for (const a of allActions(map)) map = markDone(map, a.key, a.v, day);
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Nothing to do today. Your next step returns on 12 Mar");
    expect(page).not.toContain("All done for now");
  });

  it("distinguishes a deferred plan and a due review from completion", () => {
    let map = family();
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
