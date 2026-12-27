import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CarerBrief, SharedRules } from "../../components/household/CarerBrief";
import { Glance } from "../../components/household/HouseholdGlance";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { CARER_HEADING, GIVER, carerBrief, sharedRules, sheetLines, twoHomeChildren } from "../../lib/household/carer";
import {
  MARKS_SLICE, MAX_MAP_CHARS, SLICE, joinHousehold, markDone, portableMap, readHouseholdMap, readHouseholdMarks, setFamilyTime, setHomes,
  splitHousehold, startMap, toggleFree, updatePerson, type HouseholdMap, type PersonId,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { mergeHousehold } from "../../lib/sync/merge";
import tools from "../../lib/member/data/tools.json";

const day = "2026-12-10"; // a Thursday: a school night, and Friday is a school morning
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ");
// You (p1), a co-parent (p2), two children (p3, p4) and a grandparent (p5).
const family = () => {
  let map = startMap({ adults: ["co-parent"], children: ["11-12", "13-14"], older: ["grandparent"] }, day);
  map = updatePerson(map, "p3", { devices: ["iphone", "switch"], charge: "kitchen" });
  map = updatePerson(map, "p4", { devices: ["android-phone"] });
  return map;
};
const timed = (map: HouseholdMap) => toggleFree(setFamilyTime(setFamilyTime(setFamilyTime(map, "school", "20:30"), "weekend", "21:30"), "morning", "07:15"), "table");
function save(map: HouseholdMap) {
  const slices = storeHousehold({}, map);
  return joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
}
const stored = (map: HouseholdMap) => splitHousehold(map)[0];
const sheetFields = (tools as { id: string; fields?: { key: string; label: string; choices?: string[][] }[] }[])
  .find((t) => t.id === "caregiver-sheet")!.fields!;
const FORBIDDEN = /\b(safe|safer|protected|guarantee\w*|expert reviewed|accredited|detect\w*|999|159|101|105|Childline|police|Report Fraud)\b/i;

describe("two homes on the map", () => {
  it("stores the fixed choice for a child only, and one home as no field at all", () => {
    const two = setHomes(family(), "p3", "two");
    expect(two.people.find((p) => p.id === "p3")!.homes).toBe("two");
    expect(save(two)).toEqual(two);
    const back = setHomes(two, "p3", "one");
    expect("homes" in back.people.find((p) => p.id === "p3")!).toBe(false);
    expect(save(back)).toEqual(family());
    // An adult can't be marked, and the reader refuses it from a saved copy too.
    expect(setHomes(family(), "p2", "two")).toEqual(family());
    const bad = stored(family());
    expect(readHouseholdMap({ ...bad, people: bad.people.map((p) => p.id === "p2" ? { ...p, homes: "two" } : p) })).toBeNull();
    for (const value of ["one", "both", "", 2, true, "Mum's flat"])
      expect(readHouseholdMap({ ...bad, people: bad.people.map((p) => p.id === "p3" ? { ...p, homes: value } : p) })).toBeNull();
  });

  it("keeps old saved maps loading unchanged", () => {
    const old = JSON.parse(JSON.stringify(stored(timed(family()))));
    expect(readHouseholdMap(old)).toEqual(old);
    expect(twoHomeChildren(save(timed(family())))).toEqual([]);
  });

  it("travels in a shared plan like any other fixed choice, and merges from one adult's edit", () => {
    const two = setHomes(family(), "p4", "two");
    expect(portableMap(stored(two)).people.find((p) => p.id === "p4")!.homes).toBe("two");
    const base = { map: stored(family()), marks: splitHousehold(family())[1] };
    const mine = { map: stored(two), marks: splitHousehold(two)[1] };
    const merged = mergeHousehold(base, mine, base);
    expect(merged.value.map.people.find((p) => p.id === "p4")!.homes).toBe("two");
  });

  it("fits the largest household with every child in two homes", () => {
    let map = startMap({ adults: [], children: ["13-14", "13-14", "13-14", "13-14", "13-14", "13-14", "13-14"], older: [] }, day);
    for (const p of map.people) map = updatePerson(map, p.id, {
      devices: ["iphone", "android-phone", "basic-phone", "landline", "ipad", "android-tablet", "windows", "mac", "chromebook", "school-device", "playstation", "xbox", "switch", "pc-games"],
      apps: ["whatsapp", "youtube", "tiktok", "instagram", "snapchat", "discord", "roblox", "minecraft", "fortnite", "steam", "twitch", "reddit", "facebook", "banking"],
      ai: ["chatgpt", "gemini", "copilot", "meta-ai", "my-ai", "claude", "character-ai", "grok", "perplexity", "voice-assistant"], account: "apple",
      charge: "parent-room",
    });
    for (const p of map.people) map = setHomes(map, p.id, "two");
    map = timed({ ...map, shared: ["router", "smart-speaker", "smart-tv", "family-computer"] });
    expect(JSON.stringify(stored(map)).length).toBeLessThan(MAX_MAP_CHARS);
    expect(save(map)).toEqual(map);
  });
});

describe("carer brief data", () => {
  it("reads tonight's time, tomorrow's school morning and the phone-free places", () => {
    const brief = carerBrief(timed(family()), day);
    expect(brief).toMatchObject({ night: "school", tonight: "20:30", morning: "07:15", free: ["The dinner table"] });
    // Friday night is the weekend, and Saturday morning isn't a school morning.
    expect(carerBrief(timed(family()), "2026-12-11")).toMatchObject({ night: "weekend", tonight: "21:30", morning: undefined });
    expect(carerBrief(setFamilyTime(family(), "school", "not-decided"), day).tonight).toBeUndefined();
  });

  it("names people as a carer reads them, the printing adult first, and never a child to ask", () => {
    const brief = carerBrief(family(), day);
    expect(brief.ask).toEqual([GIVER, "Co-parent", "Grandparent"]);
    expect(brief.children.map((c) => [c.label, c.age, c.devices, c.charge])).toEqual([
      ["Child 1", "11 to 12", ["iPhone", "Nintendo Switch"], "the kitchen"],
      ["Child 2", "13 to 14", ["Android phone"], undefined],
    ]);
    // A sharing co-parent prints it: they are the giver, and the maker is named from their side.
    expect(carerBrief(family(), day, "p2").ask).toEqual([GIVER, "Adult who made the map", "Grandparent"]);
    expect(JSON.stringify(carerBrief(family(), day))).not.toMatch(/"You"|your child/);
  });

  it("says only whether a code word was agreed, from the done mark", () => {
    expect(carerBrief(family(), day).codeWord).toBe(false);
    expect(carerBrief(markDone(family(), "codeword", 1, day), day).codeWord).toBe(true);
  });
});

describe("shared rules data", () => {
  it("lists only two-home children and the agreed times that travel", () => {
    const map = setHomes(timed(family()), "p3", "two");
    const rules = sharedRules(map);
    expect(rules.children.map((c) => [c.person.id, c.age, c.charge])).toEqual([["p3", "11 to 12", "the kitchen"]]);
    expect(rules.times).toEqual([{ night: "school", time: "20:30" }, { night: "weekend", time: "21:30" }]);
    expect(rules).toMatchObject({ morning: "07:15", free: ["The dinner table"], coParent: true });
  });

  it("reuses the live caregiver sheet's own fixed answers, and drops anything else", () => {
    expect(sheetLines(sheetFields, undefined)).toEqual([]);
    expect(sheetLines(undefined, { handover: "travel" })).toEqual([]);
    expect(sheetLines(sheetFields, { handover: "travel", requests: "made-up", same: "money" })).toEqual([
      ["If coordination is safe and allowed, when would it help?", "Before the child travels between homes"],
      ["What would you like to handle the same way, where safe?", "What to do when asked to pay"],
    ]);
  });
});

describe("carer and two-home views", () => {
  beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); });
  afterEach(() => { vi.unstubAllEnvs(); });
  const brief = (map: HouseholdMap, viewer: PersonId | null = null) => text(renderToStaticMarkup(
    <ViewerProvider viewer={viewer}><CarerBrief map={map} today={day} onClose={() => {}} /></ViewerProvider>));
  const rules = (map: HouseholdMap, sheet: [string, string][] = []) => text(renderToStaticMarkup(
    <ViewerProvider viewer={null}><SharedRules map={map} sheet={sheet} onClose={() => {}} /></ViewerProvider>));
  const home = (map: HouseholdMap) => text(renderToStaticMarkup(
    <ViewerProvider viewer={null}><MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} /></ViewerProvider>));

  it("renders nothing new until the w3-carer and w3-two-homes copy is approved", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const map = setHomes(timed(family()), "p3", "two");
    expect(brief(map).trim()).toBe("");
    expect(rules(map).trim()).toBe("");
    expect(home(map)).not.toMatch(/Carers and other homes|carer brief|another home|Homes/);
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).not.toContain("carer brief");
  });

  it("opens the carer brief on its own switch, without the two-homes page", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer");
    const map = setHomes(timed(family()), "p3", "two");
    expect(brief(map)).toContain("Carer brief · School night");
    expect(rules(map).trim()).toBe("");
    const page = home(map);
    expect(page).toContain("Open the carer brief");
    expect(page).not.toMatch(/Open the shared rules|another home|The shared rules for both homes/);
    // With two-homes closed, the heading names only what opens: the menu's name for the brief (CLM-3982, w3-carer).
    expect(page).toContain(CARER_HEADING);
    expect(page).not.toContain("Carers and other homes");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).toContain("Print a carer brief for tonight");
  });

  it("prints tonight's brief without names, numbers or the word itself, with 999 first and 101 only as the fallback", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer,w3-two-homes");
    const page = brief(markDone(timed(family()), "codeword", 1, day));
    expect(page).toContain("Carer brief · School night");
    expect(page).toContain("While you're looking after the children");
    expect(page).toContain("Phones away by 8.30 pm.");
    expect(page).toContain("Phones not before 7.15 am tomorrow morning.");
    expect(page).toContain("The dinner table");
    expect(page).toContain("Child 1 · Age 11 to 12 Devices: iPhone, Nintendo Switch Phone charges overnight in the kitchen.");
    expect(page).toContain("We have a family code word.");
    expect(page).toContain("Stop and call us back on a number written on this sheet.");
    expect(page).toContain("call 999 first");
    expect(page).toContain(`${GIVER} Write their name and number here Co-parent`);
    expect(page).toContain("If anyone is in immediate danger or badly hurt, call 999 first. If something else feels wrong, stop and call the parent on a number written on this sheet.");
    expect(page).toContain("You don't need to look through anyone's phone or messages.");
    const fallback = "Call 999 if a child is in immediate danger. Otherwise, if you can't reach the parent and you're worried about a child's safety, or if you suspect abuse, call the police on 101 or contact local children's social services (in Northern Ireland, the Gateway team at the local Health and Social Care Trust).";
    expect(page).toContain(fallback);
    expect(page).toContain("Don't open, save, screenshot, copy or forward a nude or sexual image of anyone under 18, even to show us.");
    expect(page.replace("If anyone is in immediate danger or badly hurt, call 999 first.", "").replace(fallback, "")).not.toMatch(FORBIDDEN);
    expect(page).not.toMatch(/href=|https?:|\b\d{5,}\b/);
    expect(page).not.toMatch(/\bYou\b(?! don't)|your child/);
  });

  it("asks for tonight's time by hand when none is agreed, and says when no code word is agreed", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer,w3-two-homes");
    const one = updatePerson(startMap({ adults: [], children: ["5-10"], older: [] }, day), "p2", { devices: ["ipad"] });
    const page = brief(one);
    expect(page).toContain("While you're looking after our child");
    expect(page).toContain("No phone time is set on our map for tonight.");
    expect(page).toContain("We haven't agreed a family code word yet.");
    expect(page).not.toContain("Phone-free places");
    expect(page).not.toContain("Phones not before");
    // Without the times copy, no agreed time shows even when one is saved.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,w3-carer,w3-two-homes");
    expect(brief(timed(family()))).not.toContain("8.30 pm");
  });

  it("shows the shared rules with the caregiver sheet's answers, or a route to fill it in", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer,w3-two-homes");
    const map = setHomes(timed(family()), "p4", "two");
    const empty = rules(map);
    expect(empty).toContain("What stays the same in both homes");
    expect(empty).toContain("Go through them with the co-parent at handover, so both homes say the same thing.");
    expect(empty).toContain("Child 2 · Age 13 to 14");
    expect(empty).not.toContain("Child 1");
    expect(empty).toContain("School nights: phones away by 8.30 pm");
    expect(empty).toContain("School mornings: phones not before 7.15 am");
    expect(empty).toContain("Fill in the caregiver and two-home sheet");
    expect(empty).not.toMatch(FORBIDDEN);
    const filled = rules(map, sheetLines(sheetFields, { handover: "travel", requests: "joint", same: "help", change: "tell" }));
    expect(filled).toContain("If coordination is safe and allowed, when would it help? Before the child travels between homes");
    expect(filled).toContain("Change the caregiver and two-home sheet");
    const alone = rules(setHomes(timed(startMap({ adults: [], children: ["11-12"], older: [] }, day)), "p2", "two"));
    expect(alone).toContain("Go through them with the adult in the other home at handover");
  });

  it("opens both from the household page and the brief from the Today dashboard", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer,w3-two-homes");
    const one = home(timed(family()));
    expect(one).toContain("Open the carer brief");
    expect(one).not.toContain("Open the shared rules for both homes");
    expect(one).toContain("If a child also spends time in another home, choose that when you edit them on the map.");
    const two = home(setHomes(timed(family()), "p3", "two"));
    expect(two).toContain("Open the shared rules for both homes");
    expect(two).toContain("Also spends time in another home");
    // Both open: the earlier heading fits again.
    expect(two).toContain("Carers and other homes");
    expect(two).not.toContain(CARER_HEADING);
    const glance = renderToStaticMarkup(<Glance map={timed(family())} viewer={null} today={day} />);
    expect(glance).toContain('href="/library/household#carer-brief"');
    expect(text(glance)).toContain("Print a carer brief for tonight");
    // No children: nothing to brief a carer about.
    const adults = startMap({ adults: ["partner"], children: [], older: [] }, day);
    expect(home(adults)).not.toContain("Carers and other homes");
    expect(renderToStaticMarkup(<Glance map={adults} viewer={null} today={day} />)).not.toContain("carer-brief");
  });
});
