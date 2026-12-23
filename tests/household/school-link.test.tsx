import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Glance } from "../../components/household/HouseholdGlance";
import { SchoolCard, SpendingRules } from "../../components/household/SchoolLink";
import { SCHOOL_AI, SCHOOL_DEVICE_HOME, SPEND_RULES } from "../../lib/household/catalogue";
import { allActions, buildPlan } from "../../lib/household/plan";
import {
  joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, setChildRule, setLater, setOwner, splitHousehold, startMap, updatePerson,
  type HouseholdMap,
} from "../../lib/household/state";

const day = "2026-12-11";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const roundTrip = (map: HouseholdMap) => {
  const [stored, marks] = splitHousehold(JSON.parse(JSON.stringify(map)));
  const read = readHouseholdMap(stored);
  return read && joinHousehold(read, readHouseholdMarks(marks));
};
// p1 you, p2 partner, p3 a child of 13-14 with ChatGPT and a school laptop.
const family = () => updatePerson(startMap({ adults: ["partner"], children: ["13-14"], older: [] }, day), "p3",
  { devices: ["iphone", "school-device"], ai: ["chatgpt"] });

describe("school and spending rules in the map", () => {
  it("stores each rule as a fixed choice on a child, and clears it with null", () => {
    let map = setChildRule(family(), "p3", "schoolAi", "rules");
    map = setChildRule(map, "p3", "schoolHome", "yes");
    map = setChildRule(map, "p3", "spend", "up10");
    expect(map.people[2]).toMatchObject({ schoolAi: "rules", schoolHome: "yes", spend: "up10" });
    expect(roundTrip(map)).toEqual(map);
    const cleared = setChildRule(map, "p3", "spend", null);
    expect("spend" in cleared.people[2]).toBe(false);
    // Adults never carry these rules.
    expect(setChildRule(map, "p2", "spend", "ask")).toEqual(map);
  });

  it("keeps old saved maps loading and rejects anything outside the fixed lists", () => {
    const [stored] = splitHousehold(family());
    expect(readHouseholdMap(JSON.parse(JSON.stringify(stored)))).not.toBeNull();
    const withRule = (person: number, rule: Record<string, unknown>) => {
      const copy = JSON.parse(JSON.stringify(stored));
      Object.assign(copy.people[person], rule);
      return readHouseholdMap(copy);
    };
    expect(withRule(2, { spend: "ask", schoolAi: "no", schoolHome: "none" })).not.toBeNull();
    expect(withRule(2, { spend: "12.50" })).toBeNull();
    expect(withRule(2, { spend: 10 })).toBeNull();
    expect(withRule(2, { schoolAi: "St Mary's" })).toBeNull();
    expect(withRule(2, { schoolHome: "" })).toBeNull();
    expect(withRule(1, { spend: "ask" })).toBeNull();
    expect(withRule(0, { schoolAi: "yes" })).toBeNull();
  });

  it("offers allowances only as fixed monthly bands, never an amount to type", () => {
    expect(Object.keys(SPEND_RULES)).toEqual(["none", "ask", "up5", "up10", "up20", "over20", "unsure"]);
    expect(Object.keys(SCHOOL_AI)).toEqual(["yes", "rules", "no", "unsure"]);
    expect(Object.keys(SCHOOL_DEVICE_HOME)).toEqual(["yes", "no", "none"]);
  });

  it("still fits the largest household with every rule set and every action done", () => {
    let map = startMap({ adults: [], children: ["13-14", "13-14", "13-14", "13-14", "13-14", "13-14", "13-14"], older: [] }, day);
    for (const p of map.people) map = updatePerson(map, p.id, {
      devices: ["iphone", "android-phone", "basic-phone", "landline", "ipad", "android-tablet", "windows", "mac", "chromebook", "school-device", "playstation", "xbox", "switch", "pc-games"],
      apps: ["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit", "facebook", "banking"],
      ai: ["chatgpt", "gemini", "copilot", "meta-ai", "my-ai", "claude", "character-ai", "grok", "perplexity", "voice-assistant"], account: "apple",
    });
    for (const p of map.people.filter(p => p.role === "child")) {
      map = setChildRule(setChildRule(setChildRule(map, p.id, "schoolAi", "unsure"), p.id, "schoolHome", "none"), p.id, "spend", "over20");
    }
    map = { ...map, shared: ["router", "smart-speaker", "smart-tv", "family-computer"] };
    for (const [i, a] of allActions(map).filter(a => !a.answer).entries()) {
      const when = `2027-${String(1 + (i % 12)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`;
      map = setOwner(setLater(markDone(map, a.key, a.v, when), a.key, "2028-12-31"), a.key, "p1", when);
    }
    expect(roundTrip(map)).toEqual(map);
    expect(JSON.stringify(splitHousehold(map)[0]).length).toBeLessThan(7800);
  });
});

