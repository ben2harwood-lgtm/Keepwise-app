// Astra's group B answers (26 Dec): B01, B03, B04, B05, B07 and B34, the dashboard's share. Each test fails on a6daca0e.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearRest, incidentLine, noMapLine } from "../../components/MemberHousehold";
import { CALENDAR_WORDS, LearnRow } from "../../components/household/LearnRow";
import { CalendarReminderButton } from "../../features/calendar-reminders/ui/button";
import { EMPTY_ACADEMY } from "../../lib/academy/progress";
import { AGE_UP, cardLines, DRAFT_AGE_RULES } from "../../lib/household/age-up";
import { allActions, buildPlan } from "../../lib/household/plan";
import { SLICE, addDays, setLater, startMap, updatePerson, type HouseholdMap } from "../../lib/household/state";
import { aimAtStep, takeStepTarget, todaySteps } from "../../lib/household/today";
import { resetFileSupportForTests, saveFile, saveFromUrl } from "../../lib/files/output";
import { getMemberSchema } from "../../lib/member/content";
import { emptyBackup, type MemberBackup } from "../../lib/member/state";

const day = "2026-12-10";
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); resetFileSupportForTests(); });

function family(): HouseholdMap {
  const map = startMap({ adults: ["co-parent"], children: ["11-12", "13-14"], older: ["grandparent"] }, day);
  return updatePerson(map, "p3", { devices: ["iphone"], apps: ["roblox"] });
}

describe("B01 J01-2: the library's emergency band", () => {
  const layout = readFileSync("app/library/layout.tsx", "utf8");
  it("puts the signed 999 line first once library-999 opens, and keeps the earlier band while it is closed", () => {
    const open = layout.slice(layout.indexOf('approved("library-999") ?'));
    expect(layout).toContain("line: urgentLine(),");
    expect(open.indexOf("LIBRARY_999.line")).toBeLessThan(open.indexOf('<Link href="/emergency">{LIBRARY_999.link}'));
    // Closed: the band as joined, which already leads with the one signed 999 line.
    expect(open).toContain("{urgentLine()} For other urgent problems, see the");
    // Word for word as chosen for every page (emergency-pages chosen words, part 1).
    const chosen = "If anyone is in immediate danger or someone is threatening violence, call 999 now.";
    // Ben's signed line, as /emergency shows it (lib/safety/line-fixes.ts), not a new pending row of its own.
    expect(readFileSync("lib/safety/line-fixes.ts", "utf8")).toContain(`urgentLine = () => "${chosen}"`);
    const { claims } = JSON.parse(readFileSync("content/claims/register.json", "utf8")) as { claims: { status: string; wording: string }[] };
    expect(claims.some((c) => c.status === "pending-ben" && c.wording === chosen)).toBe(false);
  });
});

describe("B01 J01-12, J01-13: What's due this week's calendar lines", () => {
  const due = (copy: string) => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", copy);
    let map = family();
    for (const a of allActions(map).slice(0, 1)) map = setLater(map, a.key, addDays(day, 2));
    return text(renderToStaticMarkup(<LearnRow map={map} plan={buildPlan(map, day)} today={day} academy={EMPTY_ACADEMY} />)).replace(/[‘’]/g, "'");
  };
  it("says who may see the event before the download, and never 'nothing was sent anywhere'", () => {
    const open = due("dashboard,times,w3-due,calendar-words,notice");
    expect(open).toContain("The event title is 'Household recheck' or 'Household review'. The calendar file also contains the date and technical calendar details.");
    expect(open).not.toContain("says only");
  });
  it("gives the button its own result lines, with the date to add by hand when it fails", async () => {
    expect(CALENDAR_WORDS.failed("2026-12-12")).toBe("We couldn’t make the calendar file. You can add 12 December 2026 to your calendar yourself.");
    expect(CALENDAR_WORDS.done).not.toMatch(/sent anywhere/);
    const html = renderToStaticMarkup(<CalendarReminderButton date="2026-12-12" kind="recheck" words={CALENDAR_WORDS} />);
    expect(html).toContain("Add recheck date to calendar");
  });
});

