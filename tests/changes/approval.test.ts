import { beforeEach, expect, it, vi } from "vitest";
import { changeLines } from "../../lib/changes/copy";
import { publishedChanges } from "../../lib/changes/published";
import type { ChangeEntry } from "../../lib/changes/types";

const claims = vi.hoisted(() => [] as Record<string, unknown>[]);
vi.mock("../../lib/trust/claims-slim.generated.json", () => ({ claims, default: { claims } }));

const day = "2026-12-22";
const entry: ChangeEntry = {
  id: "CHG-900", kind: "app", state: "changed", date: "2026-12-01", title: "Test change", changed: "Something changed.",
  means: "It matters a little.", todo: "Look at it together.", affects: { who: "children", uses: ["app:roblox"] },
  sources: [{ title: "Official page", url: "https://example.org/a", checkedOn: day }],
  publishedOn: day, reviewBy: "2027-02-01", checkedBy: "Writer", reviewedBy: "Reviewer",
};
const claim = { id: "CLM-1", owner: "KW-CHANGES/CHG-900", status: "approved", approvedBy: "Ben", approvedOn: day, complete: true, wording: entry.title, lines: changeLines(entry), sources: [], surfaces: [] };
const shown = (change: Partial<ChangeEntry> = {}) => publishedChanges(day, { entries: [{ ...entry, ...change }], rechecks: [] }).length === 1;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(`${day}T12:00:00Z`) });
  claims.splice(0, claims.length, claim);
  return () => vi.useRealTimers();
});

it("stays open for the exact words Ben approved, and when only the check dates move", () => {
  expect(shown()).toBe(true);
  expect(shown({ reviewBy: "2027-01-15", sources: [{ ...entry.sources[0], checkedOn: "2026-12-21" }] })).toBe(true);
});

it.each<[string, Partial<ChangeEntry>]>([
  ["the title", { title: "Test change, reworded" }], ["the advice", { todo: "Do something else." }], ["the date", { date: "2026-12-02" }],
  ["the kind", { kind: "device" }], ["who sees it", { affects: { who: "anyone", uses: ["app:roblox"] } }],
  ["a source's title", { sources: [{ ...entry.sources[0], title: "Another page" }] }],
  ["a source's address", { sources: [{ ...entry.sources[0], url: "https://example.org/b" }] }],
  ["an added link", { link: { href: "/guides/first-iphone", label: "Open it" } }],
])("closes when %s changes", (_, change) => expect(shown(change)).toBe(false));

it.each<[string, Record<string, unknown>[]]>([
  ["nobody has approved it", []], ["someone other than Ben has", [{ ...claim, approvedBy: "Claude" }]],
  ["only the outside check has passed it", [{ ...claim, approvedBy: "Astra" }]], ["the approval has run out", [{ ...claim, endsOn: "2026-12-21" }]],
  ["the approval is dated later", [{ ...claim, approvedOn: "2026-12-23" }]], ["two claims compete", [claim, { ...claim, id: "CLM-2" }]],
])("stays closed when %s", (_, rows) => { claims.splice(0, claims.length, ...rows); expect(shown()).toBe(false); });
