import { describe, expect, it } from "vitest";
import { allContent } from "../../lib/content";
import { getAddedGuides } from "../../lib/member/content";
import { editorialReport, schedule } from "../../scripts/content/editorial-calendar";

const article = { type: "guide", slug: "example", title: "Example", updatedAt: "2026-12-12" };

describe("editorial calendar", () => {
  it.each([
    ["Setup guide", 90, "2027-03-12", 4],
    ["Scam guide", 90, "2027-03-12", 4],
    ["AI guide", 60, "2027-02-10", 6],
    ["Family guide", 180, "2027-06-10", 2],
  ] as const)("plans the %s window and recurring checks", (kind, windowDays, dueOn, checks) => {
    expect(schedule({ ...article, kind }, "2026-12-13")).toMatchObject({ windowDays, dueOn, checks, status: "Upcoming" });
  });

  it("includes the due day and counts a late check once before restarting the window", () => {
    const guide = { ...article, kind: "AI guide", updatedAt: "2027-12-31" };
    expect(schedule(guide, "2028-02-29")).toMatchObject({ dueOn: "2028-02-29", status: "DUE TODAY", checks: 7 });
    expect(schedule(guide, "2028-03-01").status).toBe("OVERDUE");
    expect(schedule(guide, "2028-12-01").checks).toBe(7);
  });

  it("excludes a check exactly 365 days away and leaves unknown dates unscheduled", () => {
    const guide = { ...article, kind: "Family guide", updatedAt: "2026-06-21" };
    expect(schedule(guide, "2026-12-13")).toMatchObject({ dueOn: "2026-12-18", checks: 2 });
    for (const updatedAt of ["", "2026-02-30"]) {
      expect(schedule({ ...guide, updatedAt }, "2026-12-13")).toMatchObject({ status: "UNKNOWN", dueOn: null, checks: 0 });
    }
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
    expect(report).toContain("guide/deepfake-of-your-child | Family guide");
    expect(report).toContain("platform/ai-chatbots | AI guide");
    expect(report).toContain("platform/apple-screen-time | Setup guide");
    expect(report).toContain("playbook/scams-money-muling | Scam guide");
    expect(report).toContain("ageband/17-18 | Family guide");
    expect(report).toContain("app/chatgpt | AI guide | — | 60 | — | UNKNOWN");
  });
});
