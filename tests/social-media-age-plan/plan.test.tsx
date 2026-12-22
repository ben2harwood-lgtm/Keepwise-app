import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseCapabilityManifest } from "../../contracts/capability";
import { capabilityVisible } from "../../features/_shell/catalogue";
import { planCalendar } from "../../features/social-media-age-plan/calendar";
import { manifest } from "../../features/social-media-age-plan/manifest";
import { AGES, buildPlan, noticesFor, sourceOrder, STEP_IDS, type Age } from "../../features/social-media-age-plan/plan";
import { APP_IDS, EXPECTED_APPS, OTHER_APPS, expectedApps, rules, sources, type AppId, type Rules } from "../../features/social-media-age-plan/rules";
import {
  MAX_CHILDREN, addChild, addMapChild, answerApps, emptyPlan, leaveOutChild, markStep, readSlice, removeChild, setAge, toggleApp, toggleStep, type PlanState,
} from "../../features/social-media-age-plan/state";
import { MAP_APPS, NOT_ON_MAP, PLAN_SLICE, ageFromBand, bandLabels, currentPlan, newOnMap, planFromMap, savePlan } from "../../features/social-media-age-plan/from-map";
import { openSteps, sameStepFor } from "../../features/social-media-age-plan/progress";
import { fitFor } from "../../features/social-media-age-plan/household";
import { PlannerView } from "../../features/social-media-age-plan/ui/planner";
import { APPS } from "../../lib/household/catalogue";
import { SLICE as MAP_SLICE, splitHousehold, startMap, tagEveryone } from "../../lib/household/state";
import { emptyBackup, parseBackupFile } from "../../lib/member/state";
import { getMemberSchema } from "../../lib/member/content";

const today = "2026-12-22";
const ids = (age: Age, apps: AppId[], day = today, r: Rules = rules) => buildPlan(age, apps, day, r).steps.map(({ id }) => id);
const allText = (age: Age, apps: AppId[], day = today, r: Rules = rules) => JSON.stringify(buildPlan(age, apps, day, r));
const view = (state: PlanState, day = today, r: Rules = rules) =>
  renderToStaticMarkup(<PlannerView state={state} ready message="" today={day} rules={r} change={() => {}} />);

describe("registration", () => {
  it("is one strict entry that ordinary builds leave out", () => {
    expect(parseCapabilityManifest(manifest)).toEqual(manifest);
    expect(capabilityVisible(parseCapabilityManifest(manifest)!, false)).toBe(false);
    expect([...manifest.sourceIds].sort()).toEqual(Object.keys(sources).sort());
    expect([...sourceOrder].sort()).toEqual(Object.keys(sources).sort());
  });
});

describe("agreement with the research hub", () => {
  const digest = JSON.parse(readFileSync("content/research/digests/children-and-the-law-online.json", "utf8"));
  const register = readFileSync("content/research/sources.json", "utf8");
  it("uses the same dates and stage", () => {
    const days = digest.events.map(({ date }: { date: string }) => date);
    for (const day of [rules.consultationEnds, rules.listDue, rules.starts]) expect(days).toContain(day);
    const row = digest.legal.find(({ sourceId }: { sourceId: string }) => sourceId === "draft-under-16-regulations-2027");
    expect(row.date).toBe(rules.starts);
    expect(rules.stage === "draft").toBe(row.status === "laid");
  });
  it("names the same expected apps", () => {
    const statement = JSON.parse(register).sources.flatMap(({ claims }: { claims: { id: string; statement: string }[] }) => claims)
      .find(({ id }: { id: string }) => id === "u16-expected-services").statement as string;
    const named = statement.match(/services such as (.+?) to be covered/)![1].split(/, | and /).sort();
    expect(EXPECTED_APPS.map((id) => expectedApps[id].name).sort()).toEqual(named);
  });
});

