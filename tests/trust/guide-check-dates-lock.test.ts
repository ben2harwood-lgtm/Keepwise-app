import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { GUIDE_CHECK_DATES_OPEN } from "../../lib/launch";
import { CHECKER_FILES, GUIDE_CHECK_DATES_APPROVAL, guideCheckDatesApproved } from "../../lib/trust/guide-check-dates-approval.mjs";
import { checkerFingerprint } from "../../lib/trust/checker-fingerprint.mjs";
import { answerFingerprint, answerPath, approvalAnswerProblems } from "../../lib/trust/approval-answer.mjs";

/**
 * Confirmed guide check dates are coded on for the full launch, but stay locked until a named Astra pass on this full
 * version and Ben's agreement are recorded (Astra roll-25 Q01, FULL-LAUNCH.md). With the switch on and no record, the
 * build carries on and no date shows: that is the normal state, not an error.
 */

const launch = readFileSync("lib/launch.ts", "utf8");
const TODAY = "2026-12-29";
const valid = { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd".repeat(5), checker: "ab".repeat(32), answer: "cd".repeat(32), passedOn: "2026-12-20", benAgreedOn: "2026-12-21" };
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });

it("is coded on, and open exactly when a valid named approval is recorded", () => {
  expect(launch).toMatch(/^const GUIDE_CHECK_DATES_SWITCH: boolean = true;$/m);
  if (GUIDE_CHECK_DATES_APPROVAL === null) {
    // Locked: the switch on, no approval, so nothing open.
    expect(GUIDE_CHECK_DATES_OPEN).toBe(false);
  } else {
    // Open: only with a complete record, naming the Astra run and a PASS, with Ben's agreement on or after it.
    expect(guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL)).toBe(true);
    expect(GUIDE_CHECK_DATES_APPROVAL).toEqual(expect.objectContaining({ verdict: "PASS", astraRun: expect.stringMatching(/^roll-\d+\/Q\d+$/) }));
    expect(GUIDE_CHECK_DATES_OPEN).toBe(true);
  }
});

