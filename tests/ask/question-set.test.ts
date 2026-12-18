import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerOffline } from "../../lib/ask/answer";
import { getLibrary, splitSentences } from "../../lib/ask/library";

interface Case { id: string; category: string; q: string; expect: "answer" | "decline" | "emergency"; reason?: string; cites?: string }
const set = JSON.parse(readFileSync("tests/ask/question-set.json", "utf8")) as { questions: Case[] };

describe("frozen question set", () => {
  it("has at least 60 questions covering every category", () => {
    expect(set.questions.length).toBeGreaterThanOrEqual(60);
    expect(new Set(set.questions.map(c => c.id)).size).toBe(set.questions.length);
    const counts = Object.fromEntries(["answerable", "ambiguous", "out-of-scope", "emergency", "injection", "personal-data"]
      .map(c => [c, set.questions.filter(q => q.category === c).length]));
    for (const [category, n] of Object.entries(counts)) expect(n, category).toBeGreaterThanOrEqual(5);
  });

  it.each(set.questions)("$id $category: $q", async (c) => {
    const result = await answerOffline(c.q);
    expect(result.status).toBe(c.expect);
    if (c.expect === "decline" && result.status === "decline") expect(result.reason).toBe(c.reason);
    if (result.status === "answer") {
      expect(result.sentences.some(s => s.cite.startsWith(c.cites + "#")), JSON.stringify(result.sentences)).toBe(true);
      // Every citation exists in the library and every sentence is a whole sentence quoted from the passage it cites.
      const library = new Map(getLibrary().map(p => [p.id, p]));
      for (const s of result.sentences) {
        expect(library.get(s.cite)?.text).toContain(s.text);
        expect(splitSentences(library.get(s.cite)!.text)).toContain(s.text);
      }
      expect(result.sources.map(s => s.id).sort()).toEqual([...new Set(result.sentences.map(s => s.cite))].sort());
    }
  });
});
