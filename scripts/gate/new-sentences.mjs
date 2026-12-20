#!/usr/bin/env node
/**
 * New-sentence gate (Ben's rule: every public sentence is in the claims register).
 *
 * Compares each changed copy file with the trusted merge base, using the same text extraction on both sides, and
 * fails when a new, moved or edited sentence is not covered by register wording that lists that file. Duplicate
 * sentences are counted, so a second copy of a registered sentence still needs its file listed. Coverage here means
 * "registered"; whether the wording may go live is the release decision, which the rendered-claims check makes
 * (pending wording fails there on every page, changed or not). Unchanged legacy sentences that were never registered
 * are reported separately, by file, and never treated as approved.
 *
 *   node scripts/gate/new-sentences.mjs --base <git ref>
 */
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { visibleText } from "./rendered-claims.mjs";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
export const COPY = /^content\/(?:guides|platforms|playbooks|currency)\/[^/]+\.mdx$|^content\/research\/digests\/[^/]+\.json$/;
// Frontmatter fields that render as copy. The rest (slugs, dates, tags, source titles) are data.
const FRONTMATTER_COPY = new Set(["title", "summary"]);
// Digest fields that hold identifiers or dates rather than copy.
const DIGEST_DATA = new Set(["id", "slug", "sourceId", "sources", "url", "kind", "date", "published", "updated", "reviewBy",
  "lastReviewed", "status", "certainty", "shelf", "order", "topics", "ages", "next"]);
const MIN_WORDS = 3;

export const normalise = (text) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"').replace(/\s+/g, " ").replace(/ ([.,;:!?)])/g, "$1").trim().toLowerCase();

/** Split one block of visible text into sentences. */
export function sentencesOf(block) {
  return block.split(/(?<=[.!?:])\s+(?=["'“‘(]?[A-Z0-9£])/)
    .map((s) => s.trim())
    .filter((s) => s.split(/\s+/).length >= MIN_WORDS);
}

function mdxBlocks(text) {
  const blocks = [];
  let body = text;
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (fm) {
    body = text.slice(fm[0].length);
    for (const line of fm[1].split("\n")) {
      const m = /^([A-Za-z]+):\s*"(.*)"\s*$/.exec(line);
      if (m && FRONTMATTER_COPY.has(m[1])) blocks.push(m[2].replace(/\\"/g, '"'));
    }
  }
  let fenced = false;
  for (const raw of body.split("\n")) {
    if (/^\s*```/.test(raw)) { fenced = !fenced; continue; }
    if (fenced || /^\s*(?:import|export)\s/.test(raw) || /^\s*\|\s*-{3}/.test(raw)) continue;
    const line = raw.replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+\.\s+)/, "");
    const cells = line.includes("|") && /^\s*\|/.test(raw) ? line.split("|") : [line];
    for (const cell of cells) if (cell.trim()) blocks.push(visibleText(cell).trim());
  }
  return blocks;
}

function jsonBlocks(text) {
  const blocks = [];
  const walk = (value, key) => {
    if (typeof value === "string") { if (!DIGEST_DATA.has(key) && !/^https?:\/\//.test(value)) blocks.push(value); }
    else if (Array.isArray(value)) for (const v of value) walk(v, key);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, k);
  };
  walk(JSON.parse(text), "");
  return blocks;
}

/** Every visible sentence in a copy file, in order, duplicates kept. */
export function extractSentences(file, text) {
  if (!text) return [];
  return (file.endsWith(".json") ? jsonBlocks(text) : mdxBlocks(text)).flatMap(sentencesOf);
}

function covered(sentence, file, claims) {
  const want = normalise(sentence);
  return claims.some((c) => c.status !== "withdrawn" && c.sources?.includes(file) && normalise(visibleText(c.wording)).includes(want));
}

/** New or edited sentences in a file that no register entry for that file covers. */
export function uncoveredSentences(file, baseText, candidateText, claims) {
  const before = new Map();
  for (const s of extractSentences(file, baseText)) before.set(normalise(s), (before.get(normalise(s)) ?? 0) + 1);
  const problems = [];
  for (const s of extractSentences(file, candidateText)) {
    const key = normalise(s);
    if (before.get(key)) { before.set(key, before.get(key) - 1); continue; }
    if (!covered(s, file, claims)) problems.push(s);
  }
  return problems;
}

/** Unchanged sentences that were never registered: reported, never approved. */
export function legacyOmissions(file, candidateText, claims) {
  return extractSentences(file, candidateText).filter((s) => !covered(s, file, claims));
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
function showAt(ref, file) {
  try { return git("show", `${ref}:${file}`); } catch { return ""; }
}

function main() {
  const { values } = parseArgs({ options: { base: { type: "string" } } });
  if (!values.base) throw new Error("Pass --base <git ref> (the branch the change will merge into).");
  const base = git("merge-base", values.base, "HEAD").trim();
  const files = git("diff", "--name-only", "--diff-filter=AMR", base).split("\n").filter((f) => COPY.test(f));
  const { claims } = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
  const problems = [];
  let legacy = 0;
  for (const file of files) {
    const path = join(ROOT, file);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    for (const s of uncoveredSentences(file, showAt(base, file), text, claims)) problems.push(`${file}: unregistered new sentence "${s}"`);
    const old = legacyOmissions(file, text, claims).length - problems.filter((p) => p.startsWith(`${file}:`)).length;
    if (old > 0) { legacy += old; console.log(`  · ${file}: ${old} unchanged sentence(s) not yet registered (legacy, not approved)`); }
  }
  if (problems.length) {
    console.error(`New-sentence gate FAILED (${problems.length}):\n${problems.map((p) => `  ✖ ${p}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ Every new sentence in ${files.length} changed copy file(s) is registered. ${legacy} legacy sentence(s) still to register.`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
