import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { extractSentences, legacyOmissions, uncoveredSentences } from "../../scripts/gate/new-sentences.mjs";

const FILE = "content/guides/example.mdx";
const page = (body: string, summary = "Set up the phone together.") =>
  `---\ntitle: "An example guide"\nsummary: "${summary}"\nslug: example\nupdatedAt: "2026-12-20"\n---\n\n${body}\n`;
const reg = (wording: string, status = "pending-ben", sources = [FILE]) => ({ id: "CLM-9001", wording, status, sources });

describe("new-sentence gate", () => {
  const base = page("## 1. Check the filter\n\nOpen the app. Check the level.");

  it("passes when nothing new was written", () => {
    expect(uncoveredSentences(FILE, base, base, [])).toEqual([]);
  });

  it("fails an ordinary new sentence that no register entry covers", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Set a PIN."]);
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.")])).toEqual([]);
  });

  it("needs the entry to list this file, not just any file", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.", "pending-ben", ["content/guides/other.mdx"])])).toEqual(["Set a PIN."]);
  });

  it("counts a repeated copy of an existing sentence as new", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level.\n\nOpen the app again. Open the app.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Open the app again.", "Open the app."]);
  });

  it("treats a moved summary, changed punctuation and a new heading as new", () => {
    const candidate = page("## 1. Check your provider's filter\n\nOpen the app! Check the level.", "Set up the phone, together.");
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Set up the phone, together.", "Check your provider's filter", "Open the app!"]);
  });

  it("reads markup as the reader sees it and accepts register wording that spans several sentences", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. **BT.** Open [My BT](https://www.bt.com) online.");
    const wording = "**BT.** Open [My BT](https://www.bt.com) online.";
    expect(uncoveredSentences(FILE, base, candidate, [])).toEqual(["Open My BT online."]);
    expect(uncoveredSentences(FILE, base, candidate, [reg(wording)])).toEqual([]);
  });

  it("ignores withdrawn wording and never treats a legacy sentence as approved", () => {
    const candidate = page("## 1. Check the filter\n\nOpen the app. Check the level. Set a PIN.");
    expect(uncoveredSentences(FILE, base, candidate, [reg("Set a PIN.", "withdrawn")])).toEqual(["Set a PIN."]);
    expect(legacyOmissions(FILE, base, [])).toEqual(expect.arrayContaining(["Open the app.", "Check the level."]));
  });

  it("reads digest copy fields and skips identifiers", () => {
    const digest = JSON.stringify({ slug: "x", answers: [{ text: "It's proposed, not law yet.", sourceId: "some-source-id here now" }] });
    expect(extractSentences("content/research/digests/x.json", digest)).toEqual(["It's proposed, not law yet."]);
  });

  it("passes on this branch: every new sentence is registered", () => {
    let base = "";
    try { base = execFileSync("git", ["rev-parse", "--verify", "-q", "origin/ultimate"], { encoding: "utf8" }).trim(); } catch { /* no remote ref in this checkout */ }
    if (!base) return;
    const out = execFileSync("node", ["scripts/gate/new-sentences.mjs", "--base", base], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    expect(out).toContain("Every new sentence");
  });
});
