import { createHash } from "node:crypto";

/**
 * The saved Astra answer an approval names (Astra roll-101 Q01, J01-3). A record in guide-check-dates-approval.mjs
 * unlocks dates only if the run it names has its answer saved, word for word, at
 * docs/content/source-reviews/approvals/<run>.md ("roll-31/Q01" is roll-31-Q01.md), and that answer:
 * - is the question the run names ("# Q01: ..." for roll-31/Q01);
 * - gives, once, the version it checked and the verdict, as Astra writes them: "Owner: ... Version <hash>... Verdict:
 *   **PASS**. Passed <n>, failed 0, not checked 0.", with the version the start of the record's commit;
 * - lists no findings ("## Findings, word for word" then "none");
 * - is the exact file the record names: its sha256 is the record's `answer`, so editing it afterwards unlocks nothing.
 * The build (scripts/generate-mdx.mjs) gives no guide a date while there is any problem, and the release test
 * (tests/trust/guide-check-dates-lock.test.ts) fails. Node only.
 */

export const APPROVALS_DIR = "docs/content/source-reviews/approvals";

/** The saved answer's path, from the repository root, for a run such as "roll-31/Q01"; null for anything else. */
export function answerPath(run) {
  const m = /^(roll-\d+)\/(Q\d+)$/.exec(typeof run === "string" ? run : "");
  return m ? `${APPROVALS_DIR}/${m[1]}-${m[2]}.md` : null;
}

/** sha256 of a saved answer's text, as the record's `answer` holds it. */
export function answerFingerprint(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * What stops a record's saved Astra answer from vouching for it; an empty list when nothing does. `read` gives a file's
 * text by its path from the repository root, or null when there is none.
 * @param {unknown} record
 * @param {(file: string) => string | null} read
 * @returns {string[]}
 */
export function approvalAnswerProblems(record, read) {
  if (!record || typeof record !== "object") return ["there is no approval record"];
  const r = /** @type {Record<string, unknown>} */ (record);
  const file = answerPath(r.astraRun);
  if (!file) return ["the record names no Astra run"];
  let text;
  try {
    text = read(file);
  } catch {
    text = null;
  }
  if (typeof text !== "string" || !text) return [`${file}: the named run's answer isn't saved`];
  const problems = [];
  const question = /** @type {string} */ (r.astraRun).split("/")[1];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (!new RegExp(`^# ${question}: \\S`).test(lines[0] ?? "")) problems.push(`${file}: it isn't the answer to ${question}`);
  const verdicts = lines.filter((line) => /\bVerdict:/.test(line));
  const head = /^Owner: .+?\. Version ([0-9a-f]{8,40})\b[^\n]*?\. Verdict: \*\*([A-Z ]+)\*\*\. Passed \d+, failed (\d+), not checked (\d+)\.$/.exec(verdicts[0] ?? "");
  if (verdicts.length !== 1 || !head) problems.push(`${file}: no single version and verdict line in Astra's form`);
  else {
    if (head[2] !== "PASS") problems.push(`${file}: the verdict is ${head[2]}, not PASS`);
    if (head[3] !== "0" || head[4] !== "0") problems.push(`${file}: something failed or wasn't checked`);
    if (typeof r.commit !== "string" || !r.commit.startsWith(head[1])) problems.push(`${file}: it passed ${head[1]}, not the record's commit`);
  }
  const findings = lines.findIndex((line) => line === "## Findings, word for word");
  const after = findings < 0 ? [] : lines.slice(findings + 1).filter((line) => line.trim() !== "");
  if (findings < 0 || !/^none\.?$/i.test(after[0] ?? "") || (after[1] !== undefined && !after[1].startsWith("## "))) {
    problems.push(`${file}: it lists findings`);
  }
  if (r.answer !== answerFingerprint(text)) problems.push(`${file}: it isn't the answer the record names (sha256 differs)`);
  return problems;
}
