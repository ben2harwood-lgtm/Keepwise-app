/** The fuller, yearly family check-in (docs/YEARLY-RECHECK.md): which one it is, what it shows, its ticks and its gate. */
import React from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CheckIn } from "../../components/household/CheckIn";
import { MapHome } from "../../components/household/MapHome";
import { Glance } from "../../components/household/HouseholdGlance";
import { clearFinished, clearTicks, clearWithPlan, kidsChanged, loadTicks, phoneKids, readTicks, saveAside, saveTick, settled, startTicks, tidyTicks, STEPS, TICKS_KEY } from "../../lib/household/check-in-ticks";
import { anniversary, buildPlan, checkInState, yearlyCheckIn } from "../../lib/household/plan";
import { MARKS_SLICE, SLICE, addDays, addPerson, confirmBand, finishCheckIn, joinHousehold, markDone, readHouseholdMap, readHouseholdMarks, setLater, startMap, tagEveryone, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { stillStored, storeHousehold } from "../../lib/household/store";
import * as corrections from "../../lib/trust/corrections";
import { YEARLY } from "../../lib/household/yearly-copy";

const made = "2027-01-03";
const family = () => updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, made), "p2", { devices: ["iphone"] });
const alone = () => startMap({ adults: [], children: [], older: [] }, made);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|’/g, "'").replace(/\s+/g, " ");
const words = (line: string) => line.replace(/’/g, "'");
const show = (map: HouseholdMap, today: string) => renderToStaticMarkup(<CheckIn map={map} plan={buildPlan(map, today)} today={today} save={() => true} onEdit={() => {}} />);
/** Check-ins done on the day each is due, up to `day`. */
function onTime(map: HouseholdMap, day: string) {
  const yearly: string[] = [];
  let due = checkInState(map, day).dueOn;
  while (due <= day) {
    if (yearlyCheckIn(map, due)) yearly.push(due);
    map = finishCheckIn(map, due);
    due = checkInState(map, day).dueOn;
  }
  return { map, yearly };
}

beforeEach(() => { vi.stubEnv("KEEPWISE_RELEASE", "r1"); vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,yearly-check-in"); vi.stubGlobal("navigator", { locks: {} }); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("which check-in is the yearly one", () => {
  it("is exactly one a year for a family that always checks in on time", () => {
    const { yearly } = onTime(family(), "2031-12-31");
    expect(yearly).toHaveLength(5);
    expect(yearly[0]).toBe(addDays(made, 364));
    yearly.forEach((day, i) => {
      expect(day >= addDays(anniversary(made, i + 1), -45) && day < addDays(anniversary(made, i + 1), 91), day).toBe(true);
    });
  });
  it("never comes in the first ten months, and waits for whoever is late", () => {
    const map = family();
    expect(yearlyCheckIn(map, made)).toBe(false);
    expect(yearlyCheckIn(map, addDays(made, 319))).toBe(false);
    expect(yearlyCheckIn(map, addDays(made, 320))).toBe(true);
    expect(yearlyCheckIn(map, "2028-06-01")).toBe(true);
    // Years missed: one, not several.
    const after = finishCheckIn(map, "2030-06-01");
    expect(yearlyCheckIn(after, "2030-08-31")).toBe(false);
    expect(yearlyCheckIn(after, "2030-12-15")).toBe(true);
  });
  it("isn't asked for again once done, even early", () => {
    const early = finishCheckIn(family(), addDays(made, 330));
    expect(yearlyCheckIn(early, checkInState(early, made).dueOn)).toBe(false);
  });
  it("handles a plan made on 29 February", () => {
    expect([anniversary("2028-02-29", 1), anniversary("2028-02-29", 4)]).toEqual(["2029-02-28", "2032-02-29"]);
    expect(onTime({ ...family(), madeOn: "2028-02-29" }, "2032-12-31").yearly).toHaveLength(4);
  });
});

