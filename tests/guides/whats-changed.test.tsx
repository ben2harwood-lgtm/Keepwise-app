import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import WhatsChangedPage from "../../app/library/whats-changed/page";
import { requireLibraryAccess } from "../../lib/guard";
import * as guides from "../../lib/guides";
import { shouldServe } from "../../lib/launch";
import { isFreeSitePath } from "../../lib/release";
import * as corrections from "../../lib/trust/corrections";

vi.mock("../../lib/guard", () => ({ requireLibraryAccess: vi.fn() }));
const entries = vi.hoisted(() => [] as corrections.Correction[]);
vi.mock("../../content/corrections/log.json", () => ({ default: { entries } }));

afterEach(() => {
  entries.length = 0;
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
    const guide = guides.getGuides()[0];
    const catalogue = Array.from({ length: 11 }, (_, i) => ({
      ...guide, slug: `guide-${i}`, title: `Guide ${i}`, updatedAt: `2025-02-${String(i + 1).padStart(2, "0")}`,
    }));
    catalogue.push({ ...guide, updatedAt: "2999-01-01" });
    vi.spyOn(guides, "getGuides").mockReturnValue(catalogue);
    const html = renderToStaticMarkup(await WhatsChangedPage());
    expect(html).toContain("haven’t corrected or withdrawn");
    expect(html).toContain('href="/trust/corrections"');
    expect(html).toContain('href="/trust/freshness"');
    expect(html).toContain('<time dateTime="2025-02-11">11 February 2025</time>');
    expect(html.match(/href="\/guides\/[^"]+"/g)).toEqual(
      catalogue.slice(1, 11).reverse().map((g) => `href="/guides/${g.slug}"`),
    );
    expect(catalogue[0].slug).toBe("guide-0");
    expect(html).not.toContain(guide.body);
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
    const html = renderToStaticMarkup(await WhatsChangedPage());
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
