import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FirstRun, FirstRunDevices } from "../../components/household/FirstRun";
import { AGE_BANDS } from "../../lib/household/catalogue";
import { firstMap, firstSuggestion, joinHousehold, readHouseholdMap, readHouseholdMarks, splitHousehold, type FirstPerson } from "../../lib/household/state";
import { academyOpens } from "../../lib/academy/open.mjs";

const today = "2026-12-13";
const renderDevices = (who: FirstPerson) => renderToStaticMarkup(
  <FirstRunDevices who={who} concern="apps" answers={{ devices: [who === "5-10" ? "ipad" : "iphone"], confirmed: null }} onChange={() => {}} />,
);

describe("short household first run", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("starts with one person and keeps the device and app shortlist small across all roles", () => {
    const first = renderToStaticMarkup(<FirstRun today={today} onDone={() => {}} />);
    expect(first).toContain("add another person later");
    expect(first.match(/<button/g)).toHaveLength(8);
    expect(first).not.toContain("aria-pressed");
    for (const who of ["you", "adult", "older", ...AGE_BANDS] as const) {
      const html = renderDevices(who);
      expect(html.match(/aria-pressed=/g)).toHaveLength(5);
      expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    }
  });

  it("recommends the existing together track only for 5 to 10 and only links it when served", () => {
    vi.stubEnv("KEEPWISE_PREVIEW", "");
    vi.stubEnv("LAUNCH_ALL", "");
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    expect(renderDevices("5-10")).toContain("For ages 5 to 10, explore together");
    // The track is linked on r1 only once its address is open (ACADEMY_OPEN), exactly as preview links it.
    if (!academyOpens("/library/academy/8-10")) expect(renderDevices("5-10")).not.toContain("/library/academy");
    else {
      expect(renderDevices("5-10")).toContain("Academy track for ages 8 to 10");
      expect(renderDevices("5-10").match(/href="\/library\/academy[^"]*"/g)).toEqual(['href="/library/academy/8-10"']);
      expect(renderDevices("11-12")).not.toContain("/library/academy");
    }
    vi.stubEnv("KEEPWISE_PREVIEW", "1");
    expect(renderDevices("5-10")).toContain("Academy track for ages 8 to 10");
    expect(renderDevices("5-10")).toContain('href="/library/academy/8-10"');
    expect(renderDevices("11-12")).not.toContain("/library/academy");
  });

  it("uses age, concern and devices for a suggestion, saving only confirmed answers on the chosen person", () => {
    expect(firstSuggestion("5-10", "apps", ["ipad"])).toBe("youtube");
    expect(firstSuggestion("5-10", "apps", ["switch"])).toBe("minecraft");
    expect(firstSuggestion("11-12", "apps", ["ipad"])).toBe("roblox");
    expect(firstSuggestion("5-10", "ai", ["ipad"])).toBe("voice-assistant");
    expect(firstSuggestion("older", "apps", ["landline"])).toBeNull();
    expect(firstSuggestion("you", "scams", ["iphone"])).toBeNull();
    const map = firstMap("5-10", ["ipad"], null, today);
    expect(map.people.map((p) => p.devices)).toEqual([[], ["ipad"]]);
    expect(map.people[1]).toMatchObject({ ageBand: "5-10", bandOn: today, apps: [], ai: [] });
    expect(firstMap("11-12", ["iphone"], "roblox", today).people[1].apps).toEqual(["roblox"]);
    const self = firstMap("you", ["iphone"], "chatgpt", today);
    expect(self.people).toHaveLength(1);
    expect(self.people[0].ai).toEqual(["chatgpt"]);
    for (const who of ["you", "adult", "older", ...AGE_BANDS] as const) {
      const [stored] = splitHousehold(firstMap(who, [], null, today));
      expect(readHouseholdMap(stored)).toEqual(stored);
    }
  });

  it("loads a previously saved map and marks without applying any new defaults", () => {
    const old = {
      version: 1, madeOn: "2026-10-01", shared: ["router"], checkIns: [],
      people: [
        { id: "p1", role: "you", devices: ["mac"], apps: [], ai: ["gemini"], account: "apple", recovery: "self", checksWith: "outside" },
        { id: "p2", role: "child", ageBand: "5-10", bandOn: "2026-10-01", devices: ["ipad"], apps: ["minecraft"], ai: [], account: "apple", recovery: "p1", checksWith: "p1" },
      ],
    };
    const marks = { codeword: "2026-10-02/1@p1" };
    const stored = readHouseholdMap(old);
    expect(stored && joinHousehold(stored, readHouseholdMarks({ version: 1, marks }))).toEqual({ ...old, marks });
  });
});