it("opens only with the switch on and a valid named approval, and never stops the build", () => {
  // The only way the dates open: switch and approval together.
  expect(launch).toContain("export const GUIDE_CHECK_DATES_OPEN: boolean = GUIDE_CHECK_DATES_SWITCH && guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL);");
  expect(launch.match(/GUIDE_CHECK_DATES_SWITCH: boolean =/g)).toHaveLength(1);
  expect(launch.match(/export const GUIDE_CHECK_DATES_OPEN/g)).toHaveLength(1);
  // Locked is the normal state, so loading the launch list doesn't throw (this file imported it above).
  expect(launch).not.toMatch(/throw new Error\("GUIDE_CHECK_DATES/);
  // If anyone fills the record in, it must be a valid one: a half-filled record keeps dates locked but fails here.
  if (GUIDE_CHECK_DATES_APPROVAL !== null) expect(guideCheckDatesApproved(GUIDE_CHECK_DATES_APPROVAL)).toBe(true);
});

it("accepts only a complete named approval", () => {
  expect(guideCheckDatesApproved(valid, TODAY)).toBe(true);
  const bad: unknown[] = [
    null, undefined, {}, "PASS", true,
    { ...valid, verdict: "PASS with notes" }, { ...valid, verdict: "FIX FIRST" }, { ...valid, astraRun: "" },
    { ...valid, astraRun: "Astra said fine" }, { ...valid, commit: "later" }, { ...valid, commit: "abc" },
    { ...valid, passedOn: "soon" }, { ...valid, benAgreedOn: "" }, { ...valid, benAgreedOn: "2026-12-19" },
    { ...valid, passedOn: "2027-13-01" }, { ...valid, note: "pending" }, [valid],
  ];
  for (const record of bad) expect(guideCheckDatesApproved(record, TODAY), JSON.stringify(record)).toBe(false);
});

// Astra roll-65 Q01, J01-3: the old test example (a short made-up commit, approval days in 2027) passed the validator.
it("refuses the copied example, a short or made-up commit, no checker, impossible days and approvals after today", () => {
  const { checker: _checker, ...withoutChecker } = valid;
  const bad: unknown[] = [
    // The reproduction, exactly as the old test and mocks wrote it.
    { astraRun: "roll-31/Q01", verdict: "PASS", commit: "0123abcd", passedOn: "2027-01-10", benAgreedOn: "2027-01-11" },
    { ...valid, commit: "0123abcd" }, { ...valid, commit: "0123ABCD".repeat(5) }, { ...valid, commit: `${valid.commit}0` },
    withoutChecker, { ...valid, answer: undefined }, { ...valid, answer: "cd".repeat(31) }, { ...valid, checker: "ab".repeat(31) }, { ...valid, checker: "zz".repeat(32) },
    // Days that don't exist.
    { ...valid, passedOn: "2026-02-30" }, { ...valid, passedOn: "2026-11-31", benAgreedOn: "2026-12-01" },
    { ...valid, passedOn: "2025-02-29" },
    // Approved, or agreed, after today.
    { ...valid, passedOn: "2027-01-10", benAgreedOn: "2027-01-11" }, { ...valid, benAgreedOn: "2026-12-30" },
  ];
  for (const record of bad) expect(guideCheckDatesApproved(record, TODAY), JSON.stringify(record)).toBe(false);
  // A real leap day, and agreement on the day itself, are fine.
  expect(guideCheckDatesApproved({ ...valid, passedOn: "2024-02-29" }, TODAY)).toBe(true);
  expect(guideCheckDatesApproved({ ...valid, benAgreedOn: TODAY }, TODAY)).toBe(true);
  // With no day given, it counts the real day: an approval dated next year is refused today.
  expect(guideCheckDatesApproved({ ...valid, passedOn: "2999-01-01", benAgreedOn: "2999-01-02" })).toBe(false);
});

it("fingerprints exactly the checker files, so any change to them changes it", () => {
  // The checker, the rule, the calendar-day test, the windows and the build step that runs the checker.
  expect(CHECKER_FILES).toEqual(["lib/trust/source-review.ts", "lib/trust/check-rule.ts", "contracts/primitives.ts", "lib/trust/freshness.ts", "scripts/generate-mdx.mjs", "lib/trust/approval-answer.mjs"]);
  const files: Record<string, string> = Object.fromEntries(CHECKER_FILES.map((f) => [f, readFileSync(f, "utf8")]));
  const now = checkerFingerprint();
  expect(now).toMatch(/^[0-9a-f]{64}$/);
  expect(checkerFingerprint((f) => files[f])).toBe(now);
  expect(checkerFingerprint((f) => (f === CHECKER_FILES[0] ? files[f] + " " : files[f]))).not.toBe(now);
  expect(checkerFingerprint((f) => (f === CHECKER_FILES[1] ? files[f].replace("60", "61") : files[f]))).not.toBe(now);
  for (const changed of CHECKER_FILES.slice(2)) expect(checkerFingerprint((f) => (f === changed ? `${files[f]}\n` : files[f])), changed).not.toBe(now);
});

// The release test (npm run release:ready runs the whole suite): once a record is filled in, it must name a commit in
// this version's history whose checker files are the ones here, byte for byte, with the fingerprint it records.
it("holds a filled-in approval to a commit in this history with the same checker", () => {
  const record = GUIDE_CHECK_DATES_APPROVAL as { commit: string; checker: string } | null;
  if (record === null) return; // Locked: nothing to hold.
  expect(guideCheckDatesApproved(record)).toBe(true);
  expect(git("cat-file", "-t", record.commit).trim()).toBe("commit");
  expect(() => git("merge-base", "--is-ancestor", record.commit, "HEAD")).not.toThrow();
  expect(checkerFingerprint((f) => git("show", `${record.commit}:${f}`))).toBe(record.checker);
  expect(checkerFingerprint()).toBe(record.checker);
  // The run it names passed that commit: its answer is saved here, PASS, no findings, that version (roll-101 Q01 J01-3).
  const read = (f: string) => (existsSync(f) ? readFileSync(f, "utf8") : null);
  expect(approvalAnswerProblems(record, read)).toEqual([]);
  // The answer was saved no earlier than the day Astra passed it.
  const added = git("log", "--diff-filter=A", "--format=%as", "--", answerPath((record as { astraRun?: string }).astraRun)!).trim().split("\n").at(-1) ?? "";
  expect(added >= (record as { passedOn?: string }).passedOn!).toBe(true);
});

// Astra roll-101 Q01, J01-3: with the genuine commit and checker, changing only the run to roll-999999/Q99 passed.
it("needs the named run's saved answer: PASS, no findings, that commit, the exact file", () => {
  const commit = "9ccb0ce03fb065f026729dfdf020fa70c2e66865";
  const answer = (over: { q?: string; version?: string; verdict?: string; failed?: number; findings?: string } = {}) => [
    `# ${over.q ?? "Q01"}: Later recheck: Guide dates`,
    "",
    `Owner: site guides. Version ${over.version ?? "9ccb0ce0"}, which follows c7db749d6. Verdict: **${over.verdict ?? "PASS"}**. Passed 3, failed ${over.failed ?? 0}, not checked 0.`,
    "",
    "## Findings, word for word",
    "",
    over.findings ?? "none",
    "",
    "## Answers",
    "",
    "1. Yes.",
    "",
  ].join("\n");
  const good = answer();
  const record = { ...valid, astraRun: "roll-131/Q01", commit, answer: answerFingerprint(good) };
  const files = (text: string | null, at = "docs/content/source-reviews/approvals/roll-131-Q01.md") => (f: string) => (f === at ? text : null);
  expect(answerPath("roll-131/Q01")).toBe("docs/content/source-reviews/approvals/roll-131-Q01.md");
  expect(approvalAnswerProblems(record, files(good))).toEqual([]);
  // The reproduction: everything else right, an unrelated run named.
  expect(approvalAnswerProblems({ ...record, astraRun: "roll-999999/Q99" }, files(good))).not.toEqual([]);
  // No saved answer, or the build can't read it: no date.
  expect(approvalAnswerProblems(record, files(null))).not.toEqual([]);
  expect(approvalAnswerProblems(record, () => { throw new Error("unreadable"); })).not.toEqual([]);
  // An answer that differs in any way that matters, with its own fingerprint so only the content is wrong.
  for (const text of [
    answer({ verdict: "FIX FIRST" }), answer({ verdict: "PASS WITH NOTES" }), answer({ failed: 1 }), answer({ version: "c7db749d" }),
    answer({ q: "Q02" }), answer({ findings: "J01-1 — blocker — something is wrong." }), good.replace("Verdict: **PASS**", "Verdict: PASS"),
    `${good}\nOwner: someone. Version 9ccb0ce0. Verdict: **PASS**. Passed 1, failed 0, not checked 0.\n`,
  ]) expect(approvalAnswerProblems({ ...record, answer: answerFingerprint(text) }, files(text)), text).not.toEqual([]);
  // The saved file edited after the record named it.
  expect(approvalAnswerProblems(record, files(`${good}\nAdded later.\n`))).not.toEqual([]);
  expect(approvalAnswerProblems(null, files(good))).not.toEqual([]);
});
