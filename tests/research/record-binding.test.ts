import { describe, expect, it } from "vitest";
import { approvedLinesFrom, displayLines, figureCaption, isApprovedFor, recordRoutes, recordVersion, type Source } from "../../lib/research/library";
import { claims } from "../../content/claims/register.json";
import { sources as studies } from "../../content/research/library/answer-bank-studies.json";
import { sources as official } from "../../content/research/library/official-help.json";

const record = (id: string, caveat: string): Source => ({
  id, title: "T", publisher: "P", published: "undated", url: "https://example.org", kind: "official-advice", where: "UK", method: "m",
  topics: ["ai-chatbots"] as Source["topics"], headline: `Headline for ${id}.`, caveats: [caveat],
  claims: [{ id: `${id}-1`, statement: `Statement for ${id}.` }] as Source["claims"],
});
const ROUTES = ["/research", "/research/topics/ai-chatbots"];
const BEN = { approvedBy: "Ben", approvedOn: "2026-12-01" };
const approve = (wording: string, records?: string[], surfaces = ROUTES) => ({ wording, status: "approved", surfaces, ...BEN, ...(records ? { records } : {}) });
// The check line every card prints (Astra round 6, B5): approved like any other line.
const CHECKED = "No successful source check is recorded. No human source check is recorded.";
const SHARED = "Help pages change when the app updates.";
// Ben approves a version of the whole record: the entry for its headline carries the record's fingerprint.
const version = (s: Source, surfaces = ROUTES) => ({ wording: s.headline!, status: "approved", surfaces, ...BEN, records: [s.id], version: recordVersion(s) });

const lf = (entries: ReturnType<typeof approve>[]) => approvedLinesFrom([...entries, approve(CHECKED, ["rec-a", "rec-b"])]);

describe("research lines are approved record by record", () => {
  const a = record("rec-a", SHARED);
  const b = record("rec-b", SHARED);
  const own = (s: Source) => [approve(s.headline!), approve(s.claims[0].statement)];

  it("approving a shared caveat for one record doesn't approve it for another, in either direction", () => {
    const forA = lf([...own(a), ...own(b), approve(SHARED, ["rec-a"])]);
    expect(isApprovedFor(a, forA)).toBe(true);
    expect(isApprovedFor(b, forA)).toBe(false);
    const forB = lf([...own(a), ...own(b), approve(SHARED, ["rec-b"])]);
    expect(isApprovedFor(a, forB)).toBe(false);
    expect(isApprovedFor(b, forB)).toBe(true);
  });

  it("still lets an unbound entry approve its wording wherever it appears", () => {
    const any = lf([...own(a), ...own(b), approve(SHARED)]);
    expect(isApprovedFor(a, any, false) && isApprovedFor(b, any, false)).toBe(true);
  });

  it("never lets an unbound entry approve a line on a record-bound record, even when the wording matches", () => {
    const any = lf([approve(a.headline!, ["rec-a"]), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED)]);
    expect(isApprovedFor(a, any, true)).toBe(false);
    const bound = lf([version(a), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED, ["rec-a"])]);
    expect(isApprovedFor(a, bound, true)).toBe(true);
  });

  it("treats a new line with no register entry as unapproved", () => {
    const bound = lf([approve(a.headline!, ["rec-a"]), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED, ["rec-a"])]);
    const changed = { ...a, caveats: [SHARED, "A new caveat nobody registered."] };
    expect(isApprovedFor(changed, bound, true)).toBe(false);
  });

  it("needs the topic route as well as the hub: /research alone does not approve a topic page", () => {
    const hubOnly = lf([a.headline!, a.claims[0].statement, SHARED].map((w) => approve(w, ["rec-a"], ["/research"])));
    expect(isApprovedFor(a, hubOnly, true)).toBe(false);
    const split = lf([version(a), ...[a.claims[0].statement, SHARED].flatMap((w) => [approve(w, ["rec-a"], ["/research"]), approve(w, ["rec-a"], ["/research/topics/ai-chatbots"])])]);
    expect(isApprovedFor(a, split, true)).toBe(true);
  });

  it("approves a version of the record: changing any shown field, link or check needs a new approval (Astra round 5, R1)", () => {
    const withFigure: Source = { ...a, claims: [{ ...a.claims[0], statement: "In the survey, 83% owned a phone.", figure: { value: 83, unit: "%", caption: "Parents reported that 83% owned a phone." } }] } as Source;
    const lines = (s: Source) => [approve(s.claims[0].statement, [s.id]), approve(SHARED, [s.id]), approve(figureCaption(s.claims[0])!, [s.id])];
    const ok = lf([version(withFigure), ...lines(withFigure)]);
    expect(isApprovedFor(withFigure, ok, true)).toBe(true);
    const changes: Source[] = [
      { ...withFigure, url: "https://example.org/other" },
      { ...withFigure, claims: [{ ...withFigure.claims[0], figure: { ...withFigure.claims[0].figure!, of: "of children avoided harm" } }] } as Source,
      { ...withFigure, claims: [{ ...withFigure.claims[0], certainty: "mixed", certaintyWhy: "A second reason." }] } as Source,
      { ...withFigure, claims: [{ ...withFigure.claims[0], checks: [{ by: "astra", on: "2026-12-20", result: "matches" }] }] } as Source,
      { ...withFigure, links: [{ label: "Form", url: "https://example.org/form" }] },
    ];
    for (const changed of changes) expect(isApprovedFor(changed, ok, true), JSON.stringify(changed).slice(0, 80)).toBe(false);
  });

  it("never shows a caption that doesn't contain its own number", () => {
    const c = { ...a.claims[0], figure: { value: 20, unit: "%", caption: "Most children reported a harmful interaction." } } as Source["claims"][0];
    expect(figureCaption(c)).toBeNull();
    expect(figureCaption({ ...c, figure: { value: 20, unit: "%", caption: "20% reported one." } } as Source["claims"][0])).toBe("20% reported one.");
  });

  it("lists the hub and every topic page among the surfaces of each bound register line", () => {
    const records = [...official, ...studies] as unknown as Source[];
    for (const c of claims as { id: string; status: string; surfaces: string[]; records?: string[] }[]) {
      if (c.status === "withdrawn" || !c.records) continue;
      for (const rid of c.records) {
        const s = records.find((r) => r.id === rid);
        expect(s, `${c.id} names ${rid}`).toBeDefined();
        for (const route of recordRoutes(s!)) expect(c.surfaces, `${c.id} for ${rid}`).toContain(route);
      }
    }
  });

  it("binds every live register line for the answer-bank records to the exact records that use it", () => {
    const records = [...official, ...studies] as unknown as Source[];
    const files = ["content/research/library/official-help.json", "content/research/library/answer-bank-studies.json"];
    const lines = (s: Source) => [...displayLines(s), ...s.claims.map((c) => c.certaintyWhy)].filter(Boolean);
    for (const c of claims as { id: string; wording: string; status: string; sources: string[]; records?: string[] }[]) {
      if (c.status === "withdrawn" || !c.sources.some((f) => files.includes(f))) continue;
      const users = records.filter((s) => lines(s).includes(c.wording)).map((s) => s.id);
      expect(c.records, c.id).toEqual(users);
    }
  });
});
