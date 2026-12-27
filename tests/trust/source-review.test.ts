import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getGuides } from "../../lib/guides";
import { REVIEWS_DIR, confirmedCheck, guideFingerprint, parseReview } from "../../lib/trust/source-review";

/** A guide's check date needs a matching review of this exact version (Astra B61, J01-2). */

const raw = `---\ntitle: "Example"\nupdatedAt: "2026-12-20"\nsourcesCheckedOn: "2026-12-21"\n---\n\n1. Open Settings.\n2. Tap Family.\n3. Talk first.\n`;
const review = (changes: Record<string, string | null> = {}, rows = "| 1 | Open Settings | https://support.example.org/help-1 | Match. |") => {
  const fields = { Date: "21 December 2026", Reviewer: "AI model (Claude Opus 5.5), reading official pages through a web reader", Result: "PASS after corrections", "Guide text": `sha256 ${guideFingerprint(raw)}`, ...changes };
  const head = Object.entries(fields).filter(([, v]) => v !== null).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  return `# Source review: example\n\n${head}\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n${rows}\n`;
};
const links = [{ url: "https://support.example.org/help-1", consultedOn: "2026-12-21" }, { url: "https://support.example.org/help-2" }];
const check = (md: string | null, claimed: unknown = "2026-12-21", text = raw, l = links) => confirmedCheck("example", claimed, text, l, () => md);

