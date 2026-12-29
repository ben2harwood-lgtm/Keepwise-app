import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { ChildSheet } from "../../components/household/ChildCard";
import { MapHome } from "../../components/household/MapHome";
import { ViewerProvider } from "../../components/household/viewer";
import { Glance } from "../../components/household/HouseholdGlance";
import { AI_TOOLS, APPS, DEVICES, FREE_PLACES, SHARED, keys } from "../../lib/household/catalogue";
import { deviceStatuses } from "../../lib/household/device-status";
import { ASKS, WORRIES, childCardShown, standingHelp } from "../../lib/household/kids";
import { actionName, allActions, buildPlan, twoStepSources } from "../../lib/household/plan";
import {
  MARKS_SLICE, MAX_CHECK_INS, MAX_MAP_CHARS, SLICE, addPerson, joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, removePerson,
  replacePhone, setFamilyTime, setLater, splitHousehold, startMap, tagEveryone, updatePerson, type HouseholdMap,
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

beforeEach(() => {
  vi.stubEnv("KEEPWISE_RELEASE", "r1");
  vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "child,dashboard,times,provider");
  twoStepSources.apple.checkedOn = day;
  twoStepSources.google.checkedOn = day;
});
afterEach(() => {
  vi.unstubAllEnvs();
  delete twoStepSources.apple.checkedOn;
  delete twoStepSources.google.checkedOn;
});

describe("legacy trusted grown-ups", () => {
  function legacy(trusted: NonNullable<HouseholdMap["people"][number]["trusted"]>) {
    const map = family();
    map.people[2].trusted = trusted;
    return map;
  }

  it("preserves the private original in order, accepting no more than four", () => {
    expect(save(legacy(["p2", "teacher"])).people[2].trusted).toEqual(["p2", "teacher"]);
    expect(readHouseholdMap(pack(legacy(["p2","teacher","p4","other"])).map)).not.toBeNull();
    expect(readHouseholdMap(pack(legacy(["p2","teacher","p4","other","p1"])).map)).toBeNull();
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
    const map = legacy(["p4", "teacher"]);
    expect(removePerson(map, "p4").people[2].trusted).toEqual(["teacher"]);
    expect("trusted" in removePerson(legacy(["p4"]), "p4").people[2]).toBe(false);
    const merged = mergeHousehold(pack(map), pack(removePerson(map, "p4")), pack(legacy(["p4", "teacher", "p2"])));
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

  it("links only a dated provider path and never relabels old history", () => {
    const map = updatePerson(family(), "p1", {account:"google"});
    const action = allActions(map).find(a => a.key === "twostep:p1")!;
    expect(action.link?.href).toBe("https://support.google.com/accounts/answer/185839?hl=en");
    expect(action.link?.label).toContain(day);
    expect(action.steps.join(" ")).toContain("Security & sign-in.");
    expect(actionName(map, action.key, new Map([[action.key,action.title]]))).not.toContain("Google");
    expect(allActions(updatePerson(map, "p1", {account:"microsoft"})).some(a => a.key === action.key)).toBe(false);
    expect(twoStepSources.microsoft.steps.join(" ")).toContain("Manage how I sign in.");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    expect(allActions(map).some(a => a.key === action.key)).toBe(false);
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
    expect(page).toContain("iPhone · Marked done on 11 Dec · Review 10 Apr");
    expect(page).toContain("Nintendo Switch · No check recorded");
    expect(page).not.toContain("settings checked");
  });

  it("counts every device in an unchecked console group, even though its action has one status row", () => {
    const map = updatePerson(family(), "p3", { devices: ["iphone", "android-phone", "switch", "xbox"] });
    const dashboard = (m: HouseholdMap, today = day) => text(renderToStaticMarkup(<Glance map={m} viewer={null} today={today} />));
    expect(dashboard(map)).toContain("4 people · 4 devices · 4 to check");
    expect(deviceStatuses(buildPlan(map, day), map.people[2])).toHaveLength(2);
    const checked = save(markDone(map, "console:p3", 1, day));
    expect(dashboard(checked)).toContain("4 people · 4 devices · 2 to check");
    expect(dashboard(checked, "2027-06-11")).toContain("4 people · 4 devices · 4 to check");
    const deferred = setLater(map, "console:p3", "2026-12-19");
    expect(dashboard(deferred)).toContain("4 people · 4 devices · 2 to check");
  });

  it("shows a replacement iPhone as due on return, keeps the other child's check and only clears the due count on a new mark", () => {
    const tomorrow = "2026-12-12";
    let map = addPerson(family(), "child", day, "13-14");
    map = updatePerson(updatePerson(map, "p3", { devices: ["iphone"] }), "p5", { devices: ["android-phone"] });
    map = save(markDone(markDone(map, "phone:p3", 1, day), "phone:p5", 1, day));
    const dashboard = (m: HouseholdMap, today: string) => text(renderToStaticMarkup(<Glance map={m} viewer={null} today={today} />));
    const before = dashboard(map, day);
    expect(before).toContain("5 people · 2 devices · 0 to check");
    expect(before).toContain("iPhone · Marked done on 11 Dec");
    expect(before).toContain("Android phone · Marked done on 11 Dec");
    const replaced = save(replacePhone(map, "p3", "iphone", tomorrow));
    const plan = buildPlan(replaced, tomorrow);
    expect(plan.actions.find(a => a.key === "phone:p3")).toMatchObject({ status: "updated", doneOn: day, swapped: tomorrow });
    expect(plan.actions.find(a => a.key === "phone:p5")).toMatchObject({ status: "done", doneOn: day });
    const returned = dashboard(replaced, tomorrow);
    expect(returned).toContain("5 people · 2 devices · 1 to check");
    expect(returned).toContain("iPhone · time to look again");
    expect(returned).not.toContain("iPhone · Marked done on");
    expect(returned).toContain("Android phone · Marked done on 11 Dec");
    const rechecked = dashboard(save(markDone(replaced, "phone:p3", 1, tomorrow)), tomorrow);
    expect(rechecked).toContain("5 people · 2 devices · 0 to check");
    expect(rechecked).toContain("iPhone · Marked done on 12 Dec");
    expect(rechecked).toContain("Android phone · Marked done on 11 Dec");
  });

  it("labels the console group once and identifies uncovered devices", () => {
    const map = updatePerson(family(), "p3", { devices: ["iphone","android-phone","switch","xbox"] });
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={day} />));
    expect(page).toContain("Consoles · Nintendo Switch, Xbox · No check recorded");
    expect(page).toContain("Android phone · No check recorded");
  });
});

