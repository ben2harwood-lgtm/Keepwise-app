import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { Glance } from "../../components/household/HouseholdGlance";
import { setFamilyTime, setMode, startMap, updatePerson } from "../../lib/household/state";

const day = "2026-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/\s+/g, " ");
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: [] }, day), "p3", { devices: ["iphone"] });
const panel = (page: string) => page.slice(page.indexOf("Our phone times"), page.indexOf("Next family check-in"));

describe("Our phone times with Holidays on (flow review, 23 Dec)", () => {
  beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
  afterEach(() => { vi.unstubAllEnvs(); });
  const holidays = () => setMode(setFamilyTime(setFamilyTime(setFamilyTime(family(), "school", "21:00"), "weekend", "22:00"), "holiday", "22:00"), "holiday");

  it("lists the holiday time the picture shows once holiday-times is open", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,holiday-times");
    const page = text(renderToStaticMarkup(<Glance map={holidays()} viewer={null} today={day} />));
    expect(page).toContain("Tonight / Holiday 10 pm. Phones away.");
    expect(panel(page)).toContain("Phones away by 9 pm on school nights, 10 pm at weekends and 10 pm on holiday nights.");
    // Only with Holidays on: in term time the sentence is the approved one.
    const term = text(renderToStaticMarkup(<Glance map={setMode(holidays(), "term")} viewer={null} today={day} />));
    expect(panel(term)).toContain("Phones away by 9 pm on school nights and 10 pm at weekends.");
    // A holiday time alone still shows the panel while Holidays are on.
    const only = setMode(setFamilyTime(family(), "holiday", "21:30"), "holiday");
    expect(panel(text(renderToStaticMarkup(<Glance map={only} viewer={null} today={day} />)))).toContain("Phones away by 9.30 pm on holiday nights.");
  });

  it("reads exactly as before while the group is closed", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const page = text(renderToStaticMarkup(<Glance map={holidays()} viewer={null} today={day} />));
    expect(panel(page)).toContain("Phones away by 9 pm on school nights and 10 pm at weekends.");
    expect(page).not.toContain("holiday nights");
  });
});