describe("the dated plan", () => {
  it("orders steps by day, once each, for every age and app", () => {
    for (const age of AGES) for (const app of [[], ...APP_IDS.map((id) => [id])] as AppId[][]) {
      const { steps } = buildPlan(age, app, today, rules);
      const days = steps.map(({ day }) => day);
      expect(days).toEqual([...days].sort());
      expect(new Set(steps.map(({ id }) => id)).size).toBe(steps.length);
    }
  });
  it("gives each situation its own steps", () => {
    expect(ids("13-15", ["tiktok"])).toEqual(["talk", "touch", "copies", "list", "accounts", "start", "review"]);
    expect(ids("under-13", [])).toEqual(["talk", "list", "review"]);
    expect(ids("13-15", ["messaging", "games"])).toEqual(["talk", "list", "review"]);
    expect(ids("16-17", ["instagram"])).toEqual(["checks", "copies", "list", "start"]);
    expect(ids("13-15", ["other"])).not.toContain("copies");
  });
  it("asks for copies more than 30 days ahead, the longest wait an app gives", () => {
    const { day } = buildPlan("13-15", ["discord"], today, rules).steps.find(({ id }) => id === "copies")!;
    expect((Date.parse(rules.starts) - Date.parse(day)) / 86_400_000).toBeGreaterThan(30);
  });
  it("says which dates are ours and which come from the draft", () => {
    expect(noticesFor(rules, today)[0].text).toMatch(/Ofcom’s list come from the draft\. The other dates are our suggestions/);
  });
  it("gives a copy link for each chosen app only, with the image warning", () => {
    const step = buildPlan("13-15", ["snapchat", "reddit", "games"], today, rules).steps.find(({ id }) => id === "copies")!;
    expect(step.links!.map(({ app }) => app).sort()).toEqual(["reddit", "snapchat"]);
    expect(step.warning).toMatch(/don’t download, copy or share/);
  });
});

describe("what isn't settled", () => {
  it("never states the draft as law", () => {
    for (const age of AGES) {
      const plan = buildPlan(age, [...EXPECTED_APPS], today, rules);
      expect(plan.notices[0].title).toBe("This isn’t law yet, so the date could change");
      const planned = plan.steps.filter(({ id }) => id === "list" || id === "start");
      expect(planned.map(({ when }) => when)).toEqual(["planned", "planned"]);
      expect(planned[1].body[0]).toBe("This date depends on Parliament approving the rules.");
      expect(plan.unsettled[0]).toMatch(/Whether Parliament will approve/);
      expect(JSON.stringify(plan)).not.toMatch(/now law|rules started|will not normally/);
    }
  });
  it("says existing accounts are covered but each app decides what happens to them", () => {
    const text = allText("13-15", ["youtube"]);
    expect(text).toMatch(/cover accounts children already have\. Apps don’t have to delete them/);
    expect(text).toMatch(/What each app will do with accounts/);
  });
  it("warns when nobody has rechecked, or the start day passes while still a draft", () => {
    const titles = (r: Rules, day: string) => noticesFor(r, day).map(({ title }) => title);
    expect(titles(rules, "2027-01-22")).toEqual(["This isn’t law yet, so the date could change"]);
    expect(titles(rules, "2027-01-23")).toEqual(["This page may be out of date", "This isn’t law yet, so the date could change"]);
    expect(titles({ ...rules, checkedOn: "2027-05-20" }, "2027-05-26")).toEqual(["This page may be out of date"]);
  });
  it("changes its words when it becomes law, moves or stops", () => {
    const law: Rules = { ...rules, stage: "law", checkedOn: "2027-03-01" };
    expect(JSON.stringify(sources)).not.toMatch(/draft rules/i);
    expect(noticesFor(law, "2027-03-02")[0].title).toBe("This is now law, and starts on 26 May 2027");
    expect(noticesFor({ ...law, checkedOn: "2027-05-26" }, "2027-05-27")[0].title).toBe("The rules started on 26 May 2027");
    for (const age of AGES) {
      const text = allText(age, [...APP_IDS], "2027-03-02", law);
      expect(text).not.toMatch(/\bwould have\b|Whether Parliament|depends on Parliament|"planned"/);
      expect(text.replace(/Ofcom’s guidance is a draft/g, "")).not.toMatch(/\bdraft\b/);
    }
    expect(buildPlan("13-15", ["x"], today, { ...rules, starts: "2027-09-01" }).steps.find(({ id }) => id === "start")!.day).toBe("2027-09-01");
    const stopped = buildPlan("13-15", ["x"], today, { ...rules, stage: "stopped" });
    expect(stopped.steps).toEqual([]);
    expect(view(setAge(toggleApp(emptyPlan(), 0, "x"), 0, "13-15"), today, { ...rules, stage: "stopped" })).not.toMatch(/Expected to be covered|26 May/);
  });
});

