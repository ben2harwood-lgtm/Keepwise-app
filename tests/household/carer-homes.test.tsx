import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { claims } from "../../content/claims/register.json";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CARER_SAFETY, CarerBrief, SharedRules, TWO_HOMES_SAFETY } from "../../components/household/CarerBrief";
import { Glance } from "../../components/household/HouseholdGlance";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { CARER_HEADING, GIVER, carerBrief, defaultPicks, sharedRules, sheetLines, twoHomeChildren } from "../../lib/household/carer";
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
    const one = family();
    const two = setHomes(one, "p3", "two");
    expect(two.people.find((p) => p.id === "p3")!.homes).toBe("two");
    expect(save(two)).toEqual(two);
    const back = setHomes(two, "p3", "one");
    expect("homes" in back.people.find((p) => p.id === "p3")!).toBe(false);
    expect(save(back)).toEqual(one);
    // An adult can't be marked, and the reader refuses it from a saved copy too.
    expect(setHomes(one, "p2", "two")).toEqual(one);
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
  it("reads tonight's time, the agreed morning time and the phone-free places", () => {
    const brief = carerBrief(timed(family()), day);
    expect(brief).toMatchObject({ night: "school", tonight: "20:30", morning: "07:15", free: ["The dinner table"] });
    // Friday night is the weekend. The morning time still shows, under "If tomorrow is a school day": a weekday guess
    // misses INSET days and term changes (Astra B04 J04-12).
    expect(carerBrief(timed(family()), "2026-12-11")).toMatchObject({ night: "weekend", tonight: "21:30", morning: "07:15" });
    expect(carerBrief(setFamilyTime(family(), "school", "not-decided"), day).tonight).toBeUndefined();
  });

  it("names children as a carer reads them, and lists no adult from the map to call (Astra B04 J04-6)", () => {
    const brief = carerBrief(family(), day);
    // The other adults are only offered in the screen-only picker, unticked (Astra B46 J13-B4, B47 J14-B6).
    expect(brief.adults).toEqual([{ id: "p1", label: GIVER, giver: true },
      { id: "p2", label: "Co-parent", giver: false }, { id: "p5", label: "Grandparent", giver: false }]);
    expect(defaultPicks(brief)).toEqual(["p1"]);
    expect(defaultPicks(carerBrief(family(), day, "p2"))).toEqual(["p2"]);
    // Being on the map says nothing about whether an adult is one to call: only the adult who printed it.
    expect(brief.ask).toEqual([GIVER]);
    expect(carerBrief(family(), day, "p2").ask).toEqual([GIVER]);
    expect(brief.children.map((c) => [c.label, c.age, c.devices, c.charge])).toEqual([
      ["Child 1", "11 to 12", ["iPhone", "Nintendo Switch"], "the kitchen"],
      ["Child 2", "13 to 14", ["Android phone"], undefined],
    ]);
    expect(JSON.stringify({ ...brief, adults: [] })).not.toMatch(/"You"|your child|Co-parent|Grandparent/);
  });

  it("never says whether a code word exists (Astra B04 J04-7)", () => {
    expect("codeWord" in carerBrief(family(), day)).toBe(false);
    expect(JSON.stringify(carerBrief(markDone(family(), "codeword", 1, day), day))).toBe(JSON.stringify(carerBrief(family(), day)));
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

  const CARER = "dashboard,times,w3-carer,carer-safety";
  const BOTH = "dashboard,times,w3-carer,carer-safety,w3-two-homes,two-homes-safety";

  it("opens the carer brief on its own switch, without the two-homes page", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", CARER);
    const map = setHomes(timed(family()), "p3", "two");
    expect(brief(map)).toContain("Carer brief · School night · Thu 10 Dec");
    expect(rules(map).trim()).toBe("");
    const page = home(map);
    expect(page).toContain("Open the carer brief");
    expect(page).toContain("Print a brief for a babysitter, grandparent or carer using the choices on your map.");
    expect(page).not.toMatch(/one-page|Open the rules to discuss|another home|The shared rules for both homes/);
    // With two-homes closed, the heading names only what opens: the menu's name for the brief (CLM-3982, w3-carer).
    expect(page).toContain(CARER_HEADING);
    expect(page).not.toContain("Carers and other homes");
    expect(text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />))).toContain("Print a carer brief for tonight");
    // Without its safety lines the brief never shows, even with w3-carer (Astra B04).
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,w3-carer");
    expect(brief(map).trim()).toBe("");
  });

  it("puts 999 first, before any routine, and prints no names, numbers, code word status or call-back to a parent", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", CARER);
    const plain = (line: string) => line.replace(/[’‘]/g, "'");
    const whole = plain(brief(markDone(timed(family()), "codeword", 1, day)));
    // What prints: from the kicker on. The picker above it is screen only (Astra B46, B47).
    const page = whole.slice(whole.indexOf("Carer brief ·"));
    // J04-1: the first instruction under the title, before the phone rules and anything about calls.
    const first = page.indexOf(plain(CARER_SAFETY.first));
    // No child is ticked yet, so the heading claims no child is in the carer's care (Astra R40 J01-15).
    expect(page).not.toMatch(/While you're looking after/);
    expect(first).toBeGreaterThan(page.indexOf("Tonight's carer brief"));
    // The "Tonight" section, not the heading "Tonight's carer brief".
    expect(page.search(/Tonight(?!')/)).toBeGreaterThan(-1);
    expect(first).toBeLessThan(page.search(/Tonight(?!')/));
    expect(first).toBeLessThan(page.indexOf(plain(CARER_SAFETY.calls)));
    expect(page).toContain("Phones away by 8.30 pm.");
    expect(page).toContain(plain(CARER_SAFETY.morning) + " 7.15 am.");
    expect(page).toContain("The dinner table");
    // No child is printed until the adult ticks them (Astra B46 J13-B5, B47 J14-B6; tests/household/carer-picks.test.tsx).
    expect(page).not.toContain("Child 1 · Age");
    // J04-2, J04-7: one line for every family; no code word status.
    expect(page).toContain(plain(CARER_SAFETY.callsHeading) + " " + plain(CARER_SAFETY.calls));
    expect(page).not.toMatch(/We have a family code word|haven't agreed a family code word|call us back|Family code word/);
    // J04-3: no "call the parent" first; help straight away, even if a parent answers.
    expect(page).not.toMatch(/call the parent|rather you called/);
    for (const line of [CARER_SAFETY.tells, CARER_SAFETY.night, CARER_SAFETY.picture, CARER_SAFETY.already]) expect(page).toContain(plain(line));
    // J04-6: only the adult who printed it, with space to write a name and number.
    expect(page).toContain(`${GIVER} Write their name and number here`);
    expect(page).not.toMatch(/Co-parent|Grandparent/);
    // J04-8, J04-10: the privacy and printer notes, never "sends nothing".
    expect(whole).toContain(plain(CARER_SAFETY.privacy));
    expect(whole).toContain(plain(CARER_SAFETY.printer));
    expect(page).not.toMatch(/sends nothing|one-page/);
    expect(page).toContain("You don't need to look through anyone's phone or messages.");
    expect(page).not.toMatch(/href=|https?:/);
    expect(page.replace(/0800 197 9995/, "")).not.toMatch(/\b\d{5,}\b/);
    expect(page).not.toMatch(/\bsafe\b|safer|protected|guarantee/i);
    expect(page).not.toMatch(/\bYou\b(?! don't| did the right thing| can also contact children’s social services| can also contact children's social services)|your child/);
  });

  it("leads with Ben's signed 999 line, then the line for someone seriously hurt or ill, keeps the safeguarding lines in order, and adds Childline (Astra B46, B47)", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", CARER);
    const plain = (line: string) => line.replace(/[’‘]/g, "'");
    const page = plain(brief(timed(family())));
    const first = "Call 999 now if anyone is in immediate danger, a crime is happening now, or someone is seriously hurt or dangerously ill. Tell them where you are. Follow their instructions.";
    const signed = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
    expect(CARER_SAFETY.first).toBe(first);
    expect(CARER_SAFETY.signed).toBe(signed);
    // Ben's signed line leads, Astra's line (seriously hurt or ill) follows it (shared words part 1).
    expect(page).toContain("Tonight's carer brief Emergency " + signed + " " + first);
    expect(page).not.toMatch(/badly hurt|call 999 first/);
    // Nothing tells the carer to call the parent first; the disclosure line comes before the night route.
    expect(page.indexOf(plain(CARER_SAFETY.tells))).toBeLessThan(page.indexOf(plain(CARER_SAFETY.night)));
    expect(page).toContain("Regional Emergency Social Work Service on 0800 197 9995 at other times.");
    // Astra R40 J01-9: the later child-safety line starts with the same 999 cases as the first, so a crime happening now
    // is never sent to 101; then the paper Northern Ireland 101 line (shared words item 4; R39 J01-2, W3.13).
    // Astra roll-14 Q07 J01-1: shared item 0 after the medical line, so a serious crime that has just happened is a 999 call.
    expect(plain(CARER_SAFETY.night)).toMatch(/^If someone is seriously hurt or dangerously ill, call 999 now\. Call 999 now if anyone is in immediate danger, someone is using or threatening violence, a crime is happening now, or a serious crime is about to happen or has just happened\. If it isn't an emergency, call the police on 101 now\. Don't wait for a helpline to open\. /);
    expect(page).toContain("In Northern Ireland, Tesco Mobile and giffgaff customers should call 028 9065 0222 wherever this sheet says 101.");
    expect(page.indexOf("028 9065 0222")).toBeGreaterThan(page.indexOf("police on 101"));
    expect(page).not.toMatch(/Otherwise call the police on 101|Call 999 if they're in immediate danger/);
    expect(page).toContain("If you're under 19, you can call Childline free, any time, on 0800 1111, or chat at childline.org.uk.");
    // One callback rule only.
    expect(page.match(/number you already know is theirs/g)).toHaveLength(1);
    expect(page).not.toMatch(/Unusual request\?|number in the message/);
  });

  it("says tonight's time isn't shown when none is agreed, or while the times wording is closed (J04-11, J05-24)", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", CARER);
    const one = updatePerson(startMap({ adults: [], children: ["5-10"], older: [] }, day), "p2", { devices: [] });
    const page = brief(one);
    expect(page).toContain("Tonight's carer brief");
    expect(page).toContain(CARER_SAFETY.noTime.replace(/’/g, "'"));
    // A child prints only once ticked; "No devices listed for this child." is checked in carer-picks.test.tsx.
    expect(page).not.toMatch(/No phone time is set|No devices on our map|Phone-free places|phones stay away until/);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,w3-carer,carer-safety");
    const closed = brief(timed(family()));
    expect(closed).not.toContain("8.30 pm");
    expect(closed).toContain(CARER_SAFETY.noTime.replace(/’/g, "'"));
  });

  it("shows the shared rules as rules to discuss, shared only without risk (J04-9)", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", BOTH);
    const map = setHomes(timed(family()), "p4", "two");
    const empty = rules(map);
    expect(empty).toContain("Rules to discuss What we could agree across both homes");
    expect(empty).toContain(TWO_HOMES_SAFETY.share);
    expect(empty).not.toMatch(/at handover|What stays the same|say the same thing/);
    expect(empty).toContain("Child 2 · Age 13 to 14");
    expect(empty).not.toContain("Child 1");
    expect(empty).toContain("School nights: phones away by 8.30 pm");
    expect(empty).toContain("School mornings: phones not before 7.15 am");
    expect(empty).toContain("Fill in the caregiver and two-home sheet");
    expect(empty).not.toMatch(FORBIDDEN);
    const filled = rules(map, sheetLines(sheetFields, { handover: "travel", requests: "joint", same: "help", change: "tell" }));
    expect(filled).toContain("If coordination is safe and allowed, when would it help? Before the child travels between homes");
    expect(filled).toContain("Change the caregiver and two-home sheet");
    // Without its own lines, or the brief's, the view stays closed.
    for (const copy of ["dashboard,times,w3-carer,carer-safety,w3-two-homes", "dashboard,times,w3-carer,w3-two-homes,two-homes-safety"]) {
      vi.stubEnv("KEEPWISE_DASHBOARD_COPY", copy);
      expect(rules(map).trim()).toBe("");
    }
  });

  it("opens both from the household page and the brief from the Today dashboard", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", BOTH);
    const one = home(timed(family()));
    expect(one).toContain("Open the carer brief");
    expect(one).not.toContain("Open the rules to discuss");
    expect(one).toContain("If a child also spends time in another home, choose that when you edit them on the map.");
    const two = home(setHomes(timed(family()), "p3", "two"));
    expect(two).toContain("Open the rules to discuss");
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

describe("Where the phone stays overnight (fire advice, CLM-422-361, CLM-422-320)", () => {
  it("never says the phone charges overnight, whatever overnight-place's state (Astra R39 J01-3, R40 J01-10)", async () => {
    const { overnightLine } = await import("../../components/household/CarerBrief");
    for (const groups of ["dashboard,times,child", "dashboard,times,child,overnight-place"]) {
      vi.stubEnv("KEEPWISE_DASHBOARD_COPY", groups);
      expect(overnightLine("the kitchen")).toBe("Phone stays overnight in the kitchen.");
    }
    // The sheets' words sit in carer-safety's CLM-422-320, which both sheets need, so they never show before it opens.
    const row = claims.find((c) => c.id === "CLM-422-320")!;
    expect(row.owner).toBe("KW-352/carer-safety");
    expect(row.fixedParts).toContain("Phone stays overnight in");
    expect(JSON.stringify(claims.filter((c) => c.status !== "withdrawn").map((c) => [c.wording, c.fixedParts ?? [], (c as { lines?: string[] }).lines ?? []]))).not.toContain("charges overnight in");
    expect(readFileSync("components/household/CarerBrief.tsx", "utf8")).not.toMatch(/charges overnight/);
    vi.unstubAllEnvs();
  });
});
