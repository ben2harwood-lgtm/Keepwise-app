import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getGuides } from "../../lib/guides";
import { REVIEWS_DIR, confirmedCheck, guideFingerprint, parseReview } from "../../lib/trust/source-review";

/** A guide's check date needs a matching review of this exact version (Astra B61, J01-2). */

const raw = `---\ntitle: "Example"\nupdatedAt: "2026-12-20"\nsourcesCheckedOn: "2026-12-21"\n---\n\n1. Open Settings.\n`;
const review = (changes: Record<string, string | null> = {}, rows = "| 1 | Open Settings | Help 1 | Match. |") => {
  const fields = { Date: "21 December 2026", Reviewer: "AI model (Claude Opus 5.5), reading official pages through a web reader", Result: "PASS after corrections", "Guide text": `sha256 ${guideFingerprint(raw)}`, ...changes };
  const head = Object.entries(fields).filter(([, v]) => v !== null).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  return `# Source review: example\n\n${head}\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n${rows}\n`;
};
const links = [{ consultedOn: "2026-12-21" }, {}];
const check = (md: string | null, claimed: unknown = "2026-12-21", text = raw, l = links) => confirmedCheck("example", claimed, text, l, () => md);

describe("confirmed source checks", () => {
  it("accepts a passing review of this version, on the same day, with every dated source read that day", () => {
    expect(check(review())).toBe("2026-12-21");
    expect(check(review({}, "| 1 | Open Settings | Help 1 | Match. |\n2 | Tap Family | Help 2 | **Corrected**\n| 3 | Talk first | — | Advice |"))).toBe("2026-12-21");
    // Notes sit in their own column.
    const notes = review().replace("| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | Help 1 | Match. |",
      "| Step | Says | Source | Result | Notes |\n| :-: | --- | --- | --- | --- |\n| 1 | Open Settings | Help 1 | Corrected | The menu moved. |");
    expect(notes).toContain("The menu moved.");
    expect(check(notes)).toBe("2026-12-21");
  });

  it("ignores edits to the date lines only", () => {
    expect(check(review(), "2026-12-21", raw.replace('updatedAt: "2026-12-20"', 'updatedAt: "2026-12-26"'))).toBe("2026-12-21");
  });

  it.each([
    ["no review file", null, undefined],
    ["a different day", review({ Date: "20 December 2026" }), undefined],
    ["an impossible frontmatter date", review(), "2026-02-30"],
    ["a failed review", review({ Result: "FAIL" }), undefined],
    ["no reviewer", review({ Reviewer: null }), undefined],
    ["no version recorded", review({ "Guide text": null }), undefined],
    ["an open step", review({}, "| 1 | Open Settings | Help 1 | Open: page didn't load. |"), undefined],
    ["an unverified step", review({}, "| 1 | Open Settings | Help 1 | Unverified, kept. |"), undefined],
    // Astra R21, J01-2 and J01-3.
    ["a bold open step", review({}, "| 1 | Open Settings | Help 1 | **Open** |"), undefined],
    ["an open step after other words", review({}, "| 1 | Open Settings | Help 1 | Unreadable. OPEN. |"), undefined],
    ["an unverified row without outer pipes", review({}, "| 1 | Open Settings | Help 1 | Match. |\n2 | Tap Family | Help 2 | Unverified"), undefined],
    ["an unrecognised result", review({}, "| 1 | Open Settings | Help 1 | See that review. |"), undefined],
    ["a review with no step rows", review({}, "").replace(/\| Step[^]*$/, ""), undefined],
    ["a blank reviewer", review({ Reviewer: "" }), undefined],
    ["a human reviewer", review({ Reviewer: "Human editor only" }), undefined],
    ["an AI model and a person", review({ Reviewer: "AI model, then checked by an editor" }), undefined],
    // Astra Q08: qualified results, other delimiters, other reviewer wording and tables of another kind.
    ["a dash with a note", review({}, "| 1 | Open Settings | Help 1 | — Not checked |"), undefined],
    ["a resolved word with a qualification", review({}, "| 1 | Open Settings | Help 1 | Corrected, but not verified. |"), undefined],
    ["a qualified overall result", review({ Result: "PASS pending verification" }), undefined],
    ["an empty result", review({}, "| 1 | Open Settings | Help 1 |  |"), undefined],
    ["only advice", review({}, "| 1 | Talk first | — | Advice |"), undefined],
    ["the AI model and Ben", review({ Reviewer: "AI model and Ben" }), undefined],
    ["a manual check", review({ Reviewer: "AI model not used. Ben checked manually." }), undefined],
  ])("refuses %s", (_, md, claimed) => {
    expect(check(md, claimed ?? "2026-12-21")).toBeUndefined();
  });

  it("refuses an open step in a second table with a :-: delimiter, and a table that isn't a step table", () => {
    const second = "\n\n| Step | Says | Source | Result |\n| :-: | --- | --- | --- |\n| 2 | Tap Family | Help 2 | Open |\n";
    expect(check(review() + second)).toBeUndefined();
    const unrelated = `- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n| Source | Notes |\n|---|---|\n| Help 1 | — |\n`;
    expect(check(unrelated)).toBeUndefined();
    expect(check(review() + "\n\n| Source | Notes |\n|---|---|\n| Help 1 | — |\n")).toBeUndefined();
  });

  it("refuses a header field that runs on, or is given twice (review of 5f9e0a5f)", () => {
    expect(check(review().replace("- Result: PASS after corrections\n", "- Result: PASS\npending verification\n"))).toBeUndefined();
    expect(check(review().replace("through a web reader\n", "through a web reader\n  and Ben checked manually.\n"))).toBeUndefined();
    expect(check(review() + "\n- Result: FAIL\n")).toBeUndefined();
    expect(check(review() + "\nReviewer: Ben\n")).toBeUndefined();
  });

  it("refuses a step table hidden in a code block or a comment", () => {
    const table = "| Step | Says | Source | Result |\n|---|---|---|---|\n| 2 | Tap Family | Help 2 | Match. |";
    const noSteps = review().replace(/\| Step[^]*$/, "");
    for (const wrap of [`\`\`\`\n${table}\n\`\`\``, `~~~\n${table}\n~~~`, `<!--\n${table}\n-->`, table.split("\n").map((l) => `    ${l}`).join("\n")]) {
      expect(check(`${noSteps}\n${wrap}\n`), wrap).toBeUndefined();
      expect(check(`${review()}\n${wrap}\n`), wrap).toBeUndefined();
    }
  });

  it("refuses an older version of the guide and a source read on another day", () => {
    expect(check(review(), "2026-12-21", raw.replace("Open Settings", "Open Settings, then Family"))).toBeUndefined();
    expect(check(review(), "2026-12-21", raw, [{ consultedOn: "2026-12-21" }, { consultedOn: "2026-12-12" }])).toBeUndefined();
    expect(check(review(), "2026-12-21", raw, [{}])).toBeUndefined();
  });

  it("reads the real records and confirms no guide yet, because none records the version it covers", () => {
    const files = fs.readdirSync(REVIEWS_DIR).filter((f) => f.endsWith(".md") && f !== "README.md");
    expect(files.length).toBeGreaterThan(30);
    for (const f of files) {
      const parsed = parseReview(fs.readFileSync(path.join(REVIEWS_DIR, f), "utf8"));
      expect(parsed.date, f).toMatch(/^2026-12-\d{2}$/);
      expect(parsed.reviewer, f).toMatch(/AI model/);
      expect(parsed.aiOnly, f).toBe(true);
    }
    expect(getGuides().filter((g) => g.sourcesCheckedOn)).toEqual([]);
  });
});