describe("words", () => {
  it("avoids the phrases the voice guide rules out", () => {
    const texts = AGES.flatMap((age) => [allText(age, [...APP_IDS]), allText(age, [])]).join(" ") + JSON.stringify([rules, sources, manifest]);
    expect(texts).not.toMatch(/\bban(?:ned|s)?\b|\bprotected\b|guarantee|\bdays left\b|countdown/i);
    expect(texts.replace(/Kids Online Safety/g, "")).not.toMatch(/keeps? .{0,20}safe\b/i);
  });
});

describe("saved choices", () => {
  const state = toggleStep(setAge(toggleApp(emptyPlan(), 0, "tiktok"), 0, "13-15"), 0, "talk", today);
  it("round-trips through the household backup", () => {
    const schema = { ...getMemberSchema(), sliceReaders: { "social-media-age-plan": readSlice } };
    const backup = emptyBackup(schema);
    if (backup.version !== 2) throw new Error("Expected a sliced backup");
    backup.member.slices["social-media-age-plan"] = state;
    expect(parseBackupFile(JSON.stringify(backup), schema)).toEqual(backup);
  });
  it("fits the slice limit when full", () => {
    let full = emptyPlan();
    for (let i = 0; i < MAX_CHILDREN; i += 1) {
      if (i) full = addChild(full);
      for (const app of APP_IDS) full = toggleApp(full, i, app);
      for (const step of STEP_IDS) full = toggleStep(setAge(full, i, "13-15"), i, step, today);
    }
    full = { version: 1, children: full.children.map((child, i) => ({ ...child, from: `p1${i}@${today}`, seen: [...APP_IDS] })), leftOut: full.children.map((_, i) => `p2${i}@${today}`) };
    expect(addChild(full)).toBe(full);
    expect(readSlice(full)).toEqual(full);
    expect(JSON.stringify(full).length).toBeLessThan(8000);
  });
  it("rejects names, birthdays, unknown apps and repeated marks", () => {
    const [child] = state.children;
    for (const bad of [
      { ...child, name: "Sam" }, { ...child, age: "2012-05-01" }, { ...child, apps: ["bebo"] },
      { ...child, apps: ["x", "x"] }, { ...child, done: [...child.done, ...child.done] }, { ...child, done: [{ step: "talk", day: "soon" }] },
    ]) expect(readSlice({ version: 1, children: [bad] })).toBeNull();
    expect(readSlice({ version: 1, children: [] })).toBeNull();
  });
  it("toggles off, and clearing the last child leaves a blank plan", () => {
    expect(toggleStep(state, 0, "talk", today).children[0].done).toEqual([]);
    expect(toggleApp(state, 0, "tiktok").children[0].apps).toEqual([]);
    expect(removeChild(state, 0)).toEqual(emptyPlan());
  });
});

describe("adding an app later", () => {
  it("opens the app-by-app steps again, so an unsaved account never looks finished", () => {
    const base = toggleApp(setAge(emptyPlan(), 0, "13-15"), 0, "tiktok");
    const ticked = (["talk", "touch", "copies", "accounts"] as const).reduce((s, step) => toggleStep(s, 0, step, today), base);
    const steps = (s: PlanState) => s.children[0].done.map(({ step }) => step);
    expect(steps(toggleApp(ticked, 0, "discord"))).toEqual(["talk"]);
    expect(steps(toggleApp(ticked, 0, "messaging"))).toEqual(steps(ticked));
    expect(steps(toggleApp(ticked, 0, "tiktok"))).toEqual(steps(ticked));
  });
});

describe("calendar file", () => {
  it("holds steps still ahead and nothing about the child", () => {
    const { steps } = buildPlan("13-15", ["tiktok"], "2027-05-01", rules);
    let n = 0;
    const file = planCalendar(steps, "2027-05-01", new Date("2027-05-01T09:00:00Z"), () => `id-${n++}`)!;
    expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(file).toContain("DTSTART;VALUE=DATE:20270526");
    expect(file).not.toMatch(/TikTok|13|16 or/);
    const teen = planCalendar(buildPlan("16-17", ["x"], today, rules).steps, today, new Date(), () => "id")!;
    expect(teen).not.toMatch(/age check/);
    const law = planCalendar(buildPlan("13-15", ["x"], today, { ...rules, stage: "law" }).steps, today, new Date(), () => "id")!;
    const draft = planCalendar(buildPlan("13-15", ["x"], today, rules).steps, today, new Date(), () => "id")!;
    expect(draft).toContain("Planned start of the rules (check the date)");
    expect(law).toContain("Family plan: The rules start");
    expect(planCalendar(steps, "2027-12-01", new Date(), () => "id")).toBeNull();
  });
});