describe("B03 J03-2: clearing never stops before Something's happened records", () => {
  it("tries both parts, whatever happens to the first, and reports each that may remain", () => {
    const deleted = vi.fn(() => true);
    expect(clearRest(() => false, () => true, deleted)).toEqual(["Household choices were cleared, but we couldn’t clear course progress. Try again."]);
    expect(deleted).toHaveBeenCalledTimes(1);
    // Unreadable storage is not "no records": with clear-words open the dialog lists them, so deletion is tried and checked.
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,clear-words");
    const tried = vi.fn(() => false);
    expect(clearRest(() => true, () => null, tried)).toEqual(["Household choices were cleared, but we couldn’t check whether any Something’s happened records remain. Try again."]);
    expect(tried).toHaveBeenCalledTimes(1);
    expect(clearRest(() => false, () => null, () => false)).toHaveLength(2);
    // Closed, an unreadable check leaves the records out of the dialog, so they are never deleted (Astra R40 J01-5). The
    // parent is told, and the next confirmation lists them (Q18 J01-14).
    const left = ["Household choices were cleared, but we couldn’t clear your Something’s happened records. Try again."];
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
    const hidden = vi.fn(() => true);
    // It never says records are there when it couldn't look (roll-157 E508).
    expect(clearRest(() => true, () => null, hidden)).toEqual(["Household choices were cleared, but we couldn’t check whether any Something’s happened records remain. Try again."]);
    expect(hidden).not.toHaveBeenCalled();
    // What the dialog showed when it opened decides, not a later check.
    expect(clearRest(() => true, () => true, hidden, false)).toEqual(left);
    expect(hidden).not.toHaveBeenCalled();
    expect(clearRest(() => true, () => true, hidden, true)).toEqual([]);
    expect(hidden).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
    const none = vi.fn(() => true);
    expect(clearRest(() => true, () => false, none)).toEqual([]);
    expect(none).not.toHaveBeenCalled();
  });
});

describe("B03 J03-10: the clear dialog never shows whether a record was kept", () => {
  it("lists the records whether or not any exist once clear-words opens; closed, as before", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,clear-words");
    expect(incidentLine(true)).toBe(incidentLine(false));
    expect(incidentLine(null)).toBe("Any Something’s happened records, including dates and reference numbers. These are left out of the plan download.");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
    expect(incidentLine(false)).toBeNull();
    expect(incidentLine(true)).toContain("Your Something’s happened records");
  });
});

describe("B03 J03-5: a file without a household map", () => {
  const schema = { ...getMemberSchema(), sliceReaders: {} };
  const withMap = (map: boolean): MemberBackup => {
    const backup = emptyBackup(schema);
    if (backup.version === 2 && map) backup.member.slices[SLICE] = { people: [] } as never;
    return backup;
  };
  it("warns that restoring removes the map saved here, only once restore-no-map opens", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,restore-no-map");
    expect(noMapLine(withMap(false), withMap(true))).toBe("This file has no household map. Restoring it will remove the map and completed steps saved here.");
    expect(noMapLine(withMap(true), withMap(true))).toBeNull();
    expect(noMapLine(withMap(false), withMap(false))).toBeNull();
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard");
    expect(noMapLine(withMap(false), withMap(true))).toBeNull();
  });
});

describe("B03 J03-3: Download first and Confirm clear", () => {
  it("drops a download's result that lands after a clear, and disables Confirm while it runs", () => {
    const source = readFileSync("components/MemberHousehold.tsx", "utf8");
    const download = source.slice(source.indexOf("async function download()"), source.indexOf("function askToClear"));
    expect(download).toContain("attempt === selection.current && sameAdult(adult)");
    expect(download.indexOf("if (!current_()) return;")).toBeGreaterThan(-1);
    expect(download.indexOf("if (!current_()) return;")).toBeLessThan(download.indexOf("Download prepared from your saved choices."));
    // The screen is never set back to the choices as they were when the download began (Astra R40 J01-4).
    expect(download).not.toContain("setBackup(");
    expect(source).toMatch(/disabled=\{clearing \|\| downloading\} onClick=\{clear\}/);
  });
});

describe("B05 J05-4: Today's step links keep the step out of the address", () => {
  it("links to #this-week and passes the step once, in this tab's memory", () => {
    const glance = readFileSync("components/household/HouseholdGlance.tsx", "utf8");
    expect(glance).not.toContain("stepId(");
    // Only a click that opens the link in this tab hands the step over (Astra R40 J01-7).
    expect(glance).toContain('href={home + "#this-week"} onClick={(e) => { if (sameTabClick(e)) aimAtStep(a.key, map); }}');
    aimAtStep("bedtime:p3");
    expect(takeStepTarget()).toBe("bedtime:p3");
    expect(takeStepTarget()).toBeNull();
  });
});

