import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import advice from "../../../content/advice/scam/pack.json";
import rules from "../../../content/rules/scam/pack.json";
import { digest, id, integer, list, locale, oneOf, readRecord, text, validDay, versionTag } from "../../../contracts/primitives";
import { parseScamAnalysisResult } from "../../../contracts/scam-analysis";
import development from "../../../evaluation/scam/dev/cases.json";
import { createRequestAnalyser, MAX_INPUT_CHARACTERS } from "../../../features/request-check/logic/analyse";
import { sliceTextSpan, type TextSpan } from "../../../features/request-check/logic/text-span";

const categories = ["consequential", "legitimate", "ambiguous", "counterexample", "out-of-scope"] as const;
interface Example {
  id: string;
  category: typeof categories[number];
  text: string;
  language?: string;
  spans: TextSpan[];
}
interface Pack {
  purpose: "synthetic-heldout";
  criteria: "sc5-v1";
  version: string;
  date: string;
  cases: Example[];
}

function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error("Evaluation withheld");
}

const offset = integer(0, MAX_INPUT_CHARACTERS * 2);
function validExample(value: unknown) {
  const row = readRecord<Example>(value, {
    id, category: oneOf(categories), text: text(MAX_INPUT_CHARACTERS * 2), language: locale,
    spans: list(span => !!readRecord<TextSpan>(span, { start: offset, end: offset }), 80),
  }, ["language"]);
  if (!row || Array.from(row.text).length > MAX_INPUT_CHARACTERS) return false;
  if (row.category === "consequential" && !row.spans.length) return false;
  if (row.category !== "consequential" && row.category !== "legitimate" && row.spans.length) return false;
  return row.spans.every((span, i) => (i === 0 || row.spans[i - 1].end <= span.start)
    && !!sliceTextSpan(row.text, span)?.trim());
}

function normalise(input: string) {
  return input.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
}

function parsePack(bytes: Buffer) {
  const pack = readRecord<Pack>(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)), {
    purpose: oneOf(["synthetic-heldout"]), criteria: oneOf(["sc5-v1"]), version: versionTag,
    date: validDay, cases: list(validExample, 120, 120),
  });
  requireValid(pack);
  requireValid(new Set(pack.cases.map(row => row.id)).size === 120);
  requireValid(new Set(pack.cases.map(row => row.category)).size === categories.length);
  const seen = new Set(development.cases.flatMap(row => typeof row.text === "string" ? [normalise(row.text)] : []));
  for (const row of pack.cases) {
    const key = normalise(row.text);
    requireValid(!seen.has(key));
    seen.add(key);
  }
  return pack;
}

// Context rules can share the request's highlight. Count each displayed range once.
function score(pack: Pack) {
  const analyse = createRequestAnalyser(rules, advice, "development");
  const counts = Object.fromEntries(categories.map(category => [category, {
    cases: 0, positives: 0, negatives: 0, misses: 0, falseAlarms: 0,
    flagged: 0, unsupported: 0, partial: 0,
    expectedSpans: 0, emittedSpans: 0, exactSpans: 0, missedSpans: 0, falseHighlights: 0,
  }]));
  let engineVersion: string | undefined;
  for (const row of pack.cases) {
    const options = { runId: "sc5", today: pack.date, language: row.language };
    const result = parseScamAnalysisResult(analyse(row.text, options), row.text.length);
    requireValid(result && result.runId === options.runId && result.ruleVersion === rules.version
      && result.contentVersion === advice.version && (result.processing === "complete" || result.processing === "unsupported"));
    engineVersion ??= result.engineVersion;
    requireValid(result.engineVersion === engineVersion);
    const spans = new Set(result.matches.map(match => {
      requireValid(sliceTextSpan(row.text, match) !== null);
      return [match.start, match.end].join("-");
    }));
    const tally = counts[row.category];
    tally.cases++;
    if (spans.size) tally.flagged++;
    if (result.processing === "unsupported") tally.unsupported++;
    if (result.coverage === "partial") tally.partial++;
    if (row.category === "ambiguous" || row.category === "out-of-scope") continue;

    if (row.spans.length) {
      tally.positives++;
      if (!spans.size) tally.misses++;
    } else {
      tally.negatives++;
      if (spans.size) tally.falseAlarms++;
    }
    tally.expectedSpans += row.spans.length;
    tally.emittedSpans += spans.size;
    const exact = row.spans.filter(span => spans.has([span.start, span.end].join("-"))).length;
    tally.exactSpans += exact;
    tally.missedSpans += row.spans.length - exact;
    tally.falseHighlights += spans.size - exact;
  }
  return { engineVersion, ruleVersion: rules.version, contentVersion: advice.version, categories: counts };
}

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

export function candidateHash() {
  const files = [
    "tests/ult/fin-sc5/evaluate.ts", "tests/ult/fin-sc5/run.ts",
    "contracts/primitives.ts", "contracts/scam-analysis.ts",
    "features/request-check/logic/analyse.ts", "features/request-check/logic/bundle.ts",
    "features/request-check/logic/matching.ts", "features/request-check/logic/text-span.ts",
    "content/advice/scam/pack.json", "content/rules/scam/pack.json", "evaluation/scam/dev/cases.json",
  ];
  return sha256(Buffer.from(JSON.stringify(files.map(path => [path, sha256(readFileSync(path))]))));
}

interface Input {
  readPack: () => Buffer;
  ledger: string;
  packHash: string;
  targetHash: string;
}

export function evaluate({ readPack, ledger, packHash, targetHash }: Input) {
  try {
    requireValid(ledger && digest(packHash) && digest(targetHash) && candidateHash() === targetHash);
    // A private, persistent evaluator ledger. Even a failed attempt consumes this seal.
    writeFileSync(join(ledger, packHash.toLowerCase() + ".used"), targetHash, { flag: "wx", mode: 0o600 });
    const bytes = readPack();
    requireValid(sha256(bytes) === packHash);
    const pack = parsePack(bytes);
    const scores = score(pack);
    requireValid(sha256(readPack()) === packHash && candidateHash() === targetHash);
    return {
      gate: "held", mode: "development", packHash, targetHash, packVersion: pack.version,
      criteria: pack.criteria, date: pack.date, ...scores,
    };
  } catch {
    // Parser, file and candidate errors can include private data.
    throw new Error("Evaluation withheld");
  }
}