describe("screen", () => {
  it("shows no plan until an age is picked, then dates, marks and sources", () => {
    expect(view(emptyPlan())).not.toMatch(/What to do, and when/);
    const html = view(toggleStep(setAge(toggleApp(emptyPlan(), 0, "tiktok"), 0, "13-15"), 0, "talk", today));
    expect(html).toContain("Marked complete by you on 22 December 2026");
    expect(html).toContain("26 May 2027");
    for (const { href } of Object.values(sources)) expect(html).toContain(href);
  });
  it("marks a step still open after its day as still worth doing", () => {
    expect(view(setAge(emptyPlan(), 0, "13-15"), "2027-02-20")).toContain("Still worth doing");
  });
});

describe("starting from the household map", () => {
  const made = startMap({ adults: [], children: ["13-14", "5-10"], older: ["grandparent"] }, today);
  const [first, second] = made.people.filter(({ role }) => role === "child");
  Object.assign(first, { apps: ["snapchat", "whatsapp", "instagram", "tiktok", "roblox", "minecraft", "banking"], ai: ["my-ai"] });
  Object.assign(second, { ai: ["voice-assistant"] });
  const slices = { [MAP_SLICE]: splitHousehold(made)[0] };

  it("brings in each child, their apps, and their age only where the map settles it", () => {
    const plan = planFromMap(slices, today)!;
    expect(plan.children.map(({ apps }) => apps)).toEqual([["instagram", "tiktok", "snapchat", "messaging", "games", "chatbot"], []]);
    expect(plan.children.map(({ age, done }) => [age, done.length])).toEqual([["13-15", 0], ["under-13", 0]]);
    const age = (ageBand: NonNullable<Parameters<typeof ageFromBand>[0]["ageBand"]>, bandOn = today) => ageFromBand({ ageBand, bandOn }, rules.starts);
    expect((["5-10", "11-12", "13-14", "15-16", "17-18"] as const).map((band) => age(band))).toEqual(["under-13", null, "13-15", null, "16-17"]);
    expect(age("13-14", "2026-05-26")).toBeNull();
    expect(age("13-14", "2026-05-27")).toBe("13-15");
    expect(readSlice(plan)).toEqual(plan);
    expect(bandLabels(plan, slices)).toEqual(["13 to 14", "10 or under"]);
  });
  it("covers every map app and names the expected apps the map doesn't ask about", () => {
    expect(Object.keys(MAP_APPS).sort()).toEqual(Object.keys(APPS).sort());
    expect(NOT_ON_MAP).toEqual(["x", "threads", "pinterest"]);
    expect(view(planFromMap(slices, today)!)).toContain("The map doesn’t ask about X, Threads and Pinterest");
  });
  it("never overwrites a saved plan, even a cleared or unreadable one", () => {
    expect(currentPlan({ ...slices, [PLAN_SLICE]: emptyPlan() }, today)).toEqual(emptyPlan());
    expect(currentPlan({ ...slices, [PLAN_SLICE]: { version: 9 } }, today)).toEqual(emptyPlan());
    expect(currentPlan({}, today)).toEqual(emptyPlan());
    expect(currentPlan({ [MAP_SLICE]: "broken" }, today)).toEqual(emptyPlan());
  });
  it("doesn't mistake a new child who was given a removed child's number", () => {
    const plan = planFromMap(slices, today)!;
    const later = { ...made, people: made.people.map((person) => person === second ? { ...person, k: "abcd1234" } : person) };
    expect(bandLabels(plan, { [MAP_SLICE]: splitHousehold(later)[0] })).toEqual(["13 to 14", undefined]);
    const remade = { ...made, madeOn: "2027-01-10" };
    expect(bandLabels(plan, { [MAP_SLICE]: splitHousehold(remade)[0] })).toEqual([undefined, undefined]);
  });
});

