// Regression tests for the fin-code fixes, 29 Dec 2026: Astra roll-93 Q03 (sharing screens) and roll-96 Q05 to Q07
// (household plan and member tools). Each test names the finding it guards.
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const lines = vi.hoisted(() => ({ held: false }));
vi.mock("../../lib/safety/line-fixes", async (original) => {
  const real = await original<typeof import("../../lib/safety/line-fixes")>();
  return { ...real, QUICK_EXIT_LINE: { ...real.QUICK_EXIT_LINE, get held() { return lines.held; } } };
});
vi.mock("next/link", () => ({
  default: ({ href, prefetch, children, ...rest }: { href: string; prefetch?: boolean; children: React.ReactNode }) =>
    <a href={href} data-prefetch={String(prefetch)} {...rest}>{children}</a>,
}));

import { AbuseFirst } from "../../components/sync/AbuseFirst";
import { AdultRemoval, Code, RemoveConfirm, SharingApp, StopHere } from "../../components/sync/SharingApp";
import { QUICK_EXIT_LINE } from "../../lib/safety/line-fixes";
import { bandReviewKey } from "../../components/household/AgeUp";
import { LAST_BROWSER_ACCESS, keptFirst, stillFinished } from "../../components/household/MapHome";
import { Glance } from "../../components/household/HouseholdGlance";
import { ChildCard } from "../../components/household/ChildCard";
import { PageCovered } from "../../components/household/covered";
import { REMINDER_WORDS } from "../../lib/household/reminder-words";
import { allActions, buildPlan } from "../../lib/household/plan";
import { addPerson, markDone, startMap, undoDone, updatePerson } from "../../lib/household/state";
import { reportAddress } from "../../features/link-and-qr/ui/report";
import { readLink } from "../../features/link-and-qr/logic/sender";
import LinkAndQrScreen from "../../features/link-and-qr/ui/index";
import { checkPrompt, findHealthWords, needsCrisisLine } from "../../features/prompt-privacy/logic/check";
import { findCheck } from "../../features/privacy-review/guidance";
import { ChecklistView } from "../../features/privacy-review/ui/checklist";
import { saveMark, saveRun } from "../../features/browser-check/ui/index";
import { HISTORY_KEY, ROUTER_KEY, parseHistory, type SavedRun } from "../../features/browser-check/logic/history";
import { clearRevision } from "../../components/MemberHousehold";
import { BACKUP_AT_KEY, REMINDERS_KEY } from "../../lib/household/storage-keep";

const register = JSON.parse(readFileSync("content/claims/register.json", "utf8")).claims as { id: string; wording: string; status: string }[];
const claim = (id: string) => register.find((c) => c.id === id)!;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const day = "2026-12-11";
const schema = { lessonKeys: [], practice: [], tools: [], phoneStepKeys: [], sliceReaders: {} };
function storage() {
  const map = new Map<string, string>();
  return { map, localStorage: { get length() { return map.size; }, key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) } };
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); lines.held = false; });

