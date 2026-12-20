import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChildHome } from "../../components/household/ChildCard";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { Glance } from "../../components/household/HouseholdGlance";
import { AI_TOOLS, APPS, DEVICES, FREE_PLACES, SHARED, keys } from "../../lib/household/catalogue";
import { deviceStatuses } from "../../lib/household/device-status";
import { ASKS, WORRIES, childCardShown, trustedFor } from "../../lib/household/kids";
import { allActions, buildPlan } from "../../lib/household/plan";
import {
  MARKS_SLICE, MAX_CHECK_INS, MAX_MAP_CHARS, SLICE, addPerson, joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, removePerson,
  setRoutine, splitHousehold, startMap, tagEveryone, toggleTrusted, updatePerson, type HouseholdMap,
} from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { mergeHousehold } from "../../lib/sync/merge";

const day = "2026-12-11"; // a Friday
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/\s+/g, " ");
const family = () => startMap({ adults: ["partner"], children: ["11-12"], older: ["grandparent"] }, day);
const pack = (m: HouseholdMap) => { const [map, marks] = splitHousehold(m); return { map, marks }; };
function save(map: HouseholdMap) {
  const slices = storeHousehold({}, map);
  return joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
}

describe("trusted grown-ups", () => {
  it("are kept for children only, in order, up to four, and never empty", () => {
    let map = toggleTrusted(toggleTrusted(family(), "p3", "p2"), "p3", "teacher");
    expect(save(map).people[2].trusted).toEqual(["p2", "teacher"]);
    expect(toggleTrusted(map, "p2", "p1").people[1].trusted).toBeUndefined(); // an adult has no list
    map = toggleTrusted(toggleTrusted(map, "p3", "p4"), "p3", "other");
    expect(toggleTrusted(map, "p3", "p1").people[2].trusted).toHaveLength(4);
    map = toggleTrusted(toggleTrusted(toggleTrusted(toggleTrusted(map, "p3", "p2"), "p3", "teacher"), "p3", "p4"), "p3", "other");
    expect("trusted" in map.people[2]).toBe(false);
  });

  it("rejects another child, the child themself, someone not on the map and any free text", () => {
    const base = addPerson(family(), "child", day, "13-14");
    const [map] = splitHousehold(base);
    const withTrusted = (trusted: unknown, id = "p3") => readHouseholdMap({ ...map, people: map.people.map(p => p.id === id ? { ...p, trusted } : p) });
    expect(withTrusted(["p2", "teacher"])).not.toBeNull();
    expect(withTrusted(["p5"])).toBeNull(); // the other child
    expect(withTrusted(["p3"])).toBeNull();
    expect(withTrusted(["p9"])).toBeNull();
    expect(withTrusted(["Auntie Sue"])).toBeNull();
    expect(withTrusted([])).toBeNull();
    expect(withTrusted(["p2", "p2"])).toBeNull();
    expect(withTrusted(["p3"], "p2")).toBeNull(); // adults have no list
  });

  it("drops a removed grown-up from every list, locally and in a shared-plan merge", () => {
    const map = toggleTrusted(toggleTrusted(family(), "p3", "p4"), "p3", "teacher");
    expect(removePerson(map, "p4").people[2].trusted).toEqual(["teacher"]);
    expect("trusted" in removePerson(toggleTrusted(family(), "p3", "p4"), "p4").people[2]).toBe(false);
    const merged = mergeHousehold(pack(map), pack(removePerson(map, "p4")), pack(toggleTrusted(map, "p3", "p2")));
    // Both sides changed the child, so theirs is kept (as for any clash), without the grown-up who was removed.
    expect(merged.value.map.people.find(p => p.id === "p3")?.trusted).toEqual(["teacher", "p2"]);
  });
});