describe("when the household map changes after the plan is saved", () => {
  const made = startMap({ adults: [], children: ["13-14"], older: [] }, today);
  const grown = startMap({ adults: [], children: ["13-14", "11-12"], older: [] }, today);
  for (const map of [made, grown]) map.people.find(({ role }) => role === "child")!.apps = ["tiktok"];
  const on = (map: typeof made) => ({ [MAP_SLICE]: splitHousehold(map)[0] });
  const withApps = (apps: ("tiktok" | "snapchat" | "roblox")[]) => on({ ...made, people: made.people.map((person) => person.role === "child" ? { ...person, apps } : person) });
  const plan = planFromMap(on(made), today)!;

  it("offers a new app once, and adding it reopens the app-by-app steps", () => {
    expect(newOnMap(plan, on(made), today)).toEqual({ apps: [], children: [] });
    const later = withApps(["tiktok", "snapchat"]);
    expect(newOnMap(plan, later, today).apps).toEqual([{ index: 0, apps: ["snapchat"] }]);
    const added = answerApps(toggleStep(plan, 0, "copies", today), 0, ["snapchat"], true);
    expect(added.children[0]).toMatchObject({ apps: ["tiktok", "snapchat"], done: [] });
    const left = answerApps(plan, 0, ["snapchat"], false);
    expect(left.children[0].apps).toEqual(["tiktok"]);
    for (const answered of [added, left]) {
      expect(newOnMap(answered, later, today).apps).toEqual([]);
      expect(readSlice(answered)).toEqual(answered);
    }
    // Unticking an app the map still lists is an answer too.
    expect(newOnMap(toggleApp(plan, 0, "tiktok"), on(made), today).apps).toEqual([]);
  });
  it("offers a new child once, never for a plan made by hand or a map started again", () => {
    const [found] = newOnMap(plan, on(grown), today).children;
    expect(found).toMatchObject({ band: "11 to 12", child: { age: null, apps: [], done: [] } });
    const added = addMapChild(plan, found.child);
    expect(added.children).toHaveLength(2);
    expect(addMapChild(added, found.child)).toBe(added);
    const left = leaveOutChild(plan, found.child.from!);
    for (const answered of [added, left, removeChild(added, 1)]) {
      expect(newOnMap(answered, on(grown), today).children).toEqual([]);
      expect(readSlice(answered)).toEqual(answered);
    }
    expect(newOnMap(setAge(emptyPlan(), 0, "13-15"), on(grown), today).children).toEqual([]);
    expect(newOnMap(plan, on({ ...grown, madeOn: "2027-01-10" }), today)).toEqual({ apps: [], children: [] });
  });
  it("keeps each child's link to the map when sharing tags everyone later", () => {
    const first = savePlan(on(grown), today, (current) => current) as Record<string, never>;
    const saved = readSlice(first[PLAN_SLICE])!;
    expect(saved.children.map(({ from }) => from)).toEqual([expect.stringMatching(/^[a-z0-9]{8}$/), expect.stringMatching(/^[a-z0-9]{8}$/)]);
    expect(tagEveryone(first[MAP_SLICE])).toBe(first[MAP_SLICE]);
    expect(newOnMap(saved, first, today)).toEqual({ apps: [], children: [] });
    expect(savePlan(first, today, (current) => current)[MAP_SLICE]).toBe(first[MAP_SLICE]);
    expect(savePlan({}, today, (current) => current)).toEqual({ [PLAN_SLICE]: emptyPlan() });
  });
  it("keeps that link for children added or left out after the plan was first saved", () => {
    const slices = { ...on(grown), [PLAN_SLICE]: emptyPlan() };
    const [one, two] = newOnMap(emptyPlan(), slices, today).children;
    const saved = savePlan(slices, today, (current) => leaveOutChild(addMapChild(current, one.child), two.child.from!));
    const plan = readSlice(saved[PLAN_SLICE])!;
    for (const tag of [plan.children[0].from, plan.leftOut![0]]) expect(tag).toMatch(/^[a-z0-9]{8}$/);
    expect(newOnMap(plan, saved, today)).toEqual({ apps: [], children: [] });
    expect(bandLabels(plan, saved)).toEqual(["13 to 14"]);
  });
  it("still offers a child added after the only one was cleared", () => {
    const slices = on(grown);
    const both = planFromMap(slices, today)!;
    const cleared = removeChild({ version: 1, children: [both.children[0]] }, 0);
    const [found, ...more] = newOnMap(cleared, slices, today).children;
    expect(more).toEqual([]);
    expect(addMapChild(cleared, found.child).children).toEqual([both.children[1]]);
  });
  it("doesn't ask in This week about a young child with no apps", () => {
    const young = startMap({ adults: [], children: ["13-14", "5-10"], older: [] }, today);
    young.people.find(({ role }) => role === "child")!.apps = ["tiktok"];
    expect(newOnMap(plan, on(young), today).children).toHaveLength(1);
    expect(fitFor({ ...on(young), [PLAN_SLICE]: plan }, today, rules).week).toBeNull();
  });
  it("says so above the plan, and in This week when nothing else is due", () => {
    const later = withApps(["tiktok", "snapchat", "roblox"]);
    const html = renderToStaticMarkup(<PlannerView state={plan} ready message="" today={today} news={newOnMap(plan, later, today)} change={() => {}} />);
    expect(html).toContain("New on your household map");
    expect(html).toContain("Child\u00a01: Snapchat and Online games.");
    expect(fitFor({ ...later, [PLAN_SLICE]: plan }, today, rules).week).toMatchObject({ key: `${PLAN_SLICE}:new:${plan.children[0].from}-snapchat-games`, kind: "due" });
    expect(fitFor({ ...later, [PLAN_SLICE]: plan }, rules.starts, rules).week?.key).not.toContain(":new:");
  });
});