describe("roll-93 Q03: the sharing screens", () => {
  it("J01-4: says, before every way of leaving or removing, that membership access can end both ways", () => {
    for (const id of ["CLM-424-402", "CLM-424-403", "CLM-424-404"]) expect(claim(id).status).toBe("pending-ben");
    expect(LAST_BROWSER_ACCESS).toBe(claim("CLM-424-402").wording);
    // The household page's two ways out: Start again while sharing, and the plan-cleared screen.
    const home = readFileSync("components/household/MapHome.tsx", "utf8");
    expect(home.slice(home.indexOf("{enrolled ? <div>"), home.indexOf("Stop sharing here and clear the map"))).toContain("{LAST_BROWSER_ACCESS}");
    const app = readFileSync("components/household/HouseholdApp.tsx", "utf8");
    const cleared = app.slice(app.indexOf('aria-labelledby="cleared-here"'), app.indexOf("Stop sharing on this browser"));
    expect(cleared).toContain("<p>{LAST_BROWSER_ACCESS}</p>");
    for (const removing of [{ adult: "a1", label: "Adult" }, { device: "d1", label: "AB12" }]) {
      const html = text(renderToStaticMarkup(<RemoveConfirm removing={removing} busy={false} onCancel={() => {}} onRemove={() => {}} />));
      expect(html).toContain(claim("CLM-424-403").wording);
    }
    const stop = text(renderToStaticMarkup(<StopHere schema={schema} onDone={() => {}} />));
    expect(stop).toContain(claim("CLM-424-404").wording);
  });

  it("J01-7: Quick exit says what it can't hide, and the call-log line comes before any number that opens a call", () => {
    const page = renderToStaticMarkup(<SharingApp baseSchema={schema} canStart signedIn />);
    const exit = page.indexOf("Quick exit");
    expect(exit).toBeGreaterThan(-1);
    const note = page.indexOf("Use Quick exit to leave this page.");
    expect(note).toBeGreaterThan(exit);
    expect(note).toBeLessThan(page.indexOf("tel:"));
    const abuse = renderToStaticMarkup(<AbuseFirst id="x" />);
    expect(text(abuse)).toContain(QUICK_EXIT_LINE.CALL_LOG);
    expect(abuse.indexOf(QUICK_EXIT_LINE.CALL_LOG.slice(0, 20))).toBeLessThan(abuse.indexOf("tel:"));
    // Unsigned, neither shows: pending words never render.
    lines.held = true;
    expect(text(renderToStaticMarkup(<AbuseFirst id="x" />))).not.toContain(QUICK_EXIT_LINE.CALL_LOG);
    expect(text(renderToStaticMarkup(<SharingApp baseSchema={schema} canStart signedIn />))).not.toContain(QUICK_EXIT_LINE.text);
  });

  it("J01-10: the account page keeps the way to leave when the household lookup fails", () => {
    expect(claim("CLM-424-400").status).toBe("pending-ben");
    const account = readFileSync("app/account/page.tsx", "utf8");
    expect(account).toMatch(/householdBrowsers\(db, session\.user\.id\)\.catch\(\(\) => \{ householdUnknown = true; return -1; \}\)/);
    const section = account.slice(account.indexOf("{(browsers > 0 || householdUnknown) && <>"), account.indexOf("Leave shared households</button>"));
    expect(section).toContain("We couldn’t check whether this account has browsers in a shared household.");
    expect(section).toContain('<form action="/api/account/household" method="post">');
    // J01-6: the form says whose page it is.
    expect(section).toContain("<AdultField id={session.user.id} />");
  });

  it("J01-11: what the first-phone bridge copied into the map is said to be shared", () => {
    const start = text(renderToStaticMarkup(<SharingApp baseSchema={schema} canStart signedIn />));
    expect(start).toContain(claim("CLM-424-061").wording);
    expect(readFileSync("components/household/FirstPhoneStart.tsx", "utf8")).toMatch(/firstMap\(start\.ageBand, \[start\.phone\]/);
  });

  it("J01-12: codes are spelled out for screen readers, and each Remove button is named after its target", () => {
    const code = renderToStaticMarkup(<Code code="4821 9076" label="Join code" />);
    expect(code).toContain('aria-hidden="true">4821 9076</span>');
    expect(code).toContain('<span class="visually-hidden">Join code 4 8 2 1 9 0 7 6</span>');
    const members = [{ id: "d1", adultId: "a1", adult: "b•••@example.test", mine: false }, { id: "d2", adultId: "a2", adult: "c•••@example.test", mine: false }];
    const removal = renderToStaticMarkup(<AdultRemoval members={members as never} busy={false} onAsk={() => {}} />);
    expect(removal).toContain('aria-labelledby="rm-adult-a1 adult-a1"');
    expect(removal).toContain('id="adult-a2"');
    const sharing = readFileSync("components/sync/SharingApp.tsx", "utf8");
    expect(sharing).toContain("aria-labelledby={`rm-${member.id} who-${member.id}`}");
    // The confirmation's heading takes the focus as it opens.
    const confirm = renderToStaticMarkup(<RemoveConfirm removing={{ device: "d1", label: "AB12" }} busy={false} onCancel={() => {}} onRemove={() => {}} />);
    expect(confirm).toMatch(/<h3 id="remove-h"[^>]*tabindex="-1"/);
  });
});

describe("roll-96 Q06: what the adult sees and does", () => {
  it("J01-1: the child's card closes while the account check covers the page", () => {
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,child");
    const covered = renderToStaticMarkup(<PageCovered.Provider value><ChildCard map={null} onClose={() => {}} /></PageCovered.Provider>);
    expect(covered).toBe("");
    // Uncovered it renders into document.body, which the server renderer refuses: proof it would show.
    expect(() => renderToStaticMarkup(<ChildCard map={null} onClose={() => {}} />)).toThrow();
    expect(readFileSync("components/household/Fold.tsx", "utf8")).toContain("if (!mounted || covered) return null;");
    expect(readFileSync("components/household/BrowserBoundary.tsx", "utf8")).toContain("<PageCovered.Provider value={!!offer}>");
  });

  it("J01-2: the unfinished-record link is never prefetched", () => {
    vi.stubEnv("KEEPWISE_RELEASE", "r1");
    vi.stubEnv("LAUNCH_ALL", "1");
    vi.stubEnv("KEEPWISE_DASHBOARD_COPY", "dashboard,times,times-step,problem-line");
    const map = updatePerson(startMap({ adults: ["partner"], children: ["11-12"], older: [] }, day), "p3", { devices: ["iphone"] });
    const html = renderToStaticMarkup(<Glance map={map} viewer={null} today={day} problem={{ on: day }} />);
    expect(html).toMatch(/<a href="\/library\/x\/something-happened" data-prefetch="false">Carry on where you left off/);
  });

  it("J01-3: a finished review is keyed to its child, so it never carries over to the next one", () => {
    let map = startMap({ adults: [], children: ["11-12"], older: [] }, day);
    map = addPerson(map, "child", day, "11-12");
    const [one, two] = map.people.filter((p) => p.role === "child").map((p) => ({ ...p, bandOn: day }));
    expect(bandReviewKey(one)).not.toBe(bandReviewKey(two));
    expect(bandReviewKey(one)).not.toBe(bandReviewKey({ ...one, bandOn: "2027-12-11" }));
    expect(readFileSync("components/household/MapHome.tsx", "utf8")).toContain("<BandReview key={bandReviewKey(reviewed)}");
  });

  it("J01-5: plan reminders turned on in another tab after the list was shown make Clear everything ask again", () => {
    const { localStorage } = storage();
    vi.stubGlobal("window", { localStorage });
    const asked = clearRevision(schema as never, "all");
    localStorage.setItem(REMINDERS_KEY, JSON.stringify({ owner: "a", on: day }));
    expect(clearRevision(schema as never, "all")).not.toBe(asked);
    const now = clearRevision(schema as never, "all");
    localStorage.setItem(BACKUP_AT_KEY, day);
    expect(clearRevision(schema as never, "all")).not.toBe(now);
  });

  it("J01-6: turning reminders off never says every record went when the marker stays", () => {
    expect(REMINDER_WORDS.cookieLeft).toBe(claim("CLM-422-991").wording);
    expect(REMINDER_WORDS.cookieLeft).not.toMatch(/records in this browser were removed/);
    expect(REMINDER_WORDS.cookieLeft).toContain("a marker beside your saved choices may still be in this browser");
  });

  it("J01-9: the first-step celebration goes once that step is undone, or tonight's time is taken away", () => {
    let map = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
    const plan = (m: typeof map) => buildPlan(m, day, allActions(m, null));
    const key = plan(map).actions[0].key;
    expect(stillFinished(map, plan(map), day, null)).toBe(false);
    map = markDone(map, key, plan(map).actions[0].v, day);
    expect(stillFinished(map, plan(map), day, key)).toBe(true);
    map = undoDone(map, key);
    expect(stillFinished(map, plan(map), day, key)).toBe(false);
    // Tonight's phone time: finished only while one is agreed.
    expect(stillFinished(map, plan(map), day, "times")).toBe(false);
  });

  it("roll-109 Q02 J01-4: a step undone and then gone from the plan doesn't bring the celebration back", () => {
    let map = updatePerson(startMap({ adults: [], children: ["11-12"], older: [] }, day), "p2", { devices: ["iphone"] });
    const plan = (m: typeof map) => buildPlan(m, day, allActions(m, null));
    const key = "phone:p2";
    map = markDone(map, key, plan(map).actions.find((a) => a.key === key)!.v, day);
    expect(keptFirst(plan(map), key)).toBe(key);
    map = undoDone(map, key);
    // Undone: forgotten at once.
    expect(keptFirst(plan(map), key)).toBeNull();
    // Then the phone goes, and with it the step: nothing is remembered, so nothing is finished.
    map = updatePerson(map, "p2", { devices: [] });
    expect(plan(map).actions.some((a) => a.key === key)).toBe(false);
    expect(stillFinished(map, plan(map), day, keptFirst(plan(map), null))).toBe(false);
    // Without the forgetting, the missing step would count as finished.
    expect(stillFinished(map, plan(map), day, key)).toBe(true);
  });
});

describe("roll-96 Q07: member tools", () => {
  it("J01-1: the iPhone location step looks at the child's phone, never shares the adult's", () => {
    const step = findCheck("iphone-location")!.steps.find((s) => s.id === "family")!;
    expect(step.instruction).toBe(claim("CLM-3686").wording);
    expect(step.instruction).toMatch(/^On your child’s iPhone/);
    expect(step.instruction).not.toContain("choose who to share with");
  });

  it("J01-4: a hosting company's ending never hides the whole host name", () => {
    const result = readLink("https://example-offer.s3.eu-west-2.amazonaws.com/");
    const report = reportAddress(result);
    // Since roll-109 Q03 J01-3 the first line itself names the whole host.
    expect(report.lines[0]).toBe("This link starts at example-offer.s3.eu-west-2.amazonaws.com.");
    expect(report.details).toContain("Full host name: example-offer.s3.eu-west-2.amazonaws.com");
    // A plain www address keeps its short result.
    expect(reportAddress(readLink("https://www.example.com/")).lines.some((l) => l.startsWith("Full address"))).toBe(false);
  });

  it("J01-5: a long paste reaches the length check whole: no native maxLength cuts it first", () => {
    const html = renderToStaticMarkup(<LinkAndQrScreen />);
    expect(html).not.toMatch(/maxlength/i);
    const padded = `https://royalmail.example.com${"a".repeat(4100)}@elsewhere.example/`;
    expect(readLink(padded)).toMatchObject({ kind: "invalid", reason: "too-long" });
  });

  it("J01-6: a run or tick in a second tab never brings back history another tab cleared", () => {
    const { localStorage } = storage();
    vi.stubGlobal("window", { localStorage });
    const run = (at: string) => ({ at, network: "home-wifi", browser: "Chrome", expectation: "cloudflare-family", headline: "could-not-verify",
      sites: { malware: "could-not-verify", adult: "not-checked" } }) as SavedRun;
    saveRun(run("2026-12-11T10:00:00.000Z"));
    expect(parseHistory(localStorage.getItem(HISTORY_KEY)).map((r) => r.at)).toEqual(["2026-12-11T10:00:00.000Z"]);
    saveMark("enter-addresses", true);
    // The other tab clears everything; this tab, still showing the old list, then saves a new run and a tick.
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(ROUTER_KEY);
    saveRun(run("2026-12-11T11:00:00.000Z"));
    expect(parseHistory(localStorage.getItem(HISTORY_KEY)).map((r) => r.at)).toEqual(["2026-12-11T11:00:00.000Z"]);
    saveMark("save-restart", true);
    expect(Object.keys(JSON.parse(localStorage.getItem(ROUTER_KEY)!))).toEqual(["save-restart"]);
  });

  it("J01-9: Go to this step changes nothing in the address", () => {
    const map = startMap({ adults: ["partner"], children: ["13-14"], older: [] }, "2026-12-01");
    map.people[2].apps = ["snapchat"]; map.people[2].devices = ["iphone"];
    const html = renderToStaticMarkup(<ChecklistView ready map={map} />);
    expect(html).not.toMatch(/href="#/);
    expect(readFileSync("features/privacy-review/ui/checklist.tsx", "utf8")).toContain("onClick={() => goTo(anchor(id, progress.next!.key))}>Go to this step</button>");
  });

  it("J01-8: link and QR results go when the page is left or brought back from the back-forward cache", () => {
    const screen = readFileSync("features/link-and-qr/ui/index.tsx", "utf8");
    expect(screen).toContain("useEffect(() => forgetOnLeave(window, () => latestClear.current()), []);");
  });

  it("J01-10: a labelled password with spaces is found whole, and so is a long link", () => {
    const prompt = "Password: correct horse battery staple\nThanks";
    const check = checkPrompt(prompt);
    if (check.status !== "complete") throw new Error(check.status);
    const found = check.findings.map((f) => prompt.slice(f.start, f.end));
    expect(found).toContain("correct horse battery staple");
    const link = `https://example.com/reset?token=${"x".repeat(450)}secret`;
    const linked = checkPrompt(`Use ${link} today`);
    if (linked.status !== "complete") throw new Error(linked.status);
    expect(linked.findings.map((f) => `Use ${link} today`.slice(f.start, f.end))).toContain(link);
  });

  it("J01-11: a plain sentence about suicide brings the crisis line and counts as a health detail", () => {
    expect(needsCrisisLine("My child is talking about suicide")).toBe(true);
    expect(needsCrisisLine("My child is talking about school")).toBe(false);
    expect(findHealthWords("My child is talking about suicide").length).toBe(1);
  });
});
