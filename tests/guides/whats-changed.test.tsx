import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WhatsChangedPage from "../../app/library/whats-changed/page";
import { claims } from "../../content/claims/register.json";
import { requireLibraryAccess } from "../../lib/guard";
import * as guides from "../../lib/guides";
import { shouldServe } from "../../lib/launch";
import { isFreeSitePath } from "../../lib/release";
import * as corrections from "../../lib/trust/corrections";
import { checkRenderedClaims } from "../../scripts/gate/rendered-claims.mjs";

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
      ...guide, slug: `guide-${i}`, title: `Guide ${i}`, updatedAt: `2025-02-${String(i + 1).padStart(2, "0")}`,
    }));
    catalogue.push({ ...guide, updatedAt: "2999-01-01" });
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
      ...guide, slug: `recent-${i}`, title: `Recent ${i}`, kind: "Setup guide", updatedAt: "2027-01-01",
    }));
    vi.spyOn(guides, "getGuides").mockReturnValue([
      ...recent,
      { ...guide, slug: "overdue", title: "Already overdue", kind: "AI guide", updatedAt: "2026-12-10" },
      { ...guide, slug: "homework", title: "AI and homework", kind: "AI guide", updatedAt: "2026-12-12" },
    ]);
    entries.push({ ...householdCorrection, fixedOn: "2027-02-11" });
    const html = await renderChanges();
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain('Our next guide check is due on <time dateTime="2027-02-10">10 February 2027</time> for <strong>AI and homework</strong>');
    expect(html).not.toContain(householdCorrection.what);
    expect(html).not.toContain("Already overdue");
  });

  it("does not invent a date when there are no recorded checks", async () => {
    const guide = guides.getGuides()[0];
    vi.spyOn(guides, "getGuides").mockReturnValue([
      { ...guide, updatedAt: "" }, { ...guide, updatedAt: "2999-01-01" },
    ]);
    const html = await renderChanges();
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain("No guide checks are recorded");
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
    expect(html).toContain("No guide checks are recorded");
    expect(html).toContain('href="/guides/first-iphone">First iPhone</a>');
    expect(html).toMatch(/Withdrawn.*4 January 2025.*Corrected.*3 January 2025/);
    for (const entry of entries.slice(0, 2)) {
      expect(html).toContain(entry.what);
      expect(html).toContain(entry.why);
    }
    expect(html).not.toContain("Future change");
  });
});
