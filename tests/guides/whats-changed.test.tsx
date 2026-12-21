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
import * as corrections from "../../lib/trust/corrections";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
// The member page's rewritten lines (Astra round 6, B4) show only once Ben signs them off. These tests check the page
// as it will be after that sign-off, so they approve exactly those template lines and nothing else.
vi.mock("../../content/claims/register.json", async (importOriginal) => {
  const m = await importOriginal<{ claims: { sources?: string[]; owner?: string; status: string }[] }>();
  const claims = m.claims.map((c) => c.owner === "KW-TRUST-A" && c.sources?.includes("components/guides/MemberGuideChanges.tsx")
    ? { ...c, status: "approved", approvedBy: "Ben", approvedOn: "2026-12-01" } : c);
  return { claims, default: { claims } };
});
const entries = vi.hoisted(() => [] as corrections.Correction[]);
vi.mock("../../content/corrections/log.json", () => ({ default: { entries } }));

// Test household only. Source repair in docs/content/guides-qa-2026-12.md, section 4, row 34.
const householdCorrection: corrections.Correction = {
  id: "COR-001", page: "/guides/fortnite-settings", title: "Fortnite: chat, spending and time limits",
  action: "corrected", what: "We corrected the guide to say you can set a daily play limit in Fortnite.",
  why: "We mixed up the daily limit with the weekly email report.",
  reportedOn: "2026-12-12", confirmedOn: "2026-12-12", fixedOn: "2026-12-12",
};

async function renderChanges() {
  const html = renderToStaticMarkup(await WhatsChangedPage());
  expect(checkRenderedClaims("/library/whats-changed", html.replace(/<[^>]+>/g, " "), claims)).toEqual([]);
  return html;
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

  it("shows the latest dated checks without changing catalogue order or inventing corrections", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    const guide = guides.getGuides()[0];
    const catalogue = Array.from({ length: 11 }, (_, i) => ({
      ...guide, slug: `guide-${i}`, title: `Guide ${i}`, sourcesCheckedOn: `2025-02-${String(i + 1).padStart(2, "0")}`,
    }));
    catalogue.push({ ...guide, sourcesCheckedOn: "2999-01-01" });
    vi.spyOn(guides, "getGuides").mockReturnValue(catalogue);
    const html = await renderChanges();
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain("Our check was due on");
    expect(html).toContain("for <strong>Guide 0</strong>");
    expect(html).not.toContain("next guide check");
    expect(html).toContain('href="/trust/corrections"');
    expect(html).toContain('href="/trust/freshness"');
    expect(html).toContain('<time dateTime="2025-02-11">11 February 2025</time>');
    expect(html.match(/href="\/guides\/[^"]+"/g)).toEqual(
      catalogue.slice(1, 11).reverse().map((g) => `href="/guides/${g.slug}"`),
    );
    expect(catalogue[0].slug).toBe("guide-0");
    expect(html).not.toContain(guide.body);
  });

  it.each(["2027-02-09", "2027-02-10"])("shows the next check outside the ten most recent on %s", async (today) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(`${today}T12:00:00Z`));
    const guide = guides.getGuides()[0];
    const recent = Array.from({ length: 10 }, (_, i) => ({
      ...guide, slug: `recent-${i}`, title: `Recent ${i}`, kind: "Setup guide", sourcesCheckedOn: "2027-01-01",
    }));
    vi.spyOn(guides, "getGuides").mockReturnValue([
      ...recent,
      { ...guide, slug: "overdue", title: "Already overdue", kind: "AI guide", sourcesCheckedOn: "2026-12-10" },
      { ...guide, slug: "homework", title: "AI and homework", kind: "AI guide", sourcesCheckedOn: "2026-12-12" },
    ]);
    entries.push({ ...householdCorrection, fixedOn: "2027-02-11" });
    const html = await renderChanges();
    expect(html).toContain("haven’t corrected or withdrawn");
    // An overdue check comes before a future one (Astra round 6, B4).
    expect(html).toContain('Our check was due on <time dateTime="2027-02-08">8 February 2027</time> for <strong>Already overdue</strong>');
    expect(html).not.toContain(householdCorrection.what);
    expect(html).not.toContain("AI and homework</strong>");
  });

  it("does not invent a date when there are no recorded checks", async () => {
    const guide = guides.getGuides()[0];
    vi.spyOn(guides, "getGuides").mockReturnValue([
      { ...guide, sourcesCheckedOn: "" }, { ...guide, sourcesCheckedOn: "2999-01-01" },
    ]);
    const html = await renderChanges();
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain("No full guide source checks are recorded");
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
    expect(html).not.toContain("next guide check");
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
    const html = await renderChanges();
    expect(html).toContain("No full guide source checks are recorded");
    expect(html).toContain('href="/guides/first-iphone">First iPhone</a>');
    expect(html).toMatch(/Withdrawn.*4 January 2025.*Corrected.*3 January 2025/);
    for (const entry of entries.slice(0, 2)) {
      expect(html).toContain(entry.what);
      expect(html).toContain(entry.why);
    }
    expect(html).not.toContain("Future change");
  });
});
