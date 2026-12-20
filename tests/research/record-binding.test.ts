import { describe, expect, it } from "vitest";
import { approvedLinesFrom, isApprovedFor, recordRoutes, type Source } from "../../lib/research/library";
import { claims } from "../../content/claims/register.json";
import { sources as studies } from "../../content/research/library/answer-bank-studies.json";
import { sources as official } from "../../content/research/library/official-help.json";

const record = (id: string, caveat: string): Source => ({
  id, title: "T", publisher: "P", published: "undated", url: "https://example.org", kind: "official-advice", where: "UK", method: "m",
  topics: ["ai-chatbots"] as Source["topics"], headline: `Headline for ${id}.`, caveats: [caveat],
  claims: [{ id: `${id}-1`, statement: `Statement for ${id}.` }] as Source["claims"],
});
const ROUTES = ["/research", "/research/topics/ai-chatbots"];
const approve = (wording: string, records?: string[], surfaces = ROUTES) => ({ wording, status: "approved", surfaces, ...(records ? { records } : {}) });
const SHARED = "Help pages change when the app updates.";

describe("research lines are approved record by record", () => {
  const a = record("rec-a", SHARED);
  const b = record("rec-b", SHARED);
  const own = (s: Source) => [approve(s.headline!), approve(s.claims[0].statement)];

  it("approving a shared caveat for one record doesn't approve it for another, in either direction", () => {
    const forA = approvedLinesFrom([...own(a), ...own(b), approve(SHARED, ["rec-a"])]);
    expect(isApprovedFor(a, forA)).toBe(true);
    expect(isApprovedFor(b, forA)).toBe(false);
    const forB = approvedLinesFrom([...own(a), ...own(b), approve(SHARED, ["rec-b"])]);
    expect(isApprovedFor(a, forB)).toBe(false);
    expect(isApprovedFor(b, forB)).toBe(true);
  });

  it("still lets an unbound entry approve its wording wherever it appears", () => {
    const any = approvedLinesFrom([...own(a), ...own(b), approve(SHARED)]);
    expect(isApprovedFor(a, any, false) && isApprovedFor(b, any, false)).toBe(true);
  });

  it("never lets an unbound entry approve a line on a record-bound record, even when the wording matches", () => {
    const any = approvedLinesFrom([approve(a.headline!, ["rec-a"]), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED)]);
    expect(isApprovedFor(a, any, true)).toBe(false);
    const bound = approvedLinesFrom([approve(a.headline!, ["rec-a"]), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED, ["rec-a"])]);
    expect(isApprovedFor(a, bound, true)).toBe(true);
  });

  it("treats a new line with no register entry as unapproved", () => {
    const bound = approvedLinesFrom([approve(a.headline!, ["rec-a"]), approve(a.claims[0].statement, ["rec-a"]), approve(SHARED, ["rec-a"])]);
    const changed = { ...a, caveats: [SHARED, "A new caveat nobody registered."] };
    expect(isApprovedFor(changed, bound, true)).toBe(false);
  });

  it("needs the topic route as well as the hub: /research alone does not approve a topic page", () => {
    const hubOnly = approvedLinesFrom([a.headline!, a.claims[0].statement, SHARED].map((w) => approve(w, ["rec-a"], ["/research"])));
    expect(isApprovedFor(a, hubOnly, true)).toBe(false);
    const split = approvedLinesFrom([a.headline!, a.claims[0].statement, SHARED].flatMap((w) => [approve(w, ["rec-a"], ["/research"]), approve(w, ["rec-a"], ["/research/topics/ai-chatbots"])]));
    expect(isApprovedFor(a, split, true)).toBe(true);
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
    const lines = (s: Source) => [s.headline, ...s.claims.map((c) => c.statement), ...(s.caveats ?? []), ...s.claims.map((c) => c.certaintyWhy)].filter(Boolean);
    for (const c of claims as { id: string; wording: string; status: string; sources: string[]; records?: string[] }[]) {
      if (c.status === "withdrawn" || !c.sources.some((f) => files.includes(f))) continue;
      const users = records.filter((s) => lines(s).includes(c.wording)).map((s) => s.id);
      expect(c.records, c.id).toEqual(users);
    }
  });
});
