#!/usr/bin/env node
/**
 * FIN-QS-3 glossary lint (master plan rev 3.2, 7A.3 gate 2). Flags banned synonyms from
 * docs/standards/GLOSSARY.md in shipped copy, so a parent never meets two words for one idea.
 *
 * Ratchet: glossary-lint.baseline.json records today's count per file and term. A file may go down,
 * never up, and a new file starts at zero. `--write-baseline` rewrites the baseline (use only when a
 * sweep has reduced counts, or the coordinator approves a new term). Exit 1 on any increase.
 */
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from "node:fs";
import { join, dirname, extname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["app", "components", "features", "content"];
const EXTS = new Set([".ts", ".tsx", ".md", ".mdx", ".json"]);
const SKIP_DIRS = new Set(["node_modules", "fixtures", "__tests__"]);
const BASELINE = join(ROOT, "glossary-lint.baseline.json");

/** Banned synonym → the glossary term to use. Phrase-level only, to keep false positives low. */
export const TERMS = [
  { banned: /\bsetup check\b/gi, use: "set-up check" },
  { banned: /\bscam (?:detector|scanner)\b/gi, use: "scam check" },
  { banned: /\bfraud check(?:er)?\b/gi, use: "scam check" },
  { banned: /\bdevice scan\b/gi, use: "set-up check" },
  { banned: /\bdemo (?:family|household)\b/gi, use: "sample household" },
  { banned: /\b(?:example|test) family\b/gi, use: "sample household" },
  { banned: /\ball clear\b/gi, use: "\"We couldn't find a known problem with this.\"" },
  { banned: /\bverified on\b/gi, use: "last checked" },
  { banned: /\bour help team\b/gi, use: "official help" },
  { banned: /\bfamily account\b/gi, use: "household" },
  { banned: /\bbroken home\b/gi, use: "two homes" },
  { banned: /\bthe elderly\b/gi, use: "older relatives" },
];

function walk(dir, out) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return;
  for (const entry of readdirSync(abs)) {
    if (SKIP_DIRS.has(entry)) continue;
    const rel = join(dir, entry);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (EXTS.has(extname(entry))) out.push(rel);
  }
}

/** @returns {Record<string, Record<string, number>>} file → term → count */
export function countAll(root = ROOT) {
  const files = [];
  for (const d of SCAN_DIRS) walk(d, files);
  /** @type {Record<string, Record<string, number>>} */
  const counts = {};
  for (const file of files.sort()) {
    const text = readFileSync(join(root, file), "utf8");
    for (const { banned, use } of TERMS) {
      const n = [...text.matchAll(banned)].length;
      if (n) (counts[file.split("\\").join("/")] ??= {})[`${banned.source} -> ${use}`] = n;
    }
  }
  return counts;
}

/** Increases over the baseline, as readable lines. */
export function regressions(counts, baseline) {
  const out = [];
  for (const [file, terms] of Object.entries(counts)) {
    for (const [term, n] of Object.entries(terms)) {
      const allowed = baseline[file]?.[term] ?? 0;
      if (n > allowed) out.push(`${file}: ${term} (${n}, baseline ${allowed})`);
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const counts = countAll();
  if (process.argv.includes("--write-baseline")) {
    writeFileSync(BASELINE, `${JSON.stringify(counts, null, 2)}\n`);
    console.log(`Glossary baseline written: ${Object.keys(counts).length} files.`);
  } else {
    const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};
    const bad = regressions(counts, baseline);
    const total = Object.values(counts).reduce((n, t) => n + Object.values(t).reduce((a, b) => a + b, 0), 0);
    if (bad.length) {
      console.error(`Glossary lint FAILED (see docs/standards/GLOSSARY.md):\n${bad.map((l) => `  ✖ ${l}`).join("\n")}`);
      process.exitCode = 1;
    } else console.log(`✓ Glossary lint passed: ${total} baselined use(s) left to sweep, none added.`);
  }
}