describe("B05 J05-11: This week keeps the plan's own order while times-step is closed", () => {
  it("lists plan.thisWeek unchanged, and reorders only once the group opens", () => {
    const map = family();
    const plan = buildPlan(map, day, allActions(map));
    const closed = todaySteps(map, plan, day, false).map((s) => s.kind === "action" ? s.action.key : s.kind);
    expect(closed).toEqual(plan.thisWeek.slice(0, 3).map((a) => a.key));
    const open = todaySteps(map, plan, day, true).map((s) => s.kind === "action" ? s.action.key : s.kind);
    expect(open[0]).toBe("times");
  });
});

describe("B05 J05-25: the draft rules sentence", () => {
  it("comes out wherever it sits in a card's line", () => {
    const card = { ...AGE_UP[13], lines: [`Check each app. ${DRAFT_AGE_RULES}`, DRAFT_AGE_RULES, AGE_UP[13].lines[2]] as const };
    expect(cardLines(card, false).join(" ")).not.toContain("Draft UK rules");
    expect(cardLines(card, false)[0]).toBe("Check each app.");
  });
});

describe("B34 J03-2, J03-3: saving inside the apps", () => {
  const inApp = (saveFileMock: ReturnType<typeof vi.fn>) => {
    vi.stubGlobal("document", { documentElement: { getAttribute: (name: string) => name === "data-app" ? "1" : null } });
    vi.stubGlobal("window", { Capacitor: { Plugins: { StoreRules: {
      fileSupport: async () => ({ save: true, print: true }), saveFile: saveFileMock, fileTicket: async () => ({ ticket: "t" }) } } }, location: { href: "https://example.test/library", origin: "https://example.test" } });
  };
  it("never hands a file to the share sheet once the account has changed", async () => {
    const native = vi.fn(async () => ({ outcome: "shared" }));
    inApp(native);
    expect(await saveFile({ name: "household-choices.json", type: "application/json", data: "{}" }, undefined, () => false)).toBe("failed");
    expect(native).not.toHaveBeenCalled();
    expect(await saveFile({ name: "household-choices.json", type: "application/json", data: "{}" }, undefined, () => true)).toBe("shared");
    expect(native).toHaveBeenCalledTimes(1);
  });
  it("never saves a sign-in redirect or an error page as a JSON file", async () => {
    const native = vi.fn(async () => ({ outcome: "shared" }));
    inApp(native);
    const respond = (body: string, type: string, redirected = false) => vi.fn(async () => ({
      ok: true, redirected, headers: { get: () => type }, blob: async () => new Blob([body], { type }) }));
    vi.stubGlobal("fetch", respond("<html>Sign in</html>", "text/html"));
    expect(await saveFromUrl({ name: "account-purchases.json", type: "application/json", url: "/api/account/export" })).toBe("failed");
    vi.stubGlobal("fetch", respond("{}", "application/json", true));
    expect(await saveFromUrl({ name: "account-purchases.json", type: "application/json", url: "/api/account/export" })).toBe("failed");
    expect(native).not.toHaveBeenCalled();
    vi.stubGlobal("fetch", respond('{"purchases":[]}', "application/json"));
    expect(await saveFromUrl({ name: "account-purchases.json", type: "application/json", url: "/api/account/export" })).toBe("shared");
  });
});

describe("Astra R58 J01-2, R59 J01-4 and J01-6 (28 Dec)", () => {
  afterEach(() => { vi.unstubAllEnvs(); });
  it("says Clear removes KeepWise choices only, once clear-scope opens", async () => {
    const { CLEAR_SCOPE } = await import("../../components/MemberHousehold");
    expect(CLEAR_SCOPE.title).toBe("Clear the KeepWise choices saved in this browser");
    expect(CLEAR_SCOPE.not).toBe("This does not clear your browsing history or delete downloaded copies of your plan.");
  });
  it("gives the search box's privacy line only with typing-privacy open", async () => {
    const { searchStatus, SEARCH_WORDS } = await import("../../features/library-search/ui/search");
    expect(searchStatus(false, 0, false)).toBe(SEARCH_WORDS.local);
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "typing-privacy");
    expect(searchStatus(false, 0, false)).toBe("Search the library without entering names or private details. Your browser or keyboard may process what you type. Clear your search when you finish.");
  });
  it("never says nothing was sent anywhere once calendar-words opens", async () => {
    const { CALENDAR_DONE } = await import("../../features/calendar-reminders/ui/button");
    expect(CALENDAR_DONE).not.toMatch(/Nothing was sent/);
    expect(CALENDAR_DONE).toMatch(/may sync to other devices/);
  });
});
