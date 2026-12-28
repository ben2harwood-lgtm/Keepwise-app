#!/usr/bin/env node
/**
 * CI / prebuild content-lint runner (spec §10.3).
 * Walks the app source for user-facing copy and fails the build (exit 1) on any
 * non-negated, non-allow-listed banned phrase, printing file:line + phrase + the
 * sentence. Wired into `prebuild` (so `next build` fails) and the CI workflow.
 *
 * Scope: the rendered copy lives in the TSX pages/components and the quiz data,
 * plus any seeded MDX under content/. We lint those. (The raw strategy/content
 * markdown 00–39 is source material, not shipped by the app, and was already
 * verified by the build-plan audit `22`.)
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { trustViolations } from "./trust-lint.mjs";
import { lintText } from "../lib/content-lint.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const SCAN_DIRS = ["app", "components", "features", "content"];
const SCAN_FILES = ["lib/quiz-data.ts", "lib/offer.ts"];
const EXTS = new Set([".ts", ".tsx", ".md", ".mdx", ".json"]);
// brand.css is copied verbatim from the canonical design and is not prose copy.
const SKIP = new Set(["brand.css"]);

const allow = JSON.parse(
  readFileSync(join(ROOT, "content-lint.allow.json"), "utf8"),
).allow;

/** @param {string} dir @param {string[]} out */
function walk(dir, out) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return;
  for (const entry of readdirSync(abs)) {
    const rel = join(dir, entry);
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (rel.startsWith("components/trust/") || (EXTS.has(extname(entry)) && !SKIP.has(entry)))
      out.push(rel);
  }
}

function lintJson(text, filePath) {
  // Each value is its own copy block. One field's disclaimer must not
  // suppress a claim in the next field. Decode JSON escapes before checking.
  JSON.parse(text);
  return Array.from(text.matchAll(/"(?:[^"\\]|\\.)*"/g)).flatMap((token) => {
    if (/^\s*:/.test(text.slice(token.index + token[0].length))) return [];
    const violations = lintText(JSON.parse(token[0]), { filePath, allow });
    if (!violations.length) return [];
    // Work out the line only for a fault. Doing it for every value took over
    // ten minutes once the claims register reached several megabytes.
    const line = text.slice(0, token.index).split("\n").length;
    return violations.map((violation) => ({ ...violation, line }));
  });
}

const files = [];
for (const d of SCAN_DIRS) walk(d, files);
for (const f of SCAN_FILES) if (existsSync(join(ROOT, f))) files.push(f);

let total = 0;
for (const file of files) {
  const text = readFileSync(join(ROOT, file), "utf8");
  if (/^(?:components\/trust|content\/trust|app\/(?:about|trust))\//.test(file)) {
    for (const message of trustViolations(file, text)) {
      console.error(`✖ ${file}  ${message}`);
      total++;
    }
    if (!EXTS.has(extname(file))) continue;
  }
  let violations;
  try {
    violations = extname(file) === ".json" ? lintJson(text, file) : lintText(text, { filePath: file, allow });
  } catch {
    console.error(`Invalid JSON: ${file}`);
    process.exitCode = 1;
    continue;
  }
  for (const v of violations) {
    total++;
    console.error(
      `✖ ${file}:${v.line}  [${v.pattern}]  "${v.match}"\n    in: ${v.sentence}`,
    );
  }
}

if (total > 0) {
  console.error(
    `\nContent lint FAILED: ${total} banned-phrase violation(s) in ${files.length} files scanned.`,
  );
  console.error(
    "Fix the copy, or — only for a legitimate negated disclaimer the checker can't reach — add a justified entry to content-lint.allow.json.",
  );
  process.exit(1);
}

if (!process.exitCode) {
  console.log(`✓ Content lint passed: 0 violations across ${files.length} files (negation-aware, allow-list applied).`);
}
