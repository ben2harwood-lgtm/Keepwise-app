import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getGuides } from "../../lib/guides";
import matter from "gray-matter";
import { REVIEWS_DIR, confirmedCheck, guideBody, guideFingerprint, guideSteps, parseReview, shownFieldText, stepText } from "../../lib/trust/source-review";

/** A guide's check date needs a matching review of this exact version (Astra B61, J01-2). */

const raw = `---\ntitle: "Example"\nsummary: "Open the app"\nupdatedAt: "2026-12-20"\nsourcesCheckedOn: "2026-12-21"\n---\n\n1. Open Settings.\n2. Tap Family.\n3. Talk first.\n`;
/**
 * Rows for the sample guide's other steps: a full review covers every step (Astra Q22, J01-5), and the intro, here the
 * whole numbered list, is a block with its own row (Astra Q22, second review).
 */
const INTRO = "| — | 1. Open Settings. 2. Tap Family. 3. Talk first | https://support.example.org/help-1 | Match |";
const REST = `\n| 2 | Tap Family | https://support.example.org/help-2 | Match |\n| 3 | Talk first | https://support.example.org/help-2 | Match |\n${INTRO}`;
/** Rows for the title and summary, which the page shows above the body (Astra roll-65 Q02, J01-1). */
const shownRows = (summary = "Open the app", title = "Example", source = "https://support.example.org/help-1") =>
  `| Title | ${title} | ${source} | Match |\n| Summary | ${summary} | ${source} | Match |\n`;
/** The frontmatter as gray-matter reads it, or nothing when it can't be read (some samples never close it). */
const front = (text: string) => { try { return matter(text, {}).data; } catch { return undefined; } };
const review = (changes: Record<string, string | null> = {}, rows = "| 1 | Open Settings | https://support.example.org/help-1 | Match. |" + REST) => {
  const fields = { Date: "21 December 2026", Reviewer: "AI model (Claude Opus 5.5), reading official pages through a web reader", Result: "PASS after corrections", "Guide text": `sha256 ${guideFingerprint(raw)}`, ...changes };
  const head = Object.entries(fields).filter(([, v]) => v !== null).map(([k, v]) => `- ${k}: ${v}`).join("\n");
  return `# Source review: example\n\n${head}\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n${rows}\n`;
};
const links: { url: string; consultedOn?: string }[] = [{ url: "https://support.example.org/help-1", consultedOn: "2026-12-21" }, { url: "https://support.example.org/help-2", consultedOn: "2026-12-21" }];
/**
 * The sample records predate the title and summary rows, so `check` adds them to a record's first step table (an empty
 * cell for any Notes column); `checkAsWritten` takes the record exactly as given.
 */
const withShown = (md: string | null) => {
  if (md === null || md.includes("| Title |")) return md;
  const lines = md.split("\n");
  const at = lines.findIndex((line, k) => /^\| Step \|.*\|$/.test(line) && /^\|[ :|-]+\|$/.test(lines[k + 1] ?? ""));
  if (at < 0) return md;
  const extra = " |".repeat(Math.max(0, lines[at].split("|").length - 6));
  lines.splice(at + 2, 0, ...shownRows().trimEnd().split("\n").map((row) => row + extra));
  return lines.join("\n");
};
const checkAsWritten = (md: string | null, claimed: unknown = "2026-12-21", text = raw, l = links) => confirmedCheck("example", claimed, text, l, () => md, undefined, front(text));
const check = (md: string | null, claimed: unknown = "2026-12-21", text = raw, l = links) => checkAsWritten(withShown(md), claimed, text, l);

