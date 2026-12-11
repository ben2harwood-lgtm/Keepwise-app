/**
 * Runs the Check anything engine over a case file and scores it against the fixed pass marks in
 * evaluation/check-anything/PASS-MARKS.md. Used by the independent runner on the sealed set, and by CI on the
 * public development set. Prints a report; exits 1 if any mark fails.
 *   npx vite-node scripts/check-anything/evaluate.ts <cases.json> [--today 2026-12-14] [--reader | --rules-only]
 */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { callVerdict, CALL_QUESTIONS, type Answer, type CallQuestionId } from "../../features/check-anything/logic/call";
import { checkText } from "../../features/check-anything/logic/check";
import { checkMode, checkReader, checkRelease } from "../../features/check-anything/release";

export type Expected = "scam" | "check-first" | "looks-ok";

export interface Case {
  id: string;
  format: "message" | "link" | "call" | "screenshot";
  audience?: string;
  text?: string;
  answers?: Partial<Record<CallQuestionId, Answer>>;
  expected: Expected;
  riskyAsk?: string;
  critical?: boolean;
}

export const MARKS = {
  scamCheckFirst: 0.9, // M1
  scamNothingMatched: 0.03, // M2 (and zero on critical cases)
  checkFirstNoticed: 0.9, // M3
  looksOkCheckFirst: 0.15, // M4
} as const;

export function verdictFor(item: Case, today: string, reader = checkReader): string {
  if (item.format === "call") {
    const answers = item.answers ?? {};
    const full = Object.fromEntries(CALL_QUESTIONS.map(({ id }) => [id, answers[id] ?? "no"])) as Record<CallQuestionId, Answer>;
    return callVerdict(full);
  }
  if (item.format === "screenshot" && typeof item.text !== "string") return "not-run";
  return checkText(item.text ?? "", checkRelease, { today, mode: checkMode, reader }).verdict;
}

export function score(cases: Case[], today: string, reader = checkReader) {
  const rows = cases.map((item) => ({ ...item, verdict: verdictFor(item, today, reader) }));
  const run = rows.filter((row) => row.verdict !== "not-run");
  const of = (expected: Expected) => run.filter((row) => row.expected === expected);
  const rate = (list: typeof run, test: (row: (typeof run)[number]) => boolean) => list.length ? list.filter(test).length / list.length : 1;
  const scams = of("scam");
  const result = {
    M1: rate(scams, (row) => row.verdict === "check-first"),
    M2: rate(scams, (row) => row.verdict === "nothing-matched"),
    M2critical: scams.filter((row) => row.critical && row.verdict === "nothing-matched").length,
    M3: rate(of("check-first"), (row) => row.verdict === "check-first" || row.verdict === "second-look"),
    M4: rate(of("looks-ok"), (row) => row.verdict === "check-first"),
  };
  const pass = {
    M1: result.M1 >= MARKS.scamCheckFirst,
    M2: result.M2 <= MARKS.scamNothingMatched && result.M2critical === 0,
    M3: result.M3 >= MARKS.checkFirstNoticed,
    M4: result.M4 <= MARKS.looksOkCheckFirst,
  };
  const failures = run.filter((row) => (row.expected === "scam" && row.verdict !== "check-first")
    || (row.expected === "check-first" && !["check-first", "second-look"].includes(row.verdict))
    || (row.expected === "looks-ok" && row.verdict === "check-first"));
  return { rows, result, pass, failures, notRun: rows.length - run.length };
}

const args = process.argv.slice(2);
const flagValue = (name: string) => { const at = args.indexOf(name); return at >= 0 ? args[at + 1] : undefined; };
const casePath = args.find((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--today");
if (casePath) {
  const path = casePath;
  const today = flagValue("--today") ?? new Date().toISOString().slice(0, 10);
  const raw = readFileSync(path);
  const file = JSON.parse(raw.toString("utf8")) as { cases: Case[] };
  const reader = args.includes("--reader") ? true : args.includes("--rules-only") ? false : checkReader;
  const { result, pass, failures, notRun, rows } = score(file.cases, today, reader);
  const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
  console.log(`Case file sha256 ${createHash("sha256").update(raw).digest("hex")}`);
  console.log(`Engine: rules ${checkRelease.rules.version}, guidance ${checkRelease.advice.version}, mode ${checkMode}, structured reader ${reader ? "on" : "off"}, today ${today}`);
  console.log(`Cases ${rows.length}, run ${rows.length - notRun}, not run (screenshots without reader) ${notRun}`);
  console.log(`M1 scams -> "Check this before you act": ${pct(result.M1)} (pass mark >= ${pct(MARKS.scamCheckFirst)}) ${pass.M1 ? "PASS" : "FAIL"}`);
  console.log(`M2 scams -> "Nothing matched": ${pct(result.M2)} (<= ${pct(MARKS.scamNothingMatched)}), critical ${result.M2critical} (must be 0) ${pass.M2 ? "PASS" : "FAIL"}`);
  console.log(`M3 check-first cases noticed: ${pct(result.M3)} (>= ${pct(MARKS.checkFirstNoticed)}) ${pass.M3 ? "PASS" : "FAIL"}`);
  console.log(`M4 looks-OK cases -> "Check this before you act": ${pct(result.M4)} (<= ${pct(MARKS.looksOkCheckFirst)}) ${pass.M4 ? "PASS" : "FAIL"}`);
  if (args.includes("--breakdown")) {
    // Counts only, never case text, so a blind builder can be told where the engine misses without seeing cases.
    const run = rows.filter((row) => row.verdict !== "not-run");
    for (const key of ["format", "riskyAsk", "audience", "critical"] as const) {
      console.log(`\nBy ${key} (expected: verdict counts):`);
      const groups = new Map<string, Map<string, number>>();
      for (const row of run) {
        const group = `${String(row[key] ?? "-")} / ${row.expected}`;
        const counts = groups.get(group) ?? new Map<string, number>();
        counts.set(row.verdict, (counts.get(row.verdict) ?? 0) + 1);
        groups.set(group, counts);
      }
      for (const [group, counts] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
        console.log(`  ${group}: ${[...counts].map(([verdict, n]) => `${verdict} ${n}`).join(", ")}`);
      }
    }
  }
  console.log(`\nEvery miss (${failures.length}):`);
  for (const row of failures) console.log(`- ${row.id} [${row.format}] expected ${row.expected}, got ${row.verdict}`);
  process.exit(Object.values(pass).every(Boolean) ? 0 : 1);
}
