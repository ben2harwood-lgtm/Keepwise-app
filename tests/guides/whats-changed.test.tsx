import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WhatsChangedPage from "../../app/library/whats-changed/page";
import WhatsChangingPage from "../../app/library/whats-changing/page";
import { claims } from "../../content/claims/register.json";
import { requireLibraryAccess } from "../../lib/guard";
import * as guides from "../../lib/guides";
import { allActions, buildPlan } from "../../lib/household/plan";
import { finishCheckIn, markDone, setLater, startMap, type HouseholdMap } from "../../lib/household/state";
import { storeHousehold } from "../../lib/household/store";
import { shouldServe } from "../../lib/launch";
import * as member from "../../lib/member/browser";
import { emptyMember } from "../../lib/member/state";
import { isFreeSitePath } from "../../lib/release";
import * as sharing from "../../lib/sync/viewer";
import { syncDisclosed } from "../../lib/sync/switch";
import * as corrections from "../../lib/trust/corrections";
import * as trustClaims from "../../lib/trust/claims";
import * as freshnessPage from "../../lib/trust/freshness-page";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";
import { waitingUntouchedOrApproved } from "../helpers/switch-state";

// These tests describe the page with guide check dates on, whatever the build holds (lib/launch.ts). Locked, no check shows at all:
// tests/trust/guide-check-dates-off.test.tsx.
vi.mock("../../lib/trust/guide-check-dates-approval.mjs", async (load) => ({
  ...(await load<typeof import("../../lib/trust/guide-check-dates-approval.mjs")>()),
  GUIDE_CHECK_DATES_APPROVAL: { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd".repeat(5), checker: "ab".repeat(32), answer: "cd".repeat(32), passedOn: "2026-12-10", benAgreedOn: "2026-12-11" },
}));
vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
const entries = vi.hoisted(() => [] as corrections.Correction[]);
vi.mock("../../content/corrections/log.json", () => ({ default: { entries } }));

// Test household only. Source repair in docs/content/guides-qa-2026-12.md, section 4, row 34.
const householdCorrection: corrections.Correction = {
  id: "COR-001", page: "/guides/fortnite-settings", title: "Fortnite: chat, spending and time limits",
  action: "corrected", what: "We corrected the guide to say you can set a daily play limit in Fortnite.",
  why: "We mixed up the daily limit with the weekly email report.",
  reportedOn: "2026-12-12", confirmedOn: "2026-12-12", fixedOn: "2026-12-12",
};

async function renderChanges(register: typeof claims = claims) {
  const html = renderToStaticMarkup(await WhatsChangedPage());
  expect(checkRenderedClaims("/library/whats-changed", html.replace(/<[^>]+>/g, " "), register)).toEqual([]);
  return html;
}

// The guide-check lines on the member pages (Astra B61). Until Ben signs them none of them shows.
const MEMBER_LINES = ["CLM-8182", "CLM-8184", "CLM-433-009", "CLM-433-010", "CLM-433-011", "CLM-433-015", "CLM-433-016"];
/** As if Ben had signed these lines: each still shows only from its own source file and on the routes it lists. */
function signOff(ids = MEMBER_LINES) {
  const signed = claims.map((c) => ids.includes(c.id) ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-01" } : c);
  const lines = signed.filter((c) => ids.includes(c.id));
  vi.spyOn(trustClaims, "templateClaim").mockImplementation((wording, source, surface) =>
    lines.some((c) => c.wording === wording && c.sources.includes(source) && c.surfaces.includes(surface)));
  vi.spyOn(trustClaims, "checkRuleClaim").mockImplementation((id, wording, surface) =>
    lines.some((c) => c.id === id && c.wording === wording && c.surfaces.includes(surface)));
  return signed as typeof claims;
}

/** The lines as the real register has them: all still waiting for Ben (clean), or all approved (switched on). */
const MEMBER_CLAIMS = MEMBER_LINES.map((id) => claims.find((c) => c.id === id)!);
const REAL_PENDING = MEMBER_CLAIMS.every((c) => c.status === "pending-ben");
/**
 * The pending page. The real gate answers for each line against the real register on every surface it lists: closed
 * while the line waits, open once it is approved by name and date (from that date on). While they wait, the page renders through the real
 * gate. Once the register approves them (switched on), the pending page is still checked, with the lines held back.
 */
function pendingGate() {
  expect(REAL_PENDING || MEMBER_CLAIMS.every((c) => c.status === "approved")).toBe(true);
  for (const c of MEMBER_CLAIMS) {
    expect(waitingUntouchedOrApproved(c as never), c.id).toBe(true);
    for (const surface of c.surfaces!) {
      const real = c.sources.includes("lib/trust/check-rule.ts")
        ? trustClaims.checkRuleClaim(c.id, c.wording, surface) : trustClaims.templateClaim(c.wording, c.sources[0], surface);
      // Approved lines show from their approval day on (lib/trust/claims.ts signedOff), never before it.
      const today = new Date().toISOString().slice(0, 10);
      expect(real, `${c.id} on ${surface}`).toBe(!REAL_PENDING && (c as { approvedOn?: string }).approvedOn! <= today);
    }
  }
  if (!REAL_PENDING) signOff([]);
}

afterEach(() => {
  entries.length = 0;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the dashboard’s What’s changed destination", () => {
  const yesterday = "2026-12-11";
  const today = "2026-12-12";
  const family = (madeOn = yesterday) => startMap({ adults: [], children: ["11-12"], older: [] }, madeOn);

  async function renderDashboard(map: HouseholdMap | null, message = "") {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${today}T12:00:00Z`));
    const update = vi.fn();
    vi.spyOn(member, "useMember").mockReturnValue({
      state: { ...emptyMember(), version: 2, slices: storeHousehold({}, map) }, ready: true, readError: false, message, update,
    });
    // With household sharing on (syncDisclosed: /api/sync served), the page first asks whether this browser shares a
    // household. Unanswered, it offers only the plan link and no task. These households are this browser's own, not
    // shared: answer that, unless the test has answered it already.
    if (syncDisclosed() && !vi.isMockFunction(sharing.useSharingHere)) {
      const asking = renderToStaticMarkup(await WhatsChangingPage());
      // (A correction fixed by today takes the task's place, so the plan link, the task section's, shows only without one.)
      const fixed = entries.some((entry) => entry.fixedOn <= today);
      expect(asking.includes('href="/library/household">Open your household plan</a>')).toBe(!fixed);
      expect(asking).not.toMatch(/Next household task|Make your household map/);
      vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: false, viewer: null });
    }
    const html = renderToStaticMarkup(await WhatsChangingPage());
    expect(update).not.toHaveBeenCalled();
    expect(html).toContain("Source consultations for your saved choices");
    expect(html).not.toContain("local candidate");
    expect(checkRenderedClaims("/library/whats-changing", html.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
    return html;
  }

  it("shows a dated source repair that reopens a completed task in the test household", async () => {
    // Test log only. The fix date is from docs/content/guides-qa-2026-12.md, section 4, row 2 (ca31f38).
    const guide = guides.getGuide("ai-and-schoolwork")!;
    const fix: corrections.Correction = {
      id: "COR-001", page: `/guides/${guide.slug}`, title: guide.title, action: "corrected",
      reportedOn: today, confirmedOn: today, fixedOn: today,
      what: "We replaced the link to the coursework briefing with the Ofqual lesson plan.",
      why: "The briefing was removed from the GOV.UK collection.",
    };
    expect(guide.sourceLinks.some(source => source.url.includes("lesson-plan-ai-and-your-coursework"))).toBe(true);
    const map = markDone(family(), "pact:p2", 1, yesterday);
    const task = () => buildPlan(map, today).actions.find(a => a.key === "pact:p2");
    expect(task()?.status).toBe("done");
    entries.push(fix);
    expect(corrections.checkCorrections(entries)).toEqual([]);
    expect(task()).toMatchObject({ status: "updated", correction: { id: fix.id, fixedOn: today } });
    const html = await renderDashboard(map);
    expect(html).toContain(`href="${fix.page}">${fix.title}</a>`);
    expect(html).toContain('<strong>Corrected</strong> on <time dateTime="2026-12-12">12 December 2026</time>');
    expect(html).toContain(fix.what);
    expect(html).toContain(fix.why);
    expect(html).not.toMatch(/No reviewed change announcements|Next household task|haven’t corrected/);
  });

  it("shows the next open task after a completed one, ignoring future corrections", async () => {
    entries.push({ ...householdCorrection, fixedOn: "2026-12-13" });
    const html = await renderDashboard(markDone(family(), "codeword", 1, yesterday));
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain("Next household task");
    expect(html).toContain('href="/library/household#this-week">Choose who you would check with</a>');
    expect(html).not.toContain("Agree a family code word");
    expect(html).not.toContain(householdCorrection.what);
  });

  it("shows the first deferred task with its date when nothing is open", async () => {
    let map = family();
    for (const action of allActions(map)) {
      map = setLater(map, action.key, action.key === "firsthour" ? "2026-12-15" : "2026-12-19");
    }
    const html = await renderDashboard(map);
    expect(html).toContain("Read the first-hour steps once");
    expect(html).toContain('<time dateTime="2026-12-15">15 December 2026</time>');
  });

  it("dates an overdue recheck from the completion mark", async () => {
    const map = markDone(family("2026-06-14"), "codeword", 1, "2026-06-14");
    const html = await renderDashboard(finishCheckIn(map, yesterday));
    expect(html).toContain('href="/library/household#this-week">Agree a family code word and the callback rule</a>');
    expect(html).toContain('Overdue since <time dateTime="2026-12-11">11 December 2026</time>');
  });

  it("shows the quarterly check-in when all reviews are further away", async () => {
    let map = family();
    for (const action of allActions(map)) map = markDone(map, action.key, action.v, yesterday);
    const html = await renderDashboard(map);
    expect(html).toContain('href="/library/household#check-in">Family check-in</a>');
    expect(html).toContain('<time dateTime="2027-03-12">12 March 2027</time>');
  });

  it("offers a starting point without guessing a task for a missing map", async () => {
    const html = await renderDashboard(null);
    expect(html).toContain('href="/library/household">Make your household map</a>');
    expect(html).not.toContain("Next household task");
  });

  it("withholds tasks while the shared household viewer is unresolved", async () => {
    vi.spyOn(sharing, "useSharingHere").mockReturnValue({ loaded: true, shared: true, viewer: null, unchosen: true });
    const html = await renderDashboard(family());
    expect(html).not.toMatch(/Next household task|Agree a family code word|Make your household map/);
  });

  it("does not show a stale task after a failed read", async () => {
    const html = await renderDashboard(family(), "Saved choices could not be read.");
    expect(html).toContain('href="/library/household">Open your household plan</a>');
    expect(html).not.toMatch(/Next household task|Agree a family code word|Make your household map/);
  });
});

describe("member guide changes", () => {
  it("stays off the launch lists and checks access before reading either source", async () => {
    const path = "/library/whats-changed";
    expect(shouldServe(path, undefined)).toBe(false);
    expect(isFreeSitePath(path)).toBe(false);
    const readGuides = vi.spyOn(guides, "getGuides");
    const readLog = vi.spyOn(corrections, "getCorrections");
    vi.mocked(requireLibraryAccess).mockRejectedValueOnce(new Error("DENIED"));
    await expect(WhatsChangedPage()).rejects.toThrow("DENIED");
    expect(readGuides).not.toHaveBeenCalled();
    expect(readLog).not.toHaveBeenCalled();
  });

  it("shows the latest confirmed checks without changing catalogue order or inventing corrections", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    const guide = guides.getGuides()[0];
    const catalogue = Array.from({ length: 11 }, (_, i) => ({
      ...guide, slug: `guide-${i}`, title: `Guide ${i}`, sourcesCheckedOn: `2025-02-${String(i + 1).padStart(2, "0")}`,
    }));
    catalogue.push({ ...guide, sourcesCheckedOn: "2999-01-01" });
    vi.spyOn(guides, "getGuides").mockReturnValue(catalogue);

    // Pending: no date, no check line and no link that promises checks.
    pendingGate();
    const pending = await renderChanges();
    expect(pending).toContain("haven’t corrected or withdrawn");
    expect(pending).not.toMatch(/Our check was due on|Recent guide checks|An AI model checked|href="\/guides\/|href="\/trust\/freshness"/);

    const register = signOff();
    const html = await renderChanges(register);
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain("Our check was due on");
    expect(html).toContain("for <strong>Guide 0</strong>");
    expect(html).not.toContain("Next source review due on");
    expect(html).toContain('href="/trust/corrections"');
    // The link waits for the freshness page itself to open.
    expect(html).not.toContain('href="/trust/freshness"');
    vi.spyOn(freshnessPage, "freshnessListAvailable").mockReturnValue(true);
    expect(await renderChanges(register)).toContain('<a href="/trust/freshness">See confirmed guide checks and gaps.</a>');
    // The ten most recent are overdue here, so none is listed as a check, and there is no heading over nothing.
    expect(html).not.toMatch(/Recent guide checks|An AI model checked/);
    // On a day when they are current, they are listed newest first, after the line that says what a date means.
    vi.setSystemTime(new Date("2025-02-20T12:00:00Z"));
    const current = await renderChanges(register);
    expect(current).toContain("A check date means an AI model checked every part of that version of the guide against the sources it lists, on that day. Editing a guide doesn&#x27;t count.");
    expect(current).toContain('An AI model checked every part of this version of the guide against the sources it lists on <time dateTime="2025-02-11">11 February 2025</time>.');
    expect(current.match(/href="\/guides\/[^"]+"/g)).toEqual(
      catalogue.slice(1, 11).reverse().map((g) => `href="/guides/${g.slug}"`),
    );
    expect(catalogue[0].slug).toBe("guide-0");
    expect(html).not.toContain(guide.body);
    expect(html + current).not.toContain("2999");
  });

  it.each(["2027-02-09", "2027-02-10"])("shows an overdue check before the next one, outside the ten most recent, on %s", async (today) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${today}T12:00:00Z`));
    const guide = guides.getGuides()[0];
    const recent = Array.from({ length: 10 }, (_, i) => ({
      ...guide, slug: `recent-${i}`, title: `Recent ${i}`, kind: "Setup guide", sourcesCheckedOn: "2027-01-01",
    }));
    const homework = { ...guide, slug: "homework", title: "AI and homework", kind: "AI guide", sourcesCheckedOn: "2026-12-12" };
    const overdue = { ...guide, slug: "overdue", title: "Already overdue", kind: "AI guide", sourcesCheckedOn: "2026-12-10" };
    const read = vi.spyOn(guides, "getGuides").mockReturnValue([...recent, overdue, homework]);
    // A correction dated later doesn't count yet, and the check status shows either way (J01-13).
    entries.push({ ...householdCorrection, fixedOn: "2027-02-11" });
    const register = signOff();
    const html = await renderChanges(register);
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain('Our check was due on <time dateTime="2027-02-08">8 February 2027</time> for <strong>Already overdue</strong>');
    expect(html).not.toContain("Next source review due on");
    expect(html).not.toContain(householdCorrection.what);

    read.mockReturnValue([...recent, homework]);
    const next = await renderChanges(register);
    expect(next).toContain('Next source review due on <time dateTime="2027-02-10">10 February 2027</time> for <strong>AI and homework</strong>');
    expect(next).not.toContain("Our check was due on");
  });

  it("shows the check status once, whether or not there are corrections", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
    const guide = guides.getGuides()[0];
    vi.spyOn(guides, "getGuides").mockReturnValue([{ ...guide, kind: "Setup guide", sourcesCheckedOn: "2026-12-01" }]);
    entries.push(householdCorrection);
    const html = await renderChanges(signOff());
    expect(html).toContain(householdCorrection.what);
    expect(html.match(/Next source review due on/g)).toHaveLength(1);
    expect(html).toContain('<time dateTime="2027-03-01">1 March 2027</time>');
  });

  it("checks each line against the route it is really on", async () => {
    const check = vi.spyOn(trustClaims, "templateClaim");
    await renderChanges();
    expect(new Set(check.mock.calls.map((call) => call[2]))).toEqual(new Set(["/library/whats-changed"]));
    check.mockClear();
    vi.spyOn(member, "useMember").mockReturnValue({ state: emptyMember(), ready: true, readError: false, message: "", update: vi.fn() });
    renderToStaticMarkup(await WhatsChangingPage());
    expect(new Set(check.mock.calls.map((call) => call[2]))).toEqual(new Set(["/library/whats-changing"]));
    // A line signed for one route doesn't show on the other.
    signOff(["CLM-433-011"]);
    vi.spyOn(freshnessPage, "freshnessListAvailable").mockReturnValue(true);
    expect(renderToStaticMarkup(await WhatsChangedPage())).toContain("See confirmed guide checks and gaps.");
    expect(renderToStaticMarkup(await WhatsChangingPage())).not.toContain("See confirmed guide checks and gaps.");
  });

  it("does not invent a date when there are no confirmed checks", async () => {
    const guide = guides.getGuides()[0];
    vi.spyOn(guides, "getGuides").mockReturnValue([
      { ...guide, sourcesCheckedOn: undefined, updatedAt: "2026-12-01" }, { ...guide, sourcesCheckedOn: "2999-01-01" },
    ]);
    pendingGate();
    const pending = await renderChanges();
    expect(pending).not.toMatch(/No full source checks|<time/);
    const html = await renderChanges(signOff());
    expect(html).toContain("haven’t corrected or withdrawn");
    // Said once, not again under "Recent guide checks".
    expect(html.match(/No full source checks are confirmed for the current guides\./g)).toHaveLength(1);
    expect(html).not.toContain("<time");
  });

  it("shows a test household one dated correction instead of the next check", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-12T12:00:00Z"));
    entries.push(householdCorrection);
    expect(corrections.checkCorrections(entries)).toEqual([]);
    const html = await renderChanges();
    expect(html).toContain(`href="${householdCorrection.page}">${householdCorrection.title}</a>`);
    expect(html.match(/<strong>Corrected<\/strong>/g)).toHaveLength(1);
    expect(html).toContain('<strong>Corrected</strong> on <time dateTime="2026-12-12">12 December 2026</time>');
    expect(html).toContain(householdCorrection.what);
    expect(html).toContain(householdCorrection.why);
    expect(html).not.toContain("haven’t corrected or withdrawn");
    expect(html).not.toMatch(/next guide check|Next source review/);
  });

  it("shows each fix and withdrawal by date, with its reason, even without guide checks", async () => {
    const fix = {
      id: "COR-001", page: "/guides/first-iphone", title: "First iPhone", action: "corrected",
      what: "We updated the steps.", why: "The menu moved.",
      reportedOn: "2025-01-01", confirmedOn: "2025-01-02", fixedOn: "2025-01-03",
    } as const;
    entries.push(fix, { ...fix, id: "COR-002", action: "withdrawn", fixedOn: "2025-01-04",
      what: "We removed a step.", why: "The setting is no longer available." },
      { ...fix, id: "COR-003", fixedOn: "2999-01-01", title: "Future change" });
    vi.spyOn(guides, "getGuides").mockReturnValue([]);
    const html = await renderChanges(signOff());
    expect(html).toContain("No full source checks are confirmed for the current guides.");
    expect(html).toContain('href="/guides/first-iphone">First iPhone</a>');
    expect(html).toMatch(/Withdrawn.*4 January 2025.*Corrected.*3 January 2025/);
    for (const entry of entries.slice(0, 2)) {
      expect(html).toContain(entry.what);
      expect(html).toContain(entry.why);
    }
    expect(html).not.toContain("Future change");
  });
});