describe("on the household page", () => {
  const due = addDays(made, 364);
  const { map } = onTime(family(), addDays(due, -1));
  it("shows the fuller one in place of that quarter's, with one date", () => {
    const html = show(map, due);
    for (const line of [YEARLY.due, YEARLY.intro, YEARLY.freely, YEARLY.danger, YEARLY.told, YEARLY.ticks, YEARLY.ai.private, YEARLY.plan.title, YEARLY.phones.title, YEARLY.agreement.title]) expect(text(html)).toContain(words(line));
    expect(html.match(/type="checkbox"/g)).toHaveLength(7);
    for (const href of ["tel:999", "/emergency", "#whole-plan", "/library/first-phone", "/library/tools/family-agreement"]) expect(html).toContain(`href="${href}"`);
    expect(html).not.toContain("Four steps");
  });
  it("says beforehand that the next one is longer, and then goes back to the usual one", () => {
    const before = text(show(map, addDays(due, -20)));
    expect(before).toContain(YEARLY.heading);
    expect(before).toContain(words(YEARLY.next));
    const after = text(show(confirmBand(finishCheckIn(map, due), "p2", due), addDays(due, 1)));
    expect(after).not.toContain(YEARLY.heading);
    expect(after).toContain(words(YEARLY.usual));
  });
  it("asks about a child's age group in the same visit, not the day after", () => {
    expect(text(show(map, due))).toContain("Yes, still right");
    expect(show(confirmBand(map, "p2", due), due)).not.toContain("Yes, still right");
    // Only in the yearly one, and it never opens the check-in early.
    expect(text(show(map, addDays(due, -20)))).not.toContain("Yes, still right");
  });
  it("leaves out the child's steps in a home without children, and the phone step without a phone", () => {
    const adults = show(onTime(alone(), addDays(due, -1)).map, due);
    expect(adults).toContain(YEARLY.plan.title);
    expect(adults).not.toContain("/library/first-phone");
    expect(adults).not.toContain("family-agreement");
    const tablet = show(updatePerson(map, "p2", { devices: ["ipad"] }), due);
    expect(tablet).not.toContain("/library/first-phone");
  });
  it("asks nothing about children or schoolwork in a home without children", () => {
    const adults = show(onTime(alone(), addDays(due, -1)).map, due);
    expect(adults).not.toContain("schoolwork");
    expect(text(adults)).toContain(words(YEARLY.freely));
  });
  it("sends nobody to a withdrawn guide, open or closed", () => {
    vi.spyOn(corrections, "getCorrections").mockReturnValue(["/guides/ai-and-schoolwork", "/library/first-phone"].map(page =>
      ({ page, action: "withdrawn", fixedOn: made } as unknown as corrections.Correction)));
    const html = show(map, due);
    expect(html).not.toContain('href="/guides/ai-and-schoolwork"');
    expect(html).not.toContain('href="/library/first-phone"');
    expect(text(html).split(words(YEARLY.withdrawn))).toHaveLength(3);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    expect(show(map, due)).not.toContain('href="/guides/ai-and-schoolwork"');
  });
  it("links to nothing that is off at launch", () => {
    expect(show(map, due)).not.toMatch(/href="[^"]*(?:\/library\/x\/|recovery|spending|\/library\/school|leak|device|\/ask|\/circle|age-up|band-review)/);
  });
  it("shows on the dashboard as the same single step", () => {
    const page = text(renderToStaticMarkup(<Glance map={map} viewer={null} today={due} />));
    expect(page).toContain(YEARLY.heading);
    expect(page).toContain(YEARLY.minutes);
    expect(page.match(/family check-in/gi)!.length).toBeLessThanOrEqual(3);
  });
  it("asks a child's age group on its own as one question, on both pages, without opening a check-in", () => {
    // A child added in October: their age group comes round before the yearly check-in does.
    const late = { ...onTime(family(), "2028-10-01").map };
    const added = { ...late, people: late.people.map(p => p.role === "child" ? { ...p, bandOn: "2027-10-10" } : p) };
    const page = text(renderToStaticMarkup(<Glance map={added} viewer={null} today="2028-10-09" />));
    expect(page).toContain("Is your child still age 11 to 12?");
    expect(page).toContain(YEARLY.ageGroup);
    expect(page).not.toContain("Family check-in About 15 min");
    expect(page).toContain(words(YEARLY.next)); // The next one, on its own date.
    const card = text(show(added, "2028-10-09"));
    expect(card).toContain("Yes, still right");
    expect(card).not.toContain("Four steps.");
    expect(show(added, "2028-10-09")).not.toContain("checkbox");
  });
  it("looks finished once it's finished, even with the age group unanswered", () => {
    const band = { ...map, people: map.people.map(p => p.role === "child" ? { ...p, bandOn: addDays(due, -365) } : p) };
    const done = finishCheckIn(band, due);
    const card = show(done, due);
    expect(card).not.toContain("checkbox");
    expect(text(card)).toContain("Yes, still right");
    expect(text(renderToStaticMarkup(<Glance map={done} viewer={null} today={due} />))).not.toContain("About 15 min");
  });
  it("asks about every child whose age group is due, on each page, and never as a check-in", () => {
    const two = finishCheckIn(startMap({ adults: [], children: ["11-12", "13-14"], older: [] }, made), "2028-01-07");
    const aside = buildPlan(two, "2028-01-08").actions.reduce((m, a) => setLater(m, a.key, "2028-01-20", "2028-01-08"), two);
    const pages = [<Glance key="today" map={two} viewer={null} today="2028-01-08" />, <MapHome key="household" map={aside} today="2028-01-08" save={() => true} justMade={false} clear={() => {}} />];
    expect(buildPlan(aside, "2028-01-08").thisWeek).toHaveLength(0);
    for (const page of pages) {
      const html = renderToStaticMarkup(page);
      const links = [...html.matchAll(/<a [^>]*#check-in[^>]*>(.*?)<\/a>/g)].map(m => text(m[1]));
      expect(links.filter(l => /still age/.test(l))).toHaveLength(2);
      expect(links.filter(l => /Family check-in/.test(l))).toHaveLength(0);
    }
  });
  it("says an overdue check-in is due, not a date in the past", () => {
    for (const [day, line] of [[due, YEARLY.due], [addDays(made, 100), YEARLY.usualDue]] as const) {
      const page = text(renderToStaticMarkup(<Glance map={day === due ? map : family()} viewer={null} today={day} />));
      expect(page).toContain(line);
      expect(page).not.toContain("Next family check-in");
    }
  });
  it("uses the 999 line word for word as Ben signed it", () => {
    const page = readFileSync("app/emergency/page.tsx", "utf8").split('<Tel n="999" />').join("999").replace(/\s+/g, " ");
    expect(page).toContain(YEARLY.danger);
  });
  it("changes nothing at all until its wording is approved", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times");
    const html = show(map, due);
    expect(html).toContain("Time for your family check-in");
    expect(html).toContain("Four steps.");
    expect(html).not.toContain("checkbox");
    const page = renderToStaticMarkup(<Glance map={map} viewer={null} today={due} />);
    expect(text(page)).toContain("About 15 min");
    const lines = (part: object): string[] => Object.values(part).flatMap(v => typeof v === "string" ? [v] : lines(v));
    const shown = text(html + show(finishCheckIn(map, due), addDays(due, 1)) + page);
    // The usual heading was approved on its own before this group.
    for (const line of lines(YEARLY).filter(l => l !== YEARLY.usualDue)) expect(shown).not.toContain(words(line));
  });
});

