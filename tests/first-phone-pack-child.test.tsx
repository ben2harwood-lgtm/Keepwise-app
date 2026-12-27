import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FirstPhonePackView } from "../components/FirstPhonePack";
import { mapChildNumber } from "../lib/member/first-phone";
import { buildFirstPhonePlan } from "../lib/first-phone/plan";
import { EMPTY_PROGRESS } from "../lib/first-phone/progress";
import { SIGNPOST } from "../lib/signpost";
import { personLabel, startMap } from "../lib/household/state";

const day = "2026-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const older = buildFirstPhonePlan({ ageBand: "13-14", childPhone: "iphone", parentPhone: "iphone", apps: [] }, day);

describe("the printed pack names the child as the map does (flow review, 23 Dec)", () => {
  it("calls the 13 to 14 plan Child 2 when the map lists a younger Child 1", () => {
    const map = startMap({ adults: [], children: ["5-10", "13-14"], older: [] }, day);
    const child = mapChildNumber(map, "13-14");
    expect(child).toBe(2);
    expect(personLabel(map as never, map.people.find((p) => p.ageBand === "13-14")!)).toBe(`Child ${child}`);
    const html = text(renderToStaticMarkup(<FirstPhonePackView plan={older} progress={EMPTY_PROGRESS} child={child!} signpost={SIGNPOST} />));
    expect(html).toContain("Your first-phone checklist for Child 2");
  });

  it("keeps the saved number when the map can't tell: no map, one child, no match or two children of that age", () => {
    expect(mapChildNumber(null, "13-14")).toBeNull();
    expect(mapChildNumber(startMap({ adults: [], children: ["13-14"], older: [] }, day), "13-14")).toBeNull();
    expect(mapChildNumber(startMap({ adults: [], children: ["5-10", "11-12"], older: [] }, day), "13-14")).toBeNull();
    expect(mapChildNumber(startMap({ adults: [], children: ["13-14", "5-10", "13-14"], older: [] }, day), "13-14")).toBeNull();
  });
});