describe("the child's card", () => {
  const home = (map: HouseholdMap, childCard: boolean) => text(renderToStaticMarkup(
    <ViewerProvider viewer={null} flags={{ syncOn: false, shared: false, corrections: false, childCard }}>
      <MapHome map={map} today={day} justMade={false} save={() => true} clear={() => {}} />
    </ViewerProvider>));

  it("requires approval even on a preview and never appears on an ordinary build", () => {
    expect(childCardShown(undefined)).toBe(false);
    expect(childCardShown("1")).toBe(true);
    expect(home(family(), false)).not.toContain("Your child's card");
    expect(home(family(), true)).toContain("Open the card for your child");
    expect(text(renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} />))).not.toContain("child's card");
    expect(text(renderToStaticMarkup(<Glance map={family()} viewer={null} today={day} childCard />))).toContain("Open your child's card");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "");
    expect(childCardShown("1")).toBe(false);
    expect(home(family(), true)).not.toContain("Your child's card");
    expect(renderToStaticMarkup(<ChildSheet />)).toBe("");
  });

  it("prints standing help and blank space with no inferred helper or selection, even after removal", () => {
    const map = setFamilyTime(family(), "weekend", "21:00");
    map.free = ["table"];
    const before = renderToStaticMarkup(<ChildSheet {...map} />);
    map.people[2].trusted = ["p4"];
    for (const plan of [map, removePerson(map, "p4")]) {
      expect(renderToStaticMarkup(<ChildSheet {...plan} />)).toBe(before);
      expect(home(plan, false)).not.toMatch(/Trusted grown-ups/);
    }
    expect(before).toContain("Weekend nights · 21:00");
    expect(before).toContain("The dinner table");
    expect(before).toContain("________");
    expect(before).not.toMatch(/<button|<a |<select|grandparent|partner|plan maker|Tonight|lesson|download|worry-steps/i);
    for (const line of standingHelp) expect(before).toContain(line);
  });

  it("offers help outside the home even if the first adult is causing harm and never prompts a copy", () => {
    for (const {steps} of Object.values(WORRIES)) {
      expect(steps.join(" ")).toContain("If they’re part of the problem or don’t listen, tell another grown-up, like a teacher.");
      expect(steps.join(" ")).toContain("Don’t copy or share pictures.");
      expect(steps.join(" ")).not.toMatch(/screenshot|in trouble|put right|go to:/i);
    }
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