describe("ticks", () => {
  const map = family();
  const ticks = { ...startTicks(map, "2027-04-04"), done: ["changed" as const] };
  it("come back for the same check-in, for 30 days", () => {
    for (const day of ["2027-04-04", "2027-05-03"]) expect(readTicks(ticks, map, day)).toEqual({ kind: "ticks", ticks });
    expect(readTicks(ticks, map, "2027-05-04").kind).toBe("useless");
    // Dated later than this device's day: one of the two is wrong, so they're left alone.
    for (const day of ["2027-04-03", "2027-01-03"]) expect(readTicks(ticks, map, day).kind).toBe("ahead");
  });
  it("are dropped once any adult finishes the check-in", () => {
    expect(readTicks(ticks, finishCheckIn(map, "2027-04-05"), "2027-04-05").kind).toBe("useless");
    // Even one finished on the day the plan was made, whose date is the same as the plan's.
    const first = { ...startTicks(map, made), done: ["changed" as const] };
    expect(readTicks(first, map, made)).toEqual({ kind: "ticks", ticks: first });
    expect(readTicks(first, finishCheckIn(map, made), made).kind).toBe("useless");
  });
  it.each([null, 3, "x", {}, { ...ticks, name: "Ellie" }, { ...ticks, done: ["other"] }, { ...ticks, done: ["ai", "ai"] }, { ...ticks, v: 2 }, { ...ticks, rev: "" }, { ...ticks, plan: 3 }, { ...ticks, kids: [1] }, { ...ticks, day: "soon" }])("ignore a damaged record: %j", (bad) => {
    expect(readTicks(bad, map, "2027-04-04").kind).toBe("useless");
  });
  it("are described in the privacy notice as soon as they can be saved, and not before", () => {
    const page = readFileSync("app/privacy/page.tsx", "utf8");
    expect(page).toContain('const ticksNotice = () => groupApproved("yearly-check-in");');
    expect(page).toContain("{ticksNotice() && <p>We use this browser to remember which check-in steps you tick,");
  });
  it("are listed for the privacy check and cleared at sign-out", () => {
    const source = readFileSync("lib/household/check-in-ticks.ts", "utf8");
    expect(source).toContain('"member:check-in:v1"');
    expect(readFileSync("scripts/gate/privacy-allow.json", "utf8")).toContain("member:check-in:v1");
    expect(STEPS).toHaveLength(7);
  });
  /** One browser's storage, with the plan its windows have saved. */
  function browser(plan: HouseholdMap, record?: unknown, locks = true) {
    const kept = new Map<string, string>();
    const can = { save: true, remove: true, read: true, lock: true };
    const put = (next: HouseholdMap) => kept.set("member:slices:v2", JSON.stringify(storeHousehold({}, next)));
    put(plan);
    if (record !== undefined) kept.set(TICKS_KEY, typeof record === "string" ? record : JSON.stringify(record));
    vi.stubGlobal("window", { localStorage: {
      getItem: (k: string) => { if (!can.read && k === TICKS_KEY) throw new Error("unreadable"); return kept.get(k) ?? null; },
      setItem: (k: string, v: string) => { if (!can.save) throw new Error("full"); kept.set(k, v); },
      removeItem: (k: string) => { if (!can.remove) throw new Error("stuck"); kept.delete(k); },
    } });
    // Newer versions of Node have locks of their own, which don't settle here. These run one at a time, as a browser's do.
    let last: Promise<unknown> = Promise.resolve();
    const request = (name: string, _: object, work: () => unknown) => {
      expect(name).toBe(TICKS_KEY);
      if (!can.lock) return Promise.reject(new Error("no turn"));
      const turn = last.then(work);
      last = turn.catch(() => {});
      return turn;
    };
    vi.stubGlobal("navigator", locks ? { locks: { request } } : {});
    return { can, put, drop: () => kept.delete("member:slices:v2"), raw: () => kept.get(TICKS_KEY) ?? null, record: () => JSON.parse(kept.get(TICKS_KEY) ?? "null") };
  }

  it("save one step at a time on top of what's stored, whichever window it came from", async () => {
    const at = browser(map, { ...ticks, done: ["ai"] });
    const today = "2027-04-06";
    expect(await Promise.all([saveTick(map, "changed", true, today), saveTick(map, "practice", true, today)])).toEqual(["saved", "saved"]);
    expect(at.record()).toEqual({ ...ticks, rev: expect.not.stringMatching(ticks.rev), done: ["changed", "practice", "ai"] });
    await saveTick(map, "ai", false, today);
    expect(at.record().done).toEqual(["changed", "practice"]);
    // Nothing left ticked, nothing left stored.
    await saveTick(map, "changed", false, today);
    await saveTick(map, "practice", false, today);
    expect(at.raw()).toBeNull();
  });
  it("that couldn't be saved are kept nowhere, so nothing outlives the 30 days", async () => {
    const at = browser(map, { ...ticks, day: "2027-04-04" });
    at.can.save = false;
    expect(await saveTick(map, "ai", true, "2027-05-02")).toBe("failed");
    at.can.save = true;
    expect(at.record().done).toEqual(["changed"]);
    // The first ticks have run out. A new one starts on its own, with nothing from before.
    expect(await saveTick(map, "practice", true, "2027-05-04")).toBe("saved");
    expect(at.record()).toMatchObject({ day: "2027-05-04", done: ["practice"] });
    at.can.lock = false;
    expect(await saveTick(map, "ai", true, "2027-05-04")).toBe("failed");
    expect(at.record().done).toEqual(["practice"]);
  });
  it("are never written over a newer check-in's by a window showing the older one", async () => {
    const later = finishCheckIn(map, "2027-04-04");
    const newer = { ...startTicks(later, "2027-04-05"), done: ["ai" as const] };
    for (const record of [newer, undefined]) {
      const at = browser(later, record);
      expect(await saveTick(map, "changed", true, "2027-04-05")).toBe("older");
      await saveAside(map, "2027-04-05");
      expect(at.record()).toEqual(record ?? null);
    }
  });
  it("dated later than this device's day are never shown, changed or deleted", async () => {
    const at = browser(map, { ...ticks, day: "2027-04-06" });
    const before = at.raw();
    for (const today of ["2027-04-05", "2027-04-04", "2027-02-01"]) {
      expect(await tidyTicks(map, today)).toBe("changed");
      expect(await saveTick(map, "ai", true, today)).toBe("ahead");
      await saveAside(map, today);
      expect(loadTicks(map, today)).toEqual({ raw: before, ticks: null, ahead: true });
    }
    expect(at.raw()).toBe(before);
    expect(await saveTick(map, "ai", true, "2027-04-06")).toBe("saved");
  });
  it("of one plan are never another's, even one made the same day", async () => {
    const next = family();
    expect(next.madeOn).toBe(map.madeOn);
    const at = browser(map);
    await saveTick(map, "ai", true, made);
    at.can.remove = false;
    at.drop();
    expect(await clearWithPlan()).toBe(false);
    at.put(next);
    expect(loadTicks(next, made).ticks).toBeNull();
    // Trying again still means the old plan's ticks: it isn't done because there's a plan once more.
    expect(await clearWithPlan()).toBe(false);
    at.can.remove = true;
    expect(await saveTick(next, "changed", true, made)).toBe("saved");
    const mine = at.raw();
    // Neither a retry nor the old plan's own clean-up touches the new plan's.
    expect(await clearWithPlan()).toBe(true);
    expect(await clearFinished(map)).toBe("changed");
    expect(at.raw()).toBe(mine);
    expect(at.record().done).toEqual(["changed"]);
  });
  it("still work for a plan made before plans had a tag", async () => {
    const untagged = { ...map, people: map.people.map(p => { const { k: _, ...rest } = p; return rest; }) } as HouseholdMap;
    const at = browser(untagged);
    expect(await saveTick(untagged, "ai", true, made)).toBe("saved");
    expect(at.record().plan).toBe("");
    expect(loadTicks(untagged, made).ticks?.done).toEqual(["ai"]);
    // Sharing gives everyone a tag. It's still the same plan, in this window and in one that hasn't heard.
    const tagged = tagEveryone(untagged) as HouseholdMap;
    at.put(tagged);
    expect(loadTicks(tagged, made).ticks?.done).toEqual(["ai"]);
    expect(await tidyTicks(tagged, made)).toBe("changed");
    expect(await clearWithPlan()).toBe(true);
    expect(await saveTick(untagged, "changed", true, made)).toBe("saved");
    expect(loadTicks(tagged, made).ticks?.done).toEqual(["changed", "ai"]);
    expect(await clearFinished(tagged)).toBe("cleared");
  });
  it("keep the phone step when sharing starts, as everyone in a new plan has a tag already", async () => {
    const at = browser(map);
    expect(map.people.every(p => p.k)).toBe(true);
    expect(await saveTick(map, "phones", true, made)).toBe("saved");
    const shared = tagEveryone(map) as HouseholdMap;
    at.put(shared);
    const kept = loadTicks(shared, made).ticks;
    expect(kidsChanged(kept, phoneKids(shared))).toBe(false);
    expect(settled(kept, phoneKids(shared))?.done).toEqual(["phones"]);
  });
  it("made again the same are kept when an earlier clear is tried again", async () => {
    const at = browser(map);
    await saveTick(map, "ai", true, made);
    const seen = at.raw();
    at.can.remove = false;
    expect(await clearTicks(seen)).toBe("failed");
    at.can.remove = true;
    await saveTick(map, "ai", false, made);
    await saveTick(map, "ai", true, made);
    expect({ ...at.record(), rev: "" }).toEqual({ ...JSON.parse(seen!), rev: "" });
    expect(await clearTicks(seen)).toBe("changed");
    expect(at.raw()).not.toBeNull();
  });
  it("aren't offered or stored where windows can't take turns", async () => {
    const at = browser(map, undefined, false);
    expect(await saveTick(map, "changed", true, "2027-04-04")).toBe("failed");
    expect(at.raw()).toBeNull();
    const html = show(map, "2027-06-04");
    expect(html).toContain("Finish check-in");
    expect(html).not.toContain("checkbox");
    expect(text(html)).not.toContain(words(YEARLY.ticks));
  });
  it("are cleared only if they're the ones on screen when it was pressed", async () => {
    const at = browser(map, ticks);
    const seen = at.raw();
    at.can.remove = false;
    expect(await clearTicks(seen)).toBe("failed");
    at.can.remove = true;
    // Another window's tick gets its turn first.
    const [, result] = await Promise.all([saveTick(map, "ai", true, "2027-04-04"), clearTicks(seen)]);
    expect(result).toBe("changed");
    expect(at.record().done).toEqual(["changed", "ai"]);
    expect(await clearTicks(at.raw())).toBe("cleared");
    expect(at.raw()).toBeNull();
    expect(await clearTicks(seen)).toBe("cleared");
  });
  it("of a finished check-in go without touching a newer one's", async () => {
    const at = browser(map, ticks);
    expect(await clearFinished(map)).toBe("cleared");
    expect(at.raw()).toBeNull();
    const later = finishCheckIn(map, "2027-04-04");
    const next = browser(later, startTicks(later, "2027-04-05"));
    expect(await clearFinished(map)).toBe("changed");
    expect(next.raw()).not.toBeNull();
  });
  it("go with the plan, and stay while there is one", async () => {
    const at = browser(map, ticks);
    expect(await clearWithPlan()).toBe(true);
    expect(at.raw()).not.toBeNull();
    at.drop();
    expect(await clearWithPlan()).toBe(true);
    expect(at.raw()).toBeNull();
  });
  it("that won't go are always reported, whatever stopped it", async () => {
    for (const stop of ["remove", "lock", "read"] as const) {
      const at = browser(finishCheckIn(map, "2027-04-05"), ticks);
      at.can[stop] = false;
      expect(await tidyTicks(finishCheckIn(map, "2027-04-05"), "2027-04-05"), stop).toBe("failed");
      expect(await clearFinished(map), stop).toBe("failed");
      at.drop();
      expect(await clearWithPlan(), stop).toBe(false);
    }
  });
  it("ask for the phone step again when the children with phones change", async () => {
    const covered = phoneKids(map);
    const other = updatePerson(addPerson({ ...map, people: map.people.filter(p => p.role !== "child") }, "child", made, "11-12"), "p2", { devices: ["iphone"] });
    expect(phoneKids(other)).toHaveLength(1);
    const reviewed = { ...startTicks(map, made), done: ["ai" as const, "phones" as const], kids: covered };
    expect(settled(reviewed, covered)!.done).toContain("phones");
    expect(kidsChanged(reviewed, phoneKids(other))).toBe(true);
    expect(settled(reviewed, phoneKids(other))!.done).toEqual(["ai"]);
    // Another window has reviewed the new child's phone. One still showing the child before changes nothing.
    const at = browser(other);
    expect(await saveTick(other, "phones", true, made)).toBe("saved");
    const review = at.raw();
    for (const on of [true, false]) expect(await saveTick(map, "phones", on, made)).toBe("children");
    expect(at.raw()).toBe(review);
    await saveTick(map, "ai", true, made);
    expect(settled(at.record(), phoneKids(other))!.done).toEqual(["ai", "phones"]);
  });
  it.each([
    ["too old", ticks, map, map, "2027-05-04", true],
    ["damaged", "{oops", map, map, "2027-04-04", true],
    ["from a finished check-in", ticks, finishCheckIn(map, "2027-04-05"), finishCheckIn(map, "2027-04-05"), "2027-04-05", true],
    ["from a newer check-in in another tab", startTicks(finishCheckIn(map, "2027-04-04"), "2027-04-04"), map, finishCheckIn(map, "2027-04-04"), "2027-04-04", false],
    ["from a later day than this device's", { ...ticks, day: "2027-04-05" }, map, map, "2027-04-04", false],
    ["still in use", ticks, map, map, "2027-04-04", false],
  ] as const)("are deleted from the browser when they're of no more use: %s", async (_, record, shown, stored, day, gone) => {
    const at = browser(stored, record);
    expect(await tidyTicks(shown, day)).toBe(gone ? "cleared" : "changed");
    expect(at.raw() === null).toBe(gone);
  });
});

describe("an edit made from an older copy of the plan", () => {
  const map = tagEveryone(markDone(family(), "agreement:p2", 1, made)) as HouseholdMap;
  const shownOf = (slices: ReturnType<typeof storeHousehold>) => joinHousehold(readHouseholdMap(slices[SLICE])!, readHouseholdMarks(slices[MARKS_SLICE]));
  const slices = storeHousehold({}, map);
  it("is recognised, whatever changed, and an unchanged plan isn't refused", () => {
    const shown = shownOf(slices);
    expect(stillStored(slices, shown)).toBe(true);
    // As it comes back from the browser's storage.
    expect(stillStored(JSON.parse(JSON.stringify(slices)), shown)).toBe(true);
    for (const next of [addPerson(shown, "child", made, "5-10"), finishCheckIn(shown, "2027-04-04"), updatePerson(shown, "p2", { devices: [] })])
      expect(stillStored(storeHousehold(slices, next), shown)).toBe(false);
    expect(stillStored(storeHousehold(slices, null), shown)).toBe(false);
  });
});