describe("confirmed source checks", () => {
  it("accepts a passing review of this version, on the same day, with every dated source read that day", () => {
    expect(check(review())).toBe("2026-12-21");
    expect(check(review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n| 2 | Tap Family | https://support.example.org/help-2 | **Corrected** |\n| 3 | Talk first | — | Advice |"))).toBe("2026-12-21");
    // A Notes column may be there, but a record that confirms a date carries no notes text in it.
    const notes = (note: string) => review().replace("| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | https://support.example.org/help-1 | Match. |",
      `| Step | Says | Source | Result | Notes |\n| :-: | --- | --- | --- | --- |\n| 1 | Open Settings | https://support.example.org/help-1 | Corrected | ${note} |`);
    expect(check(notes("—"))).toBe("2026-12-21");
    expect(check(notes(""))).toBe("2026-12-21");
    expect(check(notes("The menu moved."))).toBeUndefined();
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
    ["an open step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Open: page didn't load. |"), undefined],
    ["an unverified step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Unverified, kept. |"), undefined],
    // Astra R21, J01-2 and J01-3.
    ["a bold open step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | **Open** |"), undefined],
    ["an open step after other words", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Unreadable. OPEN. |"), undefined],
    ["an unverified row without outer pipes", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n2 | Tap Family | https://support.example.org/help-2 | Unverified"), undefined],
    ["an unrecognised result", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | See that review. |"), undefined],
    ["a review with no step rows", review({}, "").replace(/\| Step[^]*$/, ""), undefined],
    ["a blank reviewer", review({ Reviewer: "" }), undefined],
    ["a human reviewer", review({ Reviewer: "Human editor only" }), undefined],
    ["an AI model and a person", review({ Reviewer: "AI model, then checked by an editor" }), undefined],
    // Astra Q08: qualified results, other delimiters, other reviewer wording and tables of another kind.
    ["a dash with a note", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | — Not checked |"), undefined],
    ["a resolved word with a qualification", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Corrected, but not verified. |"), undefined],
    ["a qualified overall result", review({ Result: "PASS pending verification" }), undefined],
    ["an empty result", review({}, "| 1 | Open Settings | https://support.example.org/help-1 |  |"), undefined],
    ["only advice", review({}, "| 1 | Talk first | — | Advice |"), undefined],
    ["the AI model and Ben", review({ Reviewer: "AI model and Ben" }), undefined],
    ["a manual check", review({ Reviewer: "AI model not used. Ben checked manually." }), undefined],
  ])("refuses %s", (_, md, claimed) => {
    expect(check(md, claimed ?? "2026-12-21")).toBeUndefined();
  });

  it("refuses an open step in a second table with a :-: delimiter, and a table that isn't a step table", () => {
    const second = "\n\n| Step | Says | Source | Result |\n| :-: | --- | --- | --- |\n| 2 | Tap Family | https://support.example.org/help-2 | Open |\n";
    expect(check(review() + second)).toBeUndefined();
    const unrelated = `- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n| Source | Notes |\n|---|---|\n| https://support.example.org/help-1 | — |\n`;
    expect(check(unrelated)).toBeUndefined();
    expect(check(review() + "\n\n| Source | Notes |\n|---|---|\n| https://support.example.org/help-1 | — |\n")).toBeUndefined();
  });

  it("refuses a header field that runs on, or is given twice (review of 5f9e0a5f)", () => {
    expect(check(review().replace("- Result: PASS after corrections\n", "- Result: PASS\npending verification\n"))).toBeUndefined();
    expect(check(review().replace("through a web reader\n", "through a web reader\n  and Ben checked manually.\n"))).toBeUndefined();
    expect(check(review() + "\n- Result: FAIL\n")).toBeUndefined();
    expect(check(review() + "\nReviewer: Ben\n")).toBeUndefined();
  });

  it("refuses a step table hidden in a code block or a comment", () => {
    const table = "| Step | Says | Source | Result |\n|---|---|---|---|\n| 2 | Tap Family | https://support.example.org/help-2 | Match. |";
    const noSteps = review().replace(/\| Step[^]*$/, "");
    for (const wrap of [`\`\`\`\n${table}\n\`\`\``, `~~~\n${table}\n~~~`, `<!--\n${table}\n-->`, table.split("\n").map((l) => `    ${l}`).join("\n")]) {
      expect(check(`${noSteps}\n${wrap}\n`), wrap).toBeUndefined();
      expect(check(`${review()}\n${wrap}\n`), wrap).toBeUndefined();
    }
  });

  // A second review of 651b75ea: any other form of a field, a table it can't read or a stray line gives no date.
  it("refuses every other form of a field, table or qualifier", () => {
    const fp = guideFingerprint(raw);
    const head = (extra = "") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS after corrections\n- Guide text: sha256 ${fp}\n${extra}\n| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n`;
    expect(check(head(), "2026-12-21", raw, links)).toBe("2026-12-21");
    const cases: [string, string][] = [
 ["numbered Result FAIL", head() + "\n1. Result: FAIL\n"],
 ["heading Result FAIL", head() + "\n## Result: FAIL\n"],
 ["heading Reviewer Ben", head() + "\n### Reviewer: Ben (human)\n"],
 ["lazy pipe continuation", head().replace("- Result: PASS after corrections\n","- Result: PASS after corrections\n| except step 4, not verified |\n")],
 ["next list item qualifier", head().replace("- Result: PASS after corrections\n","- Result: PASS after corrections\n- (still pending: step 4 unread)\n")],
 ["dup Result column", head().replace("| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | https://support.example.org/help-1 | Match. |","| Step | Result | Result |\n|---|---|---|\n| 1 | Match | Open |")],
 ["Status column open", head().replace("| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | https://support.example.org/help-1 | Match. |","| Step | Result | Status |\n|---|---|---|\n| 1 | Match | Unresolved, page didn't load |")],
 ["blockquote table open", head() + "\n> | Step | Result |\n> |---|---|\n> | 2 | Open |\n"],
 ["list-item table open", head() + "\n- Second pass:\n\n  | Step | Result |\n  |---|---|\n  | 2 | Open |\n"],
 ["list-item table direct", head() + "\n- | Step | Result |\n  |---|---|\n  | 2 | Open |\n"],
 ["html table open", head() + "\n<table><tr><th>Step</th><th>Result</th></tr><tr><td>2</td><td>Open</td></tr></table>\n"],
 ["free text FAIL", head() + "\nOverall result: FAIL. Step 3 unresolved.\n"],
 ["Result (final): FAIL", head() + "\n- Result (final): FAIL\n"],
 ["Date twice diff label", head() + "\n- Review date: 20 December 2026\n"],
 ["2-space indented table", head() + "\n  | Step | Result |\n  |---|---|\n  | 2 | Open |\n"],
 ["setext heading", head() + "\nResult: FAIL\n===\n"],
 ["html details", head() + "\n<details>\n\n| Step | Result |\n|---|---|\n| 2 | Match |\n\n</details>\n"],
 ["delimiter w/o header pipes", head() + "\nStep | Result\n--- | ---\n2 | Open\n"],
 ["row with extra cell FAIL", head().replace("| 1 | Open Settings | https://support.example.org/help-1 | Match. |","| 1 | Open Settings | https://support.example.org/help-1 | Match. | FAIL |")],
 ["Result: PASS + 2nd Result unicode", head() + "\n- Ｒesult: FAIL\n"],
 ["front matter style", head() + "\n---\nresult: FAIL\n---\n"],
 ["star bullet result fail", head() + "\n* Result: FAIL\n"],
 ["star bullet only", head().replace("- Result:","* Result:")],
 ["Reviewer cont on next as heading", head().replace("web reader\n","web reader\n# and Ben\n")],
 ["table heading row hidden by html comment inline", head().replace("| 1 | Open Settings | https://support.example.org/help-1 | Match. |","| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n| 2 | x | y | Match <span hidden>Open</span> |")],
 ["link ref def", head() + "\n[Result]: FAIL\n"],
 ["step table header separated by blank", head() + "\n| Step | Result |\n\n|---|---|\n| 2 | Open |\n"],
 ["trailing backslash", head().replace("| 1 | Open Settings | https://support.example.org/help-1 | Match. |","| 1 | Open Settings | https://support.example.org/help-1 | Match. \\|")],
];

    for (const [name, md] of cases) expect(check(md, "2026-12-21", raw, links), name).toBeUndefined();
  });

  // A third review: prose, headings, notes text and step qualifiers all confirm nothing.
  it("allows only the title, the header fields, step tables and blank lines", () => {
    const T = "| Step | Says | Source | Result | Notes |\n|---|---|---|---|---|\n";
    const head = (extra = "", row = "| 1 | Open Settings | https://support.example.org/help-1 | Match. | — |") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS after corrections\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n${T}${row}\n${extra}`;
    const c = (md: string) => check(md, "2026-12-21", raw, links);
    expect(c(head())).toBe("2026-12-21");
    const cases: [string, string][] = [
 ["prose human", head("\nBen also checked every step by hand.\n")],
 ["prose unfinished", head("\nStep 4 is still to do: the help page wouldn't load.\n")],
 ["prose not match", head("\nStep 2 did not match the help page.\n")],
 ["prose draft", head("\nDraft, incomplete. Not finished yet.\n")],
 ["heading unfinished", head("\n## Step 4 not done yet\n")],
 ["heading human", head("\n## Checked by an editor\n")],
 ["zwsp Result FAIL prose", head("\nRe\u200bsult: FAIL\n")],
 ["notes couldn't load", head("", "| 1 | Open Settings | https://support.example.org/help-1 | Match. | Page wouldn't load, kept from memory |")],
 ["notes human", head("", "| 1 | Open Settings | https://support.example.org/help-1 | Match. | Ben checked this by hand |")],
 ["step cell qualifier", head("", "| 1 (not done) | Open Settings | https://support.example.org/help-1 | Match. | — |")],
 ["fullwidth FAIL prose", head("\nＦＡＩＬ — step 3\n")],
 ["link prose", head("\n[See the earlier failed review](x)\n")],
];

    for (const [name, md] of cases) expect(c(md), name).toBeUndefined();
    expect(c(head().replace("# Source review: example\n\n", ""))).toBe("2026-12-21");
    expect(c(head().replace("# Source review: example\n\n", "# Source review: example\n# Source review: example\n\n"))).toBeUndefined();
    expect(c(head() + "\n# Source review: example\n")).toBeUndefined();
  });

  // A fourth review: free text in the Source or Says cells, fields after the table, odd whitespace.
  it("takes only a link as the source and only the guide's own words as what it says", () => {
    const md = (row: string, extra = "") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n${row}\n${extra}`;
    const c = (m: string) => check(m, "2026-12-21", raw, links);
    expect(c(md("| 1 | Open Settings | https://support.example.org/help-1 | Match |"))).toBe("2026-12-21");
    expect(c(md("| 1 | Open Settings | [Help](https://support.example.org/help-1) | Match |"))).toBeUndefined(); // Bare links only.
    const cases: [string, string][] = [
 ["source says unread", md("| 1 | Open Settings | Page wouldn't load; Ben checked by hand | Match |")],
 ["says qualifier", md("| 1 | Open Settings (NOT CHECKED, step 4 still to do) | Help 1 | Match |")],
 ["fields after table", `# Source review: example\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | a | b | Match |\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(raw)}\n`],
 ["nbsp line", md("| 1 | a | b | Match |", "\u00a0\n")],
 ["tab in field", md("| 1 | a | b | Match |").replace("- Result: PASS","- Result:\tPASS")],

      ["source not a link", md("| 1 | Open Settings | Help 1 | Match |")],
      ["source link plus words", md("| 1 | Open Settings | https://support.example.org/help-1 checked by hand | Match |")],
      ["says not in the guide", md("| 1 | Open Settings and Family | https://support.example.org/help-1 | Match |")],
      ["says with a colon", md("| 1 | Open Settings: later | https://support.example.org/help-1 | Match |")],
      ["no Says column", md("").replace("| Step | Says | Source | Result |\n|---|---|---|---|\n", "| Step | Source | Result |\n|---|---|---|\n| 1 | https://support.example.org/help-1 | Match |")],
    ];
    for (const [name, m] of cases) expect(c(m), name).toBeUndefined();
  });

  // A fifth review: a link's title, a made-up address or frontmatter words can't stand in for a source or a quote.
  it("takes only the guide's own source links, bare, and quotes only from its body", () => {
    const md = (row: string, extra = "", hdr = "| Step | Says | Source | Result |\n|---|---|---|---|") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n${hdr}\n${row}\n${extra}`;
    const c = (m: string) => check(m, "2026-12-21", raw, links);
    expect(c(md("| 1 | Open Settings | https://support.example.org/help-1 | Match |\n| 2 | Talk first | — | Advice |"))).toBe("2026-12-21");
    const cases: [string, string][] = [
 ["valid bare url", md("| 1 | Open Settings | https://support.apple.com/en-gb/101593 | Match |")],
 ["valid link", md("| 1 | Open Settings | [Apple Support](https://support.apple.com/en-gb/101593) | Match. |")],
 ["valid + advice", md("| 1 | Open Settings | https://a.example/x | Match |\n| 2 | Example | — | Advice |")],
 ["link title qualifier", md("| 1 | Open Settings | [Page would not load, Ben checked by hand](https://a.example/x) | Match |")],
 ["link title FAIL", md("| 1 | Open Settings | [NOT VERIFIED - step 4 still open](https://a.example/x) | Match |")],
 ["url text", md("| 1 | Open Settings | https://a.example/x#not-checked-by-ai | Match |")],
 ["says from frontmatter", md("| 1 | title | https://a.example/x | Match |")],
 ["Notes col filled", md("| 1 | Open Settings | https://a.example/x | Match | Ben checked |","","| Step | Says | Source | Result | Notes |\n|---|---|---|---|---|")],
 ["two tables second ok", md("| 1 | Open Settings | https://a.example/x | Match |","\n| Step | Says | Source | Result |\n|---|---|---|---|\n| 2 | Open Settings | https://a.example/y | Match |\n")],
];
    for (const [name, m] of cases) expect(c(m), name).toBeUndefined();
  });

  // A sixth review: an Advice row has no source, so its Source cell is exactly "—".
  it("refuses an Advice row that names a source", () => {
    const row = (source: string) => review({}, `| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n| 3 | Talk first | ${source} | Advice |`);
    expect(check(row("—"))).toBe("2026-12-21");
    for (const source of ["https://a.example/x#ben-checked", "https://support.example.org/help-1", "", "-", "none"]) {
      expect(check(row(source)), source).toBeUndefined();
    }
  });

  it("refuses an older version of the guide and a source read on another day", () => {
    expect(check(review(), "2026-12-21", raw.replace("Open Settings", "Open Settings, then Family"))).toBeUndefined();
    expect(check(review(), "2026-12-21", raw, [{ url: "https://support.example.org/help-1", consultedOn: "2026-12-21" }, { url: "https://support.example.org/help-2", consultedOn: "2026-12-12" }])).toBeUndefined();
    expect(check(review(), "2026-12-21", raw, [{ url: "https://support.example.org/help-1" }])).toBeUndefined();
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
