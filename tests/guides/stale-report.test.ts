import { afterEach, describe, expect, it, vi } from "vitest";
import { allContent } from "../../lib/content";
import * as guides from "../../lib/guides";
import { getAddedGuides } from "../../lib/member/content";
import { getPlatformEntries } from "../../lib/topics/platforms";
import * as watch from "../../lib/trust/rechecks";
import { editorialReport, schedule } from "../../scripts/content/editorial-calendar";

// The window runs from a confirmed full source check, never from the edit date (Astra B61, J01-8).
const article = { type: "guide", slug: "example", title: "Example", updatedAt: "2026-12-12", sourcesCheckedOn: "2026-12-12" };

describe("editorial calendar", () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([
    ["Setup guide", 90, "2027-03-12", 4],
    ["Scam guide", 90, "2027-03-12", 4],
    ["AI guide", 60, "2027-02-10", 6],
    ["Family guide", 90, "2027-03-12", 4],
  ] as const)("plans the %s window and recurring checks", (kind, windowDays, dueOn, checks) => {
    expect(schedule({ ...article, kind }, "2026-12-13")).toMatchObject({ windowDays, dueOn, checks, status: "Upcoming" });
  });

  it("includes the due day and counts a late check once before restarting the window", () => {
    const guide = { ...article, kind: "AI guide", sourcesCheckedOn: "2027-12-31" };
    expect(schedule(guide, "2028-02-29")).toMatchObject({ dueOn: "2028-02-29", status: "DUE TODAY", checks: 7 });
    expect(schedule(guide, "2028-03-01").status).toBe("OVERDUE");
    expect(schedule(guide, "2028-12-01").checks).toBe(7);
  });

  it("excludes a check exactly 365 days away and lists guides with no confirmed check as first checks", () => {
    const guide = { ...article, kind: "Family guide", sourcesCheckedOn: "2026-09-19" };
    expect(schedule(guide, "2026-12-13")).toMatchObject({ dueOn: "2026-12-18", checks: 4 });
    for (const sourcesCheckedOn of [undefined, "", "2026-02-30", "2026-12-14"]) {
      expect(schedule({ ...guide, sourcesCheckedOn }, "2026-12-13")).toMatchObject({ status: "FIRST CHECK NEEDED", dueOn: null, checks: 0 });
    }
    // A recent edit never starts a window.
    expect(schedule({ ...guide, sourcesCheckedOn: undefined, updatedAt: "2026-12-12" }, "2026-12-13").dueOn).toBeNull();
    expect(() => editorialReport("2026-02-30")).toThrow("YYYY-MM-DD");
  });

  it("lists each source once, keeps public kinds and assigns windows to member articles", () => {
    const report = editorialReport("2026-12-13");
    const rows = report.split("\n").filter(line => /^\| \w+\//.test(line));
    const ids = rows.map(line => line.split(" | ")[0].slice(2));
    const total = rows.reduce((sum, line) => sum + (Number(line.split("|")[7]) || 0), 0);
    expect(report).toContain(`Annual checks for dated items (next 365 days, including today): ${total}`);
    expect(ids.sort()).toEqual([
      ...allContent().map(d => `${d.type}/${d.slug}`),
      ...getAddedGuides().map(g => `app/${g.id}`),
    ].sort());
    expect(report).toContain("guide/picture-help | Family guide");
    expect(report).toContain("platform/ai-chatbots | AI guide");
    expect(report).toContain("platform/apple-screen-time | Setup guide");
    expect(report).toContain("playbook/scams-money-muling | Scam guide");
    expect(report).toContain("ageband/17-18 | Family guide");
    expect(report).toContain("app/chatgpt | AI guide | — | 60 | — | FIRST CHECK NEEDED");
  });

  it("accounts for every exposed article once, including public summaries of member guides", () => {
    const report = editorialReport("2026-12-15");
    const rows = report.split("\n").filter(line => /^\| \w+\//.test(line)).map(line => line.split(" | "));
    const exposed = rows.filter(row => row[7] !== "Off list");
    const expected = [
      ...guides.getGuides().map(g => `Public /guides/${g.slug}`),
      ...getPlatformEntries().map(p => `Public summary /apps/${p.slug} · Member /library/platforms/${p.slug}`),
      ...getAddedGuides().map(g => `Member /library/platforms/${g.id}`),
    ];
    expect(exposed.map(row => row[7]).sort()).toEqual(expected.sort());
    for (const row of exposed) {
      expect(row[8]).toMatch(/dated sources|attributions only|no source/i);
      expect(row[9]).toBe("Team 8 Content");
      expect(row[10]).toMatch(/unsupported .+ without a sourced fix/i);
    }
    // Reconcile the totals without pinning the backlog when an editor updates an article.
    const checks = exposed.reduce((sum, row) => sum + (Number(row[6]) || 0), 0);
    const overdue = exposed.filter(row => row[4] !== "—" && row[4] < "2026-12-15").length;
    const first = exposed.filter(row => row[5] === "FIRST CHECK NEEDED").length;
    expect(first).toBe(exposed.filter(row => row[4] === "—").length);
    expect(report).toContain(`Exposed articles ${expected.length} · Overdue ${overdue} · First checks needed ${first} · Annual checks ${checks}`);
    expect(rows.find(row => row[0] === "| playbook/scams-money-muling")?.[7]).toBe("Off list");
  });

  it("keeps dated consultations separate from article dates and rejects future evidence", () => {
    const guide = guides.getGuides()[0];
    const link = { title: "Source", url: "https://example.org/source" };
    vi.spyOn(guides, "getGuides").mockReturnValue([{
      ...guide, slug: "ai-chatbots", updatedAt: "2026-12-12", sourcesCheckedOn: "2026-12-12",
      sourceLinks: [
        { ...link, consultedOn: "2026-12-12" },
        { ...link, url: link.url + "2", consultedOn: "2026-02-30" },
        { ...link, url: link.url + "3" },
      ],
    }]);
    const row = (id: string, day: string) => editorialReport(day).split("\n").find(line => line.startsWith(`| ${id} |`));
    expect(row("guide/ai-chatbots", "2026-12-15")).toContain("1/3 dated sources");
    expect(row("guide/ai-chatbots", "2026-12-15")).toContain("oldest consultation 2026-12-12");
    expect(row("platform/ai-chatbots", "2026-12-15")).toContain("Attributions only");
    expect(row("app/chatgpt", "2026-12-15")).toMatch(/FIRST CHECK NEEDED .*1\/1 dated sources/);
    expect(row("guide/ai-chatbots", "2026-12-11")).toMatch(/FIRST CHECK NEEDED .*0\/3 dated sources/);
  });

  it("flags an open change and a failed fetch even before the next deadline", () => {
    const pages = ["/guides/ai-chatbots"];
    const url = "https://example.org/source";
    const on = "2026-12-21"; // After the guide's 20 Dec update, so the check is in its window.
    vi.spyOn(watch, "getRechecks").mockReturnValue([{ pages, url, raisedOn: on, bits: 10, reason: "changed" }]);
    vi.spyOn(watch, "getLastWatchRun").mockReturnValue({
      on, total: 2, firstRecorded: 0, compared: 1, failures: [{ pages, url: url + "2", status: 404 }], lastSuccessOn: null,
    });
    const report = editorialReport(on);
    const row = report.split("\n").find(line => line.startsWith("| guide/ai-chatbots |"));
    expect(row).toMatch(/FIRST CHECK NEEDED .*recheck open.*fetch failed/);
    expect(report.split("\n").filter(line => line.includes("recheck open"))).toEqual([row]);
  });
});