describe("sign-in health and device status", () => {
  it("asks grown-ups with a main account to turn on two-step sign-in, never children", () => {
    let map = updatePerson(updatePerson(family(), "p1", { account: "apple" }), "p3", { account: "google" });
    map = updatePerson(map, "p4", { account: "none" });
    const keys = allActions(map).map(a => a.key).filter(k => k.startsWith("twostep:"));
    expect(keys).toEqual(["twostep:p1"]);
    expect(allActions(map).find(a => a.key === "twostep:p1")?.title).toBe("Turn on two-step sign-in for your Apple Account");
  });

  it("reopens two-step sign-in when the main account changes", () => {
    let map = markDone(updatePerson(family(), "p1", { account: "apple" }), "twostep:p1", 1, day);
    expect(buildPlan(map, day).actions.find(a => a.key === "twostep:p1")?.status).toBe("done");
    map = save(updatePerson(map, "p1", { account: "google" }));
    expect(buildPlan(map, day).actions.find(a => a.key === "twostep:p1")?.status).toBe("open");
    expect(save(updatePerson(markDone(map, "twostep:p1", 1, day), "p1", { devices: ["iphone"] })).marks["twostep:p1"]).toBe(`${day}/1`);
  });

  it("gives a status only to the phone and tablet the plan's checks cover", () => {
    const map = markDone(updatePerson(family(), "p3", { devices: ["ipad", "android-tablet", "iphone", "android-phone"] }), "tablet:p3", 1, day);
    expect(deviceStatuses(buildPlan(map, day), map.people[2]).map(s => [s.device, s.state])).toEqual([["ipad", "checked"], ["iphone", "not-checked"]]);
  });

  it("reads each device's set-up status from the plan, with the next look once checked", () => {
    let map = updatePerson(family(), "p3", { devices: ["iphone", "switch"] });
    let statuses = deviceStatuses(buildPlan(map, day), map.people[2]);
    expect(statuses.map(s => [s.label, s.state])).toEqual([["iPhone", "not-checked"], ["Nintendo Switch", "not-checked"]]);
    map = markDone(map, "phone:p3", 1, day);
    statuses = deviceStatuses(buildPlan(map, day), map.people[2]);
    expect(statuses[0]).toMatchObject({ state: "checked", nextLook: "2027-04-10" });
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("iPhone: settings checked, next look 10 Apr");
    expect(page).toContain("Nintendo Switch: settings not checked yet");
  });
});

describe("the child's card", () => {
  const home = (map: HouseholdMap, childCard: boolean) => text(renderToStaticMarkup(
    <ViewerProvider viewer={null} flags={{ syncOn: false, shared: false, corrections: false, childCard }}>
      <MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} />
    </ViewerProvider>));

  it("is held: shown only on the preview site or with LAUNCH_ALL, and never as its own route", () => {
    expect(childCardShown(undefined)).toBe(false);
    expect(childCardShown("1")).toBe(true);
    expect(home(family(), false)).not.toContain("Your child's card");
    expect(home(family(), true)).toContain("Open the card for your child");
    expect(text(renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} />))).not.toContain("child's card");
    expect(text(renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} childCard />))).toContain("Open your child's card");
  });

  it("shows the child's times, places and trusted grown-ups by role, never a name", () => {
    let map = updatePerson(family(), "p3", { away: "20:00" });
    map = setRoutine(map, "p3", "weekend", "21:00");
    map = toggleTrusted(toggleTrusted(map, "p3", "p4"), "p3", "teacher");
    map = { ...map, free: ["table"] };
    const page = text(renderToStaticMarkup(<ChildHome map={map} child={map.people[2]} today={day} />));
    expect(page).toContain("Tonight: phone away at 21:00");
    expect(page).toContain("School nights: 20:00");
    expect(page).toContain("Phone-free for everyone: the dinner table.");
    expect(page).toContain("Your grandparent");
    expect(page).toContain("A teacher at school");
    expect(page).toContain("You won't be in trouble for telling.");
    expect(page).not.toMatch(/\b(safe|safer|protected|guarantee|KeepWise will|we will contact)\b/i);
  });

  it("falls back to the grown-up who set up the plan when no trusted grown-up is chosen", () => {
    expect(trustedFor(family(), family().people[2])).toEqual(["The grown-up who set up your family plan"]);
  });

  it("sends every worry to a trusted grown-up and keeps asks as cards to show, with fixed words only", () => {
    for (const { steps } of Object.values(WORRIES)) expect(steps.join(" ")).toMatch(/grown-up you trust/);
    for (const { card } of Object.values(ASKS)) expect(card).toMatch(/[?.]$/);
  });
});

it("fits the largest household with routines, places and trusted lists inside the slice limit", () => {
  for (const older of [0, 1, 7]) {
    const start = startMap({ adults: [], children: Array(7 - older).fill("13-14"), older: Array(older).fill("other-relative") }, day);
    const map = { ...start, shared: keys(SHARED), checkIns: Array(MAX_CHECK_INS).fill(day), mode: "holiday", free: keys(FREE_PLACES),
      log: Array(20).fill("2026-12-11 own app:p91:roblox p90"),
      people: tagEveryone(start).people.map((p, i) => ({
        ...p, id: `p${90 + i}`, devices: keys(DEVICES), apps: keys(APPS), ai: keys(AI_TOOLS), swapped: day, account: "microsoft", recovery: i ? "p90" : "self", checksWith: i ? "p90" : "outside",
        ...(p.role === "older" && { relation: "other-relative" }),
        ...(p.role === "child" && { charge: "not-decided", away: "not-decided", trusted: ["p90", "teacher", "other"] }),
        ...(p.role !== "older" && { routine: { weekend: "not-decided", holiday: "not-decided", morning: "not-decided" } }),
      })) } as HouseholdMap;
    const [stored] = splitHousehold(map);
    expect(JSON.stringify(stored).length).toBeLessThanOrEqual(MAX_MAP_CHARS);
    expect(readHouseholdMap(stored)).not.toBeNull();
  }
});