describe("confirmed source checks", () => {
  it("accepts a passing review of this version, on the same day, with every dated source read that day", () => {
    expect(check(review())).toBe("2026-12-21");
    expect(check(review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n| 2 | Tap Family | https://support.example.org/help-2 | **Corrected** |\n| 3 | Talk first | https://support.example.org/help-2 | Match |\n" + INTRO))).toBe("2026-12-21");
    // A Notes column may be there, but a record that confirms a date carries no notes text in it.
    const notes = (note: string) => review().replace(/\| Step[^]*$/,
      `| Step | Says | Source | Result | Notes |\n| :-: | --- | --- | --- | --- |\n| 1 | Open Settings | https://support.example.org/help-1 | Corrected | ${note} |\n| 2 | Tap Family | https://support.example.org/help-2 | Match | — |\n| 3 | Talk first | https://support.example.org/help-2 | Match | |\n${INTRO} |\n`);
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
    ["an open step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Open: page didn't load. |" + REST), undefined],
    ["an unverified step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Unverified, kept. |" + REST), undefined],
    // Astra R21, J01-2 and J01-3.
    ["a bold open step", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | **Open** |" + REST), undefined],
    ["an open step after other words", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Unreadable. OPEN. |" + REST), undefined],
    ["an unverified row without outer pipes", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n2 | Tap Family | https://support.example.org/help-2 | Unverified"), undefined],
    ["an unrecognised result", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | See that review. |" + REST), undefined],
    ["a review with no step rows", review({}, "").replace(/\| Step[^]*$/, ""), undefined],
    ["a blank reviewer", review({ Reviewer: "" }), undefined],
    ["a human reviewer", review({ Reviewer: "Human editor only" }), undefined],
    ["an AI model and a person", review({ Reviewer: "AI model, then checked by an editor" }), undefined],
    // Astra Q08: qualified results, other delimiters, other reviewer wording and tables of another kind.
    ["a dash with a note", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | — Not checked |" + REST), undefined],
    ["a resolved word with a qualification", review({}, "| 1 | Open Settings | https://support.example.org/help-1 | Corrected, but not verified. |" + REST), undefined],
    ["a qualified overall result", review({ Result: "PASS pending verification" }), undefined],
    ["an empty result", review({}, "| 1 | Open Settings | https://support.example.org/help-1 |  |" + REST), undefined],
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
    const head = (extra = "") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS after corrections\n- Guide text: sha256 ${fp}\n${extra}\n| Step | Says | Source | Result |\n|---|---|---|---|\n| 1 | Open Settings | https://support.example.org/help-1 | Match. |${REST}\n`;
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
    const head = (extra = "", row = "| 1 | Open Settings | https://support.example.org/help-1 | Match. | — |") => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS after corrections\n- Guide text: sha256 ${guideFingerprint(raw)}\n\n${T}${row}\n| 2 | Tap Family | https://support.example.org/help-2 | Match | — |\n| 3 | Talk first | https://support.example.org/help-2 | Match | — |\n${INTRO} — |\n${extra}`;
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
    expect(c(md("| 1 | Open Settings | https://support.example.org/help-1 | Match |" + REST))).toBe("2026-12-21");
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
    expect(c(md("| 1 | Open Settings | https://support.example.org/help-1 | Match |" + REST))).toBe("2026-12-21");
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

  // A sixth review: an Advice row has no source, so its Source cell is exactly "—". Since Astra Q22's second review
  // an Advice row confirms nothing at all: the guide doesn't mark which steps are advice, so every step needs a source.
  it("refuses an Advice row, with or without a source", () => {
    const row = (source: string) => review({}, `| 1 | Open Settings | https://support.example.org/help-1 | Match. |\n| 2 | Tap Family | https://support.example.org/help-2 | Match |\n| 3 | Talk first | ${source} | Advice |\n${INTRO}`);
    expect(check(row("—"))).toBeUndefined();
    expect(parseReview(row("—")).openSteps).toBe(0); // The record reads; the date is refused because of the Advice row.
    for (const source of ["https://a.example/x#ben-checked", "https://support.example.org/help-1", "", "-", "none"]) {
      expect(check(row(source)), source).toBeUndefined();
    }
  });

  // Astra Q22: a review covers every step of the guide, once each, quoting the step's whole text, matched against the
  // guide's parsed body. The intro and every unnumbered section are steps too, numbered "—". Anything less gives no date.
  describe("every step, once, in full (Astra Q22)", () => {
    const H1 = "help-1", H2 = "help-2";
    const url = (h: string) => `https://support.example.org/${h}`;
    const recordFor = (text: string, rows: string) => `# Source review: example\n\n- Date: 21 December 2026\n- Reviewer: AI model (Claude Opus 5.5), reading official pages through a web reader\n- Result: PASS\n- Guide text: sha256 ${guideFingerprint(text)}\n\n| Step | Says | Source | Result |\n|---|---|---|---|\n${shownRows("Open the app and check the family settings", "Example", "https://support.example.org/help-2")}${rows}\n`;
    const row = (step: string, says: string, h: string | null = H1, result = "Match") => `| ${step} | ${says} | ${h ? url(h) : "—"} | ${h ? result : "Advice"} |`;
    const guide = (body: string, eol = "\n") => `---\ntitle: "Example"\nsummary: "Open the app and check the family settings"\nsourcesCheckedOn: "2026-12-21"\n---\n\n${body}`.replace(/\n/g, eol);
    const ok = (text: string, rows: string[], body?: string) => confirmedCheck("example", "2026-12-21", text, links, () => recordFor(text, rows.join("\n")), body, front(text));
    const intro = (says: string) => row("—", says);

    it("J01-5: refuses a review of only the first instruction, and a repeated first row", () => {
      expect(check(review({}, row("1", "Open Settings")))).toBeUndefined();
      expect(check(review({}, [row("1", "Open Settings"), row("1", "Open Settings")].join("\n")))).toBeUndefined();
      expect(check(review({}, [row("1", "Open Settings"), row("1", "Open Settings"), row("3", "Talk first", H2), INTRO].join("\n")))).toBeUndefined();
      // The repeated row can't stand in for the missing step even when the row count is right.
      expect(check(review({}, [row("1", "Open Settings"), row("1", "Open Settings"), row("2", "Tap Family", H2), INTRO].join("\n")))).toBeUndefined();
      expect(check(review())).toBe("2026-12-21");
    });

    it("J01-6: refuses a row that records the opposite of the step, or only part of it", () => {
      const text = guide("1. Do not turn off approval.\n2. Tap Family.\n");
      const all = intro("1. Do not turn off approval. 2. Tap Family");
      expect(ok(text, [row("1", "turn off approval"), row("2", "Tap Family", H2), all])).toBeUndefined();
      expect(ok(text, [row("1", "Do not turn off"), row("2", "Tap Family", H2), all])).toBeUndefined();
      expect(ok(text, [row("1", "Do turn off approval"), row("2", "Tap Family", H2), all])).toBeUndefined();
      expect(ok(text, [row("1", "Do not turn off approval"), row("2", "Tap Family", H2), all])).toBe("2026-12-21");
      // Only formatting, whitespace and a final full stop may differ.
      expect(ok(text, [row("1", "**Do not**  turn off approval."), row("2", "Tap Family", H2), all])).toBe("2026-12-21");
      expect(ok(text, [row("1", "Do not turn off approval"), row("2", "Tap Family", H2), intro("1. Turn off approval. 2. Tap Family")])).toBeUndefined();
    });

    it("J01-7: matches against the parsed body with Windows line endings, never the frontmatter", () => {
      const crlf = guide("1. Open Settings.\n2. Tap Family.\n", "\r\n");
      expect(crlf).toContain("\r\n");
      const full = [row("1", "Open Settings"), row("2", "Tap Family", H2), intro("1. Open Settings. 2. Tap Family")];
      expect(ok(crlf, full)).toBe("2026-12-21");
      expect(ok(crlf, full, matter(crlf).content)).toBe("2026-12-21");
      // Text found only in the summary earns nothing, with CRLF or LF, and whether or not the body is passed in.
      for (const text of [crlf, guide("1. Open Settings.\n2. Tap Family.\n")]) {
        const summary = [row("1", "Open Settings"), row("2", "Tap Family", H2), intro("Open the app and check the family settings")];
        expect(ok(text, summary)).toBeUndefined();
        expect(ok(text, summary, matter(text).content)).toBeUndefined();
      }
      expect(guideBody(crlf)).toBe("\n1. Open Settings.\n2. Tap Family.\n");
      expect(guideBody("---\ntitle: x\n1. Open Settings.\n")).toBeNull(); // Frontmatter that never closes.
      expect(ok("---\ntitle: x\n1. Open Settings.\n", [row("1", "Open Settings"), intro("1. Open Settings")])).toBeUndefined();
    });

    it("refuses a missing step, a repeated step, a partial match, a wrong number and an extra row", () => {
      const text = guide("1. Open Settings, then tap Family.\n2. Turn on Ask to Buy.\n3. Talk first.\n");
      const full = [row("1", "Open Settings, then tap Family"), row("2", "Turn on Ask to Buy", H2), row("3", "Talk first", H2),
        intro("1. Open Settings, then tap Family. 2. Turn on Ask to Buy. 3. Talk first")];
      expect(ok(text, full)).toBe("2026-12-21");
      expect(ok(text, [full[0], full[2], full[3]])).toBeUndefined(); // Missing step 2.
      expect(ok(text, [full[0], full[1], full[1], full[2], full[3]])).toBeUndefined(); // Step 2 twice.
      expect(ok(text, [full[0], full[1], full[1], full[3]])).toBeUndefined(); // Step 2 twice in place of step 3.
      expect(ok(text, [row("1", "Open Settings"), full[1], full[2], full[3]])).toBeUndefined(); // Part of step 1.
      expect(ok(text, [row("1", "Open Settings, then tap Family and more"), full[1], full[2], full[3]])).toBeUndefined();
      expect(ok(text, [row("2", "Open Settings, then tap Family"), row("1", "Turn on Ask to Buy", H2), full[2], full[3]])).toBeUndefined(); // Numbers swapped.
      expect(ok(text, [...full, row("4", "Turn on Ask to Buy", H2)])).toBeUndefined(); // No step 4.
      expect(ok(text, full.slice(0, 3))).toBeUndefined(); // The intro block has no row.
    });

    // Second review of Q22: words outside the numbered steps were never checked.
    describe("the intro and unnumbered sections are steps too", () => {
      const body = "Apple approves every purchase for you.\n\n## 1. Open Settings\n\nTap Family.\n\n## 2. Turn on Ask to Buy\n\n## What this does and doesn't do\n\nIt blocks every in-app purchase.\n";
      const full = [intro("Apple approves every purchase for you"), row("1", "Open Settings Tap Family"), row("2", "Turn on Ask to Buy", H2),
        intro("What this does and doesn't do It blocks every in-app purchase")];
      for (const [eol, name] of [["\n", "LF"], ["\r\n", "CRLF"]] as const) {
        const text = guide(body, eol);
        it(`dates only a review of every block (${name})`, () => {
          expect(ok(text, full)).toBe("2026-12-21");
          expect(ok(text, full, matter(text).content)).toBe("2026-12-21");
        });
        it(`refuses a review that skips a claim in the intro (${name})`, () => {
          expect(ok(text, full.slice(1))).toBeUndefined();
          expect(ok(text, full.slice(1), matter(text).content)).toBeUndefined();
          expect(ok(text, [intro("Apple approves purchases for you"), ...full.slice(1)])).toBeUndefined(); // Part of the intro.
        });
        it(`refuses a review that skips a claim in an unnumbered section (${name})`, () => {
          expect(ok(text, full.slice(0, 3))).toBeUndefined();
          expect(ok(text, full.slice(0, 3), matter(text).content)).toBeUndefined();
          expect(ok(text, [...full.slice(0, 3), intro("What this does and doesn't do")])).toBeUndefined(); // Heading only.
        });
        it(`refuses an Advice row in place of a product step (${name})`, () => {
          expect(ok(text, [full[0], row("1", "Open Settings Tap Family", null), full[2], full[3]])).toBeUndefined();
          expect(ok(text, [full[0], full[1], full[2], row("—", "What this does and doesn't do It blocks every in-app purchase", null)])).toBeUndefined();
        });
      }
      it("puts every non-blank line of the body in some step", () => {
        const steps = guideSteps(body)!;
        expect(steps.map((s) => s.number)).toEqual(["—", "1", "2", "—"]);
        const words = steps.map((s) => s.text).join(" ");
        for (const line of body.split("\n").filter((l) => l.trim())) expect(words, line).toContain(line.replace(/^#+ (\d+\. )?/, "").replace(/\.$/, ""));
      });
    });

    it("reads headings and numbered lists as steps, and a step's whole text", () => {
      const body = [
        "Intro with 1. a number mid-line.", "",
        "## 1. Set up the account", "", "Open **Settings**, then [Family](https://a.example).", "",
        "## 2. Turn off guests", "", "1. Sign in as the owner.", "2. Turn off **Guest browsing**", "   and sign out.", "   1. Nested, part of step 2.", "",
        "Back in the section.", "",
        "## Afterwards", "", "1) Check again.", "",
        "- a bullet", "  1. under a bullet", "",
      ].join("\n");
      expect(guideSteps(body)).toEqual([
        { number: "—", text: "Intro with 1. a number mid-line" },
        { number: "1", text: "Set up the account Open Settings, then Family" },
        { number: "2", text: "Turn off guests 1. Sign in as the owner. 2. Turn off Guest browsing and sign out. 1. Nested, part of step 2. Back in the section" },
        { number: "1", text: "Sign in as the owner" },
        { number: "2", text: "Turn off Guest browsing and sign out. 1. Nested, part of step 2" },
        { number: "—", text: "Afterwards 1) Check again. - a bullet 1. under a bullet" },
        { number: "1", text: "Check again" },
        { number: "1", text: "under a bullet" },
      ]);
      // No intro block when the body starts with a heading; two steps with the same number and text can't be told apart.
      expect(guideSteps("\n## 1. Check\n")).toEqual([{ number: "1", text: "Check" }]);
      expect(guideSteps("## Next\n\n1. Check.\n\n## Next\n\n1. Check.\n")).toBeNull();
    });

    // Astra roll-20 Q02.
    describe("only genuine formatting, separate steps at one level, no Removed rows (Astra roll-20 Q02)", () => {
      it("J01-1: keeps a condition that only looks like a link, and refuses escaped or ambiguous formatting", () => {
        const cond = guide("1. Tap [Allow](only on your own device).\n");
        expect(ok(cond, [row("1", "Tap Allow"), intro("1. Tap Allow")])).toBeUndefined();
        expect(guideSteps("1. Tap [Allow](only on your own device).\n")).toBeNull();
        const handle = guide("1. Block @school\\_help.\n");
        expect(ok(handle, [row("1", "Block @schoolhelp"), intro("1. Block @schoolhelp")])).toBeUndefined();
        expect(ok(handle, [row("1", "Block @school_help"), intro("1. Block @school_help")])).toBeUndefined();
        for (const step of ["Tap `Allow`", "Tap ~~Allow~~", "Tap <b>Allow</b>", "Tap &amp; hold", "Tap _Allow_", "Tap **Allow", "Tap [Allow](http://a.example)", "Tap [Allow][ref]"]) {
          expect(guideSteps(`1. ${step}.\n`), step).toBeNull();
        }
        // Genuine bold, italics and https links read as their words; an underscore inside a word is just a character.
        expect(guideSteps("1. Tap **Allow** then *Done* on [Apple's page](https://support.apple.com/x) for @school_help.\n"))
          .toEqual([{ number: "—", text: "1. Tap Allow then Done on Apple's page for @school_help" }, { number: "1", text: "Tap Allow then Done on Apple's page for @school_help" }]);
        const fine = guide("1. Block **@school_help** on [the help page](https://support.example.org/help-1).\n");
        expect(ok(fine, [row("1", "Block @school_help on the help page"), intro("1. Block @school_help on the help page")])).toBe("2026-12-21");
        expect(ok(fine, [row("1", "Block @schoolhelp on the help page"), intro("1. Block @school_help on the help page")])).toBeUndefined();
        expect(guideSteps("```\n1. code\n```\n")).toBeNull(); // Code fences are formatting too.
      });

      it("J01-2: numbered items at the same indent are separate steps", () => {
        const text = guide("  1. Open Settings.\n  2. Tap Family.\n");
        expect(guideSteps(guideBody(text)!)).toEqual([
          { number: "—", text: "1. Open Settings. 2. Tap Family" }, { number: "1", text: "Open Settings" }, { number: "2", text: "Tap Family" },
        ]);
        expect(ok(text, [intro("1. Open Settings. 2. Tap Family"), row("1", "Open Settings. 2. Tap Family")])).toBeUndefined();
        expect(ok(text, [intro("1. Open Settings. 2. Tap Family"), row("1", "Open Settings"), row("2", "Tap Family", H2)])).toBe("2026-12-21");
        // A deeper item is still part of its step; a shallower one starts the next.
        expect(guideSteps("1. Open Settings.\n   1. Then Family.\n2. Done.\n")!.filter((s) => s.number !== "—"))
          .toEqual([{ number: "1", text: "Open Settings. 1. Then Family" }, { number: "2", text: "Done" }]);
        expect(guideSteps("- Phone\n  1. Open Settings.\n  2. Tap Family.\n")!.filter((s) => s.number !== "—"))
          .toEqual([{ number: "1", text: "Open Settings" }, { number: "2", text: "Tap Family" }]);
      });

      it("J01-3: a Removed row gives no date, even when the claim is still in the guide", () => {
        const body = "Apple approves every purchase for you.\n\n## 1. Turn on Ask to Buy\n";
        const text = guide(body);
        const full = [intro("Apple approves every purchase for you"), row("1", "Turn on Ask to Buy", H2)];
        expect(ok(text, full)).toBe("2026-12-21");
        expect(ok(text, [row("—", "Apple approves every purchase for you", H1, "Removed"), full[1]])).toBeUndefined();
        expect(ok(text, [row("—", "Apple approves every purchase for you", H1, "**Removed.**"), full[1]])).toBeUndefined();
        expect(ok(guide(body, "\r\n"), [row("—", "Apple approves every purchase for you", H1, "Removed"), full[1]])).toBeUndefined();
      });
    });

    // Astra roll-25 Q01: the three findings left open when dates were locked off.
    describe("literal asterisks, uneven indentation and dated citations (Astra roll-25 Q01)", () => {
      it("J01-1: literal asterisks stay, so a step with them can't be matched; genuine emphasis is still read", () => {
        const text = guide("## 1. Type 12*#*34.\n");
        expect(guideSteps(guideBody(text)!)).toBeNull();
        expect(ok(text, [row("1", "Type 12#34")])).toBeUndefined();
        expect(ok(text, [row("1", "Type 12*#*34")])).toBeUndefined();
        for (const step of ["Type 2*3*4", "Tap *Allow *now", "Tap * Allow *", "a**b**c", "Tap **Allow*", "Tap ***Allow***", "Tap *Allow*now"]) {
          expect(guideSteps(`1. ${step}.\n`), step).toBeNull();
        }
        expect(guideSteps("1. Tap **Allow**, then *Done*. Then (*Save*).\n")!.at(-1)).toEqual({ number: "1", text: "Tap Allow, then Done. Then (Save)" });
      });

      it("J01-2: an item not indented to the open item's words is a separate step, and a tab refuses", () => {
        const text = guide("1. Open Settings.\n\n  2. Tap Family.\n");
        expect(guideSteps(guideBody(text)!)!.filter((s) => s.number !== "—")).toEqual([{ number: "1", text: "Open Settings" }, { number: "2", text: "Tap Family" }]);
        const all = intro("1. Open Settings. 2. Tap Family");
        expect(ok(text, [all, row("1", "Open Settings. 2. Tap Family")])).toBeUndefined();
        expect(ok(text, [all, row("1", "Open Settings"), row("2", "Tap Family", H2)])).toBe("2026-12-21");
        // Indented to the words (three columns for "1. "), it is nested; wider markers move the column.
        expect(guideSteps("1. Open Settings.\n\n   2. Nested.\n")!.filter((s) => s.number !== "—")).toEqual([{ number: "1", text: "Open Settings. 2. Nested" }]);
        expect(guideSteps("10. Open Settings.\n\n   2. Tap Family.\n")!.filter((s) => s.number !== "—")).toEqual([{ number: "10", text: "Open Settings" }, { number: "2", text: "Tap Family" }]);
        // An unindented paragraph after a blank line ends the item; one indented short of the words does too.
        expect(guideSteps("1. Open Settings.\n\n  Then talk.\n")!.filter((s) => s.number !== "—")).toEqual([{ number: "1", text: "Open Settings" }]);
        for (const odd of ["1. Open Settings.\n\t2. Tap Family.\n", "1.\tOpen Settings.\n", "1.      Open Settings.\n"]) expect(guideSteps(odd), JSON.stringify(odd)).toBeNull();
      });

      it("J01-4: each row's source must be a guide source consulted on the claimed day", () => {
        const text = guide("1. Turn on Ask to Buy.\n");
        const rows = [row("1", "Turn on Ask to Buy", H2), row("—", "1. Turn on Ask to Buy", H2)];
        const dated = (h1?: string, h2?: string) => [{ url: url(H1), consultedOn: h1 }, { url: url(H2), consultedOn: h2 }];
        const check2 = (l: { url: string; consultedOn?: string }[]) => confirmedCheck("example", "2026-12-21", text, l, () => recordFor(text, rows.join("\n")), undefined, front(text));
        expect(check2(dated(undefined, "2026-12-21"))).toBe("2026-12-21");
        // The cited source has no date, and an unrelated source carries it: no date.
        expect(check2(dated("2026-12-21", undefined))).toBeUndefined();
        expect(check2(dated(undefined, "2026-12-20"))).toBeUndefined();
      });
    });

    it("needs a row for every section step when the guide uses numbered headings", () => {
      const text = guide("## 1. Open Settings\n\nTap Family.\n\n## 2. Talk first\n");
      expect(ok(text, [row("1", "Open Settings")])).toBeUndefined();
      expect(ok(text, [row("1", "Open Settings Tap Family"), row("2", "Talk first", H2)])).toBe("2026-12-21");
      expect(ok(text, [row("1", "Open Settings Tap Family"), row("2", "Talk first", null)])).toBeUndefined(); // Advice.
    });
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

// Astra roll-65: the page shows the title and summary above the body, and a link can't split emphasis.
describe("the title and summary, and links with asterisks (Astra roll-65)", () => {
  const S1 = "https://support.example.org/help-1";
  const withRows = (title: string, summary: string, extra = "") =>
    review().replace("|---|---|---|---|\n", `|---|---|---|---|\n| Title | ${title} | ${S1} | Match |\n| Summary | ${summary} | ${S1} | Match |\n${extra}`);

  it("Q02 J01-1: a review of the body alone gives no date; the title and summary each need a full row", () => {
    // The reproduction: every body step checked, the title and summary not.
    expect(checkAsWritten(review())).toBeUndefined();
    expect(checkAsWritten(withRows("Example", "Open the app"))).toBe("2026-12-21");
    // Only one of them, part of one, or another guide's words: no date.
    expect(checkAsWritten(review().replace("|---|---|---|---|\n", `|---|---|---|---|\n| Title | Example | ${S1} | Match |\n`))).toBeUndefined();
    expect(checkAsWritten(review().replace("|---|---|---|---|\n", `|---|---|---|---|\n| Summary | Open the app | ${S1} | Match |\n`))).toBeUndefined();
    expect(checkAsWritten(withRows("Example", "Open"))).toBeUndefined();
    expect(checkAsWritten(withRows("Another example", "Open the app"))).toBeUndefined();
    // Twice, or as Advice with no source: no date.
    expect(checkAsWritten(withRows("Example", "Open the app", `| Title | Example | ${S1} | Match |\n`))).toBeUndefined();
    expect(checkAsWritten(review().replace("|---|---|---|---|\n", `|---|---|---|---|\n| Title | Example | — | Advice |\n| Summary | Open the app | ${S1} | Match |\n`))).toBeUndefined();
    // Its source must be one of the guide's own, consulted that day.
    expect(checkAsWritten(withRows("Example", "Open the app").replace(`| Summary | Open the app | ${S1}`, "| Summary | Open the app | https://elsewhere.example.org/x"))).toBeUndefined();
    const undated = [{ url: S1 }, { url: "https://support.example.org/help-2", consultedOn: "2026-12-21" }];
    expect(checkAsWritten(withRows("Example", "Open the app"), "2026-12-21", raw, undated)).toBeUndefined();
    // A caller that doesn't pass the frontmatter, or a guide with no summary: no date.
    expect(confirmedCheck("example", "2026-12-21", raw, links, () => withRows("Example", "Open the app"))).toBeUndefined();
    const noSummary = raw.replace('summary: "Open the app"\n', "");
    expect(confirmedCheck("example", "2026-12-21", noSummary, links, () => withRows("Example", "Open the app").replace(guideFingerprint(raw), guideFingerprint(noSummary)), undefined, front(noSummary))).toBeUndefined();
  });

  it("Q02 J01-1: quotes a title with a colon in full, but refuses one with formatting characters", () => {
    const titled = raw.replace('title: "Example"', 'title: "WhatsApp: the settings to check"');
    const md = withRows("WhatsApp: the settings to check", "Open the app").replace(guideFingerprint(raw), guideFingerprint(titled));
    expect(checkAsWritten(md, "2026-12-21", titled)).toBe("2026-12-21");
    // A colon in a body row is still refused.
    expect(checkAsWritten(md.replace("| 2 | Tap Family |", "| 2 | Tap Family: later |"), "2026-12-21", titled)).toBeUndefined();
    // The page shows the title as typed, so a * or a link in it can't be matched for sure.
    expect(shownFieldText("*Example*")).toBeNull();
    expect(shownFieldText("[Example](https://example.org)")).toBeNull();
    expect(shownFieldText("")).toBeNull();
    expect(shownFieldText(undefined)).toBeNull();
    expect(shownFieldText("  WhatsApp:  the settings.  ")).toBe("WhatsApp: the settings");
  });

  it("Q01 J01-1: refuses a link whose words hold an asterisk, so *[123*](…) can't read as 123", () => {
    expect(stepText("Type *[123*](https://example.org/help).")).toBeNull();
    expect(stepText("Type [1*2](https://example.org/help).")).toBeNull();
    expect(guideSteps("## 1. Type *[123*](https://example.org/help).\n")).toBeNull();
    // A link with plain words, and emphasis around a whole link, still read as before.
    expect(stepText("Type [123](https://example.org/help).")).toBe("Type 123");
    expect(stepText("Type *[123](https://example.org/help)* now")).toBe("Type 123 now");
    const linked = raw.replace("1. Open Settings.", "1. Type *[123*](https://example.org/help).");
    const md = withRows("Example", "Open the app").replace(guideFingerprint(raw), guideFingerprint(linked))
      .replace("| 1 | Open Settings |", "| 1 | Type 123 |").replace("| — | 1. Open Settings.", "| — | 1. Type 123.");
    expect(checkAsWritten(md, "2026-12-21", linked)).toBeUndefined();
  });
});
