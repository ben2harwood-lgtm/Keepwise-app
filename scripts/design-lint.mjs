#!/usr/bin/env node
/**
 * Design lint (Liquid Glass design system, docs/design/DESIGN-SYSTEM.md).
 *
 * Every colour must come from a token in app/tokens.css. This script finds raw
 * colours (hex, rgb(), rgba(), hsl(), hsla()) in app/, components/ and
 * features/ stylesheets and source files.
 *
 * Modes:
 *   node scripts/design-lint.mjs            report every raw colour, exit 0
 *   node scripts/design-lint.mjs --ratchet  fail if any file has MORE raw
 *                                           colours than design-lint.baseline.json
 *                                           records (wired into prebuild)
 *   node scripts/design-lint.mjs --strict   fail on any raw colour at all
 *   node scripts/design-lint.mjs --write-baseline
 *                                           record today's counts (only lower them)
 *
 * Exempt: app/tokens.css (where colours are defined), `@media print` blocks
 * (print must be pure black on white), and the files listed under "exempt" in
 * design-lint.baseline.json with a reason (for example QR codes, which must be
 * black and white to scan).
 */
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SCAN_DIRS = ["app", "components", "features"];
const EXTS = new Set([".css", ".ts", ".tsx"]);
const TOKENS_FILE = join("app", "tokens.css");
const BASELINE = join(ROOT, "design-lint.baseline.json");

// A hex colour not inside a URL fragment or word (e.g. "#1111-for-families").
const HEX = /(?<![\w/&#-])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-])/g;
const FUNC = /\b(?:rgba?|hsla?)\(\s*[\d.]/g;

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return;
  for (const entry of readdirSync(abs)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const rel = join(dir, entry);
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (EXTS.has(extname(entry)) && !entry.endsWith(".test.ts") && !entry.endsWith(".test.tsx")) out.push(rel);
  }
}

/** Blank out CSS comments and @media print blocks, keeping line numbers. */
function maskCss(text) {
  let out = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const re = /@media\s+print\b[^{]*\{/g;
  let m;
  while ((m = re.exec(out))) {
    let depth = 1;
    let i = m.index + m[0].length;
    while (i < out.length && depth > 0) {
      if (out[i] === "{") depth++;
      else if (out[i] === "}") depth--;
      i++;
    }
    const block = out.slice(m.index, i).replace(/[^\n]/g, " ");
    out = out.slice(0, m.index) + block + out.slice(i);
  }
  return out;
}

/** Blank out JS/TS comments, keeping line numbers. */
function maskTs(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`])\/\/.*$/gm, (m, p) => p + " ".repeat(m.length - p.length));
}

const baseline = existsSync(BASELINE)
  ? JSON.parse(readFileSync(BASELINE, "utf8"))
  : { exempt: {}, counts: {} };

const files = [];
for (const d of SCAN_DIRS) walk(d, files);

/** @type {Record<string, {line:number, match:string}[]>} */
const found = {};
for (const rel of files.sort()) {
  const key = rel.split("\\").join("/");
  if (key === TOKENS_FILE.split("\\").join("/") || baseline.exempt[key]) continue;
  const raw = readFileSync(join(ROOT, rel), "utf8");
  const text = extname(rel) === ".css" ? maskCss(raw) : maskTs(raw);
  const hits = [];
  text.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(HEX)) hits.push({ line: i + 1, match: m[0] });
    for (const m of line.matchAll(FUNC)) hits.push({ line: i + 1, match: m[0].replace(/\s*[\d.]$/, ")") });
  });
  if (hits.length) found[key] = hits;
}

const args = new Set(process.argv.slice(2));
const total = Object.values(found).reduce((n, h) => n + h.length, 0);

if (args.has("--write-baseline")) {
  // The baseline may only go down: a file may never gain allowed raw colours.
  if (existsSync(BASELINE)) {
    const grew = Object.entries(found).filter(([f, h]) => h.length > (baseline.counts[f] ?? 0));
    if (grew.length) {
      console.error("design-lint: not writing the baseline, because these files have more raw colours than it allows:");
      for (const [f, h] of grew) console.error(`  ${f} (${h.length}, baseline ${baseline.counts[f] ?? 0})`);
      console.error("Move those colours onto tokens from app/tokens.css first.");
      process.exit(1);
    }
  }
  const counts = Object.fromEntries(Object.entries(found).map(([f, h]) => [f, h.length]));
  writeFileSync(BASELINE, JSON.stringify({ ...baseline, counts }, null, 2) + "\n");
  console.log(`design-lint: baseline written, ${total} raw colours in ${Object.keys(counts).length} files.`);
  process.exit(0);
}

if (args.has("--ratchet")) {
  const over = Object.entries(found).filter(([f, h]) => h.length > (baseline.counts[f] ?? 0));
  if (over.length) {
    console.error("design-lint: raw colours added. Use a token from app/tokens.css instead:");
    for (const [f, h] of over) {
      console.error(`  ${f} (${h.length}, baseline ${baseline.counts[f] ?? 0})`);
      for (const x of h) console.error(`    ${f}:${x.line}  ${x.match}`);
    }
    process.exit(1);
  }
  console.log(`design-lint: ok (${total} known raw colours left to move onto tokens).`);
  process.exit(0);
}

for (const [f, h] of Object.entries(found)) {
  for (const x of h) console.log(`${f}:${x.line}  ${x.match}`);
}
console.log(`design-lint: ${total} raw colours in ${Object.keys(found).length} files.`);
process.exit(args.has("--strict") && total > 0 ? 1 : 0);