describe("school card, spending rules and the dashboard", () => {
  beforeEach(() => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("LAUNCH_ALL", "1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-school");
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  const school = (map: HouseholdMap) => text(renderToStaticMarkup(<SchoolCard map={map} today={day} save={() => true}
    plan={buildPlan(map, day, allActions(map, null))} />));

  it("brings the school rules, the plan's school steps, the guide and the agreement tool together", () => {
    const map = setChildRule(family(), "p3", "schoolAi", "rules");
    const page = school(map);
    expect(page).toContain("School");
    expect(page).toContain("AI for homework");
    expect(page).toContain("Allowed with the school's rules");
    expect(page).toContain("School device comes home");
    expect(page).toContain("Check what your child's school allows for AI and homework");
    expect(page).toContain("Understand your child's school device");
    expect(page).toContain("Read the AI and schoolwork guide");
    expect(page).toContain("Make an AI homework agreement");
    const html = renderToStaticMarkup(<SchoolCard map={map} today={day} save={() => true} plan={buildPlan(map, day, allActions(map, null))} />);
    expect(html).toContain('href="/guides/ai-and-schoolwork"');
    expect(html).toContain('href="/library/tools/ai-homework-agreement"');
    expect(page).not.toMatch(/\b(safe|protected|guarantee)/i);
  });

  it("asks for the school laptop on the map when the device comes home but isn't listed", () => {
    const map = setChildRule(updatePerson(family(), "p3", { devices: ["iphone"] }), "p3", "schoolHome", "yes");
    expect(school(map)).toContain("Add the school laptop or tablet to their devices on the map");
    expect(school(setChildRule(family(), "p3", "schoolHome", "yes"))).not.toContain("Add the school laptop");
  });

  it("lists a spending rule per child with the live spending planner", () => {
    const map = setChildRule(family(), "p3", "spend", "ask");
    const html = renderToStaticMarkup(<SpendingRules map={map} save={() => true} />);
    expect(text(html)).toContain("Spending rules");
    expect(text(html)).toContain("Your child · in-app spending");
    expect(html).toContain('href="/library/tools/gaming-spending"');
    expect(text(html)).toContain("KeepWise doesn't see or stop any purchase.");
  });

  it("shows each child's spending rule on the Today dashboard", () => {
    const map = setChildRule(family(), "p3", "spend", "up5");
    const html = renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />);
    expect(text(html)).toContain("Spending · Monthly allowance up to £5");
    expect(text(html)).toContain("Open the school card");
    expect(text(html)).toContain("Agree spending rules");
    expect(html).toContain('href="/library/tools/gaming-spending"');
  });

  it("renders nothing new until the w3-school copy is approved, and nothing without a child", () => {
    const map = setChildRule(family(), "p3", "spend", "up5");
    expect(school(startMap({ adults: [], children: [], older: [] }, day))).toBe("");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(school(map)).toBe("");
    expect(renderToStaticMarkup(<SpendingRules map={map} save={() => true} />)).toBe("");
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).not.toContain("Spending ·");
    expect(page).not.toContain("school card");
  });
});