describe("what to do next", () => {
  const two = [0, 1].reduce((s, i) => toggleApp(setAge(s, i, "13-15"), i, "tiktok"), addChild(emptyPlan()));
  const step = (id: string, age: Age = "13-15", apps: AppId[] = ["tiktok"]) => buildPlan(age, apps, today, rules).steps.find((s) => s.id === id)!;

  it("shows only the next unmarked step open, and folds the rest", () => {
    const html = view(toggleStep(two, 0, "talk", today));
    expect(html.indexOf("Do this next")).toBeLessThan(html.indexOf(step("touch").title));
    expect(html.indexOf(step("touch").title)).toBeLessThan(html.indexOf("After that"));
    expect(html.indexOf(">Done</h3>")).toBeLessThan(html.lastIndexOf(step("talk").title));
    expect(html).not.toMatch(/<details[^>]*open/);
    expect(html).not.toContain("<fieldset");
    expect(html).toContain("This isn’t law yet, so the date could change");
    for (const page of [html, view(two)]) {
      expect(page.indexOf("Not law yet, so the date could change.")).toBeLessThan(page.indexOf("Do this next"));
      expect(page.indexOf("This isn’t law yet")).toBeGreaterThan(page.indexOf("Do this next"));
    }
    expect(view(two, today, { ...rules, stage: "law" })).not.toContain("Not law yet");
    // An out-of-date warning never folds away.
    expect(view(toggleStep(two, 0, "talk", today), "2027-02-20")).toMatch(/data-tone="caution"><p><strong>This page may be out of date/);
  });
  it("offers one mark for children whose step reads the same, and only then", () => {
    expect(sameStepFor(two, 0, step("copies"), today, rules)).toEqual([1]);
    const differ = toggleApp(two, 1, "discord");
    expect(sameStepFor(differ, 0, step("copies"), today, rules)).toEqual([]);
    expect(sameStepFor(differ, 0, step("talk"), today, rules)).toEqual([1]);
    const teen = setAge(two, 1, "16-17");
    expect(sameStepFor(teen, 0, step("list"), today, rules)).toEqual([1]);
    expect(sameStepFor(teen, 0, step("talk"), today, rules)).toEqual([]);
    expect(view(two)).toContain("Mark as done for Child\u00a01 and Child\u00a02");
    const marked = markStep(toggleStep(two, 1, "talk", "2026-12-01"), [0, 1], "talk", today);
    expect(marked.children.map(({ done }) => done[0].day)).toEqual([today, "2026-12-01"]);
  });
  it("lists the family's open steps, earliest first", () => {
    expect(openSteps(emptyPlan(), today, rules)).toEqual([]);
    expect(openSteps(toggleStep(two, 0, "talk", today), today, rules)[0]).toMatchObject({ step: { id: "talk" }, index: 1 });
    expect(openSteps(markStep(two, [0, 1], "talk", today), today, rules)[0]).toMatchObject({ step: { id: "touch" }, index: 0 });
    expect(openSteps(two, today, { ...rules, stage: "stopped" })).toEqual([]);
  });
});

