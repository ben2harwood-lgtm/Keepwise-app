import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Glance } from "../../components/household/HouseholdGlance";
import { MEMBER_AREAS } from "../../lib/member/areas";
import { isLaunchPath } from "../../lib/launch";
import { OUTSIDE_VIEWER, markDone, setRoutine, startMap, updatePerson } from "../../lib/household/state";
import { allActions } from "../../lib/household/plan";

const day = "2026-12-11"; // a Friday
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/\s+/g, " ");
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day), "p3", { devices: ["iphone"], away: "20:00" });

describe("family dashboard", () => {
  it("leads with one thing to do today, then a tile per person with tonight's phone time", () => {
    const map = setRoutine(family(), "p3", "weekend", "21:30");
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Today");
    expect(page).toContain("Do it now");
    expect(page).toMatch(/\d+ of \d+ things done/);
    expect(page).toContain("Phone times now: term time");
    expect(page).toContain("Tonight: Phone away at 21:30"); // Friday uses the weekend time
    expect(page).toContain("Tonight: no time agreed yet");
    expect(page).toContain("You");
    expect(page).toContain("Grandparent");
    expect(page).not.toMatch(/\b(safe|safer|protected|guarantee)\b/i);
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
    expect(page).toContain("Nothing is due this week");
    expect(page).toContain("All done for now");
  });

  it("links only to pages that are switched on at launch", () => {
    const hrefs = MEMBER_AREAS.flatMap((area) => area.links.map((l) => l.href));
    expect(hrefs.length).toBeGreaterThanOrEqual(20);
    for (const href of hrefs) expect(isLaunchPath(href.replace(/[?#].*$/, "")), href).toBe(true);
  });
});
