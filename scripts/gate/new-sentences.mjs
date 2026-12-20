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
import { readFileSync, readdirSync, existsSync } from "node:fs";
import matter from "gray-matter";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { visibleText } from "./rendered-claims.mjs";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..");
export const COPY = /^content\/(?:guides|platforms|playbooks|currency)\/[^/]+\.mdx$|^content\/research\/digests\/[^/]+\.json$/;
// Frontmatter fields that render as copy. The rest (slugs, dates, tags, source titles) are data.
const FRONTMATTER_COPY = ["title", "summary"];
// Digest fields that hold identifiers or dates rather than copy.
const DIGEST_DATA = new Set(["id", "slug", "sourceId", "sources", "url", "kind", "date", "published", "updated", "reviewBy",
  "lastReviewed", "status", "certainty", "shelf", "order", "topics", "ages", "next", "checkedOn", "recheckStarted", "on", "claims", "alsoSources", "href", "territory"]);

export const normalise = (text) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"').replace(/\s+/g, " ").replace(/ ([.,;:!?)])/g, "$1").trim().toLowerCase();

/** Split one block of visible text into sentences. Every sentence counts, however short: "Call 999." is copy. */
export function sentencesOf(block) {
  const parts = block.split(/(?<=[.!?:])\s+(?=["'“‘(]?[A-Z0-9£])/).map((s) => s.trim());
  // A step number ("1. Sit down together") belongs to the words after it.
  const merged = [];
  for (const part of parts) {
    if (merged.length && /^\d+\.$/.test(merged.at(-1))) merged[merged.length - 1] += ` ${part}`;
    else merged.push(part);
  }
  return merged.filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/** Copy blocks of an MDX file, each tagged with the field it renders in. Frontmatter uses the pages' own parser. */
function mdxBlocks(text) {
  const blocks = [];
  const { data, content } = matter(text);
  for (const field of FRONTMATTER_COPY) if (typeof data[field] === "string") blocks.push({ field, text: data[field] });
  let fenced = false;
  for (const raw of content.split("\n")) {
    if (/^\s*```/.test(raw)) { fenced = !fenced; continue; }
    if (fenced || /^\s*(?:import|export)\s/.test(raw) || /^\s*\|?\s*:?-{3}/.test(raw)) continue;
    const field = /^\s*#{1,6}\s/.test(raw) ? "heading" : /^\s*>/.test(raw) ? "quote" : /^\s*(?:[-*+]|\d+\.)\s/.test(raw) ? "list"
      : /^\s*\|/.test(raw) ? "cell" : "body";
    const line = raw.replace(/<!--[\s\S]*?-->/g, "").replace(/^\s*(?:#{1,6}\s+|>\s*|[-*+]\s+|\d+\.\s+)/, "");
    const cells = field === "cell" ? line.split("|") : [line];
    for (const cell of cells) if (cell.trim()) blocks.push({ field, text: visibleText(cell).trim() });
  }
  return blocks;
}

function jsonBlocks(text) {
  const blocks = [];
  const walk = (value, key) => {
    if (typeof value === "string") { if (!DIGEST_DATA.has(key) && !/^https?:\/\//.test(value)) blocks.push({ field: key || "text", text: value }); }
    else if (Array.isArray(value)) for (const v of value) walk(v, key);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, k);
  };
  walk(JSON.parse(text), "");
  return blocks;
}

/** Every visible sentence in a copy file, in order, duplicates kept, with the field it renders in. */
export function extractOccurrences(file, text) {
  if (!text) return [];
  return (file.endsWith(".json") ? jsonBlocks(text) : mdxBlocks(text))
    .flatMap(({ field, text: block }) => sentencesOf(block).map((sentence) => ({ field, sentence })));
}

/** Every visible sentence in a copy file, in order, duplicates kept. */
export function extractSentences(file, text) {
  return extractOccurrences(file, text).map((o) => o.sentence);
}

/**
 * The public routes a field of a copy file renders on. A guide's summary also shows on the /apps page that opens
 * that guide, and a platform's title and summary on its /apps page. Research and dormant files have no route yet:
 * they stay off the launch list.
 */
export function routesFor(file, field, appsForGuide = guideApps()) {
  const m = /^content\/(guides|platforms|playbooks)\/([^/]+)\.mdx$/.exec(file);
  if (!m) return [];
  const [, kind, slug] = m;
  if (kind === "guides") return ["/guides/" + slug, ...(field === "summary" ? (appsForGuide.get(slug) ?? []).map((p) => "/apps/" + p) : [])];
  if (kind === "platforms") return ["/library/platforms/" + slug, ...(field === "summary" || field === "title" ? ["/apps/" + slug] : [])];
  return ["/library/playbooks/" + slug];
}

/** Which /apps pages show each guide's summary: the same choice as guideForPlatform in lib/guides.ts. */
export function guideApps(root = ROOT) {
  const dir = (d) => { try { return readdirSync(join(root, d)).filter((f) => f.endsWith(".mdx")); } catch { return []; } };
  const guides = dir("content/guides").map((f) => ({ slug: f.slice(0, -4), ...matter(readFileSync(join(root, "content/guides", f), "utf8")).data }))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const map = new Map();
  for (const p of dir("content/platforms").map((f) => f.slice(0, -4))) {
    const matches = guides.filter((g) => (g.platforms ?? []).includes(p));
    const g = matches.find((x) => x.kind !== "Scam guide") ?? matches[0];
    if (g) map.set(g.slug, [...(map.get(g.slug) ?? []), p]);
  }
  return map;
}

/**
 * True when a live register entry for this file holds the sentence as one of its own whole sentences and lists
 * every route it renders on. "Allow all purchases." is not covered by "Never allow all purchases."
 */
function covered(sentence, file, routes, claims) {
  const want = normalise(sentence);
  return claims.some((c) => c.status !== "withdrawn" && c.sources?.includes(file)
    && routes.every((r) => c.surfaces?.includes(r))
    && sentencesOf(visibleText(c.wording)).some((s) => normalise(s) === want));
}

const key = (o) => `${o.field}\u0000${normalise(o.sentence)}`;

/** New, moved or edited sentences in a file that no register entry for that file and route covers. */
export function uncoveredOccurrences(file, baseText, candidateText, claims, appsForGuide = guideApps()) {
  const before = new Map();
  for (const o of extractOccurrences(file, baseText)) before.set(key(o), (before.get(key(o)) ?? 0) + 1);
  const problems = [];
  for (const o of extractOccurrences(file, candidateText)) {
    const k = key(o);
    if (before.get(k)) { before.set(k, before.get(k) - 1); continue; }
    const routes = routesFor(file, o.field, appsForGuide);
    if (!covered(o.sentence, file, routes, claims)) problems.push({ file, ...o, routes });
  }
  return problems;
}

export function uncoveredSentences(file, baseText, candidateText, claims, appsForGuide) {
  return uncoveredOccurrences(file, baseText, candidateText, claims, appsForGuide).map((o) => o.sentence);
}

/** Every sentence in the file that no register entry covers: reported with its field and routes, never approved. */
export function legacyOccurrences(file, candidateText, claims, appsForGuide = guideApps()) {
  return extractOccurrences(file, candidateText)
    .map((o) => ({ file, ...o, routes: routesFor(file, o.field, appsForGuide) }))
    .filter((o) => !covered(o.sentence, file, o.routes, claims));
}

export function legacyOmissions(file, candidateText, claims, appsForGuide) {
  return legacyOccurrences(file, candidateText, claims, appsForGuide).map((o) => o.sentence);
}

const line = (o) => `${o.file} [${o.field}${o.routes.length ? " on " + o.routes.join(", ") : ""}] "${o.sentence}"`;

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" });
function showAt(ref, file) {
  try { return git("show", `${ref}:${file}`); } catch { return ""; }
}

function main() {
  const { values } = parseArgs({ options: { base: { type: "string" }, list: { type: "boolean" }, strict: { type: "boolean" } } });
  if (!values.base) throw new Error("Pass --base <git ref> (the branch the change will merge into).");
  const base = git("merge-base", values.base, "HEAD").trim();
  const files = git("diff", "--name-only", "--diff-filter=AMR", base).split("\n").filter((f) => COPY.test(f));
  const { claims } = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
  const apps = guideApps();
  const problems = [];
  const legacy = [];
  for (const file of files) {
    const path = join(ROOT, file);
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    const fresh = uncoveredOccurrences(file, showAt(base, file), text, claims, apps);
    problems.push(...fresh);
    const all = legacyOccurrences(file, text, claims, apps);
    const old = all.length - fresh.length;
    if (old > 0) legacy.push(...all.filter((o) => !fresh.some((f) => f.field === o.field && f.sentence === o.sentence)));
  }
  // The occurrence list is the evidence: every unregistered sentence in a changed file, with its field and route.
  if (values.list || legacy.length) for (const o of legacy) console.log(`  · legacy, not approved: ${line(o)}`);
  if (problems.length || (values.strict && legacy.length)) {
    const all = [...problems, ...(values.strict ? legacy : [])];
    console.error(`New-sentence gate FAILED (${all.length}):\n${all.map((o) => `  ✖ unregistered: ${line(o)}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log(`✓ Every new sentence in ${files.length} changed copy file(s) is registered for its routes. ${legacy.length} legacy sentence(s) in changed files still to register.`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