describe("on the family dashboard", () => {
  const map = (bands: ("5-10" | "11-12" | "13-14" | "15-16" | "17-18")[], apps: ("tiktok" | "whatsapp")[] = []) => {
    const made = startMap({ adults: [], children: bands, older: [] }, today);
    for (const person of made.people) if (person.role === "child") person.apps = [...apps];
    return { [MAP_SLICE]: splitHousehold(made)[0] };
  };
  const fit = (slices: Record<string, unknown>, day = today, r: Rules = rules) => fitFor(slices, day, r);

  it("offers a start sooner where a child uses the apps, and only for under-16s", () => {
    expect(fit(map(["13-14"], ["tiktok"])).week).toMatchObject({ kind: "offer", from: "2027-01-05" });
    expect(fit(map(["13-14"], ["whatsapp"])).week).toMatchObject({ kind: "offer", from: "2027-02-16" });
    expect(fit(map(["5-10"], ["tiktok"])).week).toMatchObject({ kind: "offer" });
    for (const slices of [{}, map([]), map(["17-18"], ["tiktok"]), map(["5-10"])]) expect(fit(slices)).toEqual({ week: null, cards: [] });
    // A map made in spring isn't left waiting past the start.
    const spring = map(["13-14"], ["whatsapp"]);
    const late = { [MAP_SLICE]: { ...spring[MAP_SLICE], madeOn: "2027-04-20" } };
    expect(fit(late, "2027-04-20").week!.from).toBe("2027-04-27");
    expect(fit(map(["13-14"], ["tiktok"]), rules.starts).week).toBeNull();
    expect(fit(map(["13-14"], ["tiktok"]), today, { ...rules, stage: "stopped" })).toEqual({ week: null, cards: [] });
  });
  it("brings back the next dated job near its day, then stops asking", () => {
    const slices = map(["17-18", "13-14"], ["tiktok"]);
    const started = { ...slices, [PLAN_SLICE]: planFromMap(slices, today)! };
    const [teen, younger] = started[PLAN_SLICE].children.map(({ from }) => from);
    expect(fit(started).week).toBeNull();
    expect(fit(started, "2027-01-17").week).toMatchObject({ kind: "due", key: `${PLAN_SLICE}:checks:${teen}`, href: "/library/x/social-media-age-plan#child-1" });
    const marked = { ...started, [PLAN_SLICE]: toggleStep(started[PLAN_SLICE], 0, "checks", today) };
    expect(fit(marked, "2027-01-17").week).toMatchObject({ key: `${PLAN_SLICE}:talk:${younger}`, href: "/library/x/social-media-age-plan#child-2" });
    // Copying stays up to the start day, ahead of anything else that has slipped.
    for (const day of ["2027-03-20", "2027-04-30", rules.starts]) expect(fit(started, day).week!.key).toBe(`${PLAN_SLICE}:copies:${teen}`);
    expect(fit(started, "2027-07-22").week).toBeNull();
    const only = { ...started, [PLAN_SLICE]: { version: 1, children: [{ ...started[PLAN_SLICE].children[1], done: STEP_IDS.filter((id) => id !== "start").map((step) => ({ step, day: today })) }] } };
    expect(fit(only, rules.starts).week!.title).toBe("Planned start of the rules (check the date)");
  });
  it("links each child's card to their own part of the plan", () => {
    const slices = map(["17-18", "13-14"], ["tiktok"]);
    expect(fit(slices).cards).toEqual([{ person: "p3", label: "Under-16 social media plan", href: "/library/x/social-media-age-plan#child-2" }]);
    const without = { ...slices, [PLAN_SLICE]: removeChild(planFromMap(slices, today)!, 0) };
    expect(fit(without).cards).toEqual([{ person: "p3", label: "Under-16 social media plan", href: "/library/x/social-media-age-plan#child-1" }]);
  });
});
