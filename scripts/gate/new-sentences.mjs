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
import { visibleText } from "./visible-text.mjs";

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
 * The routes a field of a copy file renders on, derived from the pages that actually read it (Astra round 5, B8):
 *
 * - guide title: its page, the /guides catalogue, /trust/freshness, /trust/report, its topic area, any evidence card
 *   that lists it under "used in", /first-phone for the two first-phone guides, and the member change pages
 *   (/library/whats-changing shows the next check due, /library/whats-changed the next due and recent checks);
 * - guide summary: its page, the /guides catalogue, the /apps pages that open it, and /first-phone likewise;
 * - platform title and summary: its library page, its /apps page, the platform index (/library and /library/platforms)
 *   and the member age pages for each of its reader ages;
 * - playbook title and summary: its page, /library and the member age pages for each of its ages.
 *
 * Body text renders only on the page itself. Currency and research digests are outside the launch boundary: no
 * launch route reads them, so they have no routes here, and tests/gate/new-sentences.test.ts fails if a launch page
 * starts reading them. The /research routes do read draft digests in preview builds; each draft answer is marked
 * "Draft. Awaiting editorial approval." and /research stays off the launch list until every field is approved.
 */
/** @param {Map<string, string[]> | { apps?: Map<string, string[]>, meta?: Map<string, { area: string | null, ageBands: string[] }>, evidence?: Map<string, string[]> }} [consumers] */
export function routesFor(file, field, consumers = guideConsumers()) {
  const m = /^content\/(guides|platforms|playbooks)\/([^/]+)\.mdx$/.exec(file);
  if (!m) return [];
  const c = consumers instanceof Map ? { apps: consumers } : consumers;
  const [, kind, slug] = m;
  const meta = c.meta?.get(file) ?? {};
  const ages = (meta.ageBands ?? []).map((b) => "/library/age/" + b);
  const card = field === "title" || field === "summary";
  if (kind === "guides") {
    const firstPhone = /^first-(iphone|android)$/.test(slug) && card ? ["/first-phone"] : [];
    if (field === "title") return ["/guides/" + slug, "/guides", "/trust/freshness", "/trust/report",
      ...(meta.area ? ["/topics/" + meta.area] : []), ...(c.evidence?.get(slug) ?? []).map((e) => "/trust/evidence/" + e), ...firstPhone,
      "/library/whats-changing", "/library/whats-changed"];
    if (field === "summary") return ["/guides/" + slug, "/guides", ...(c.apps?.get(slug) ?? []).map((p) => "/apps/" + p), ...firstPhone];
    return ["/guides/" + slug];
  }
  if (kind === "platforms") return ["/library/platforms/" + slug, ...(card ? ["/apps/" + slug, "/library", "/library/platforms", ...ages] : [])];
  return ["/library/playbooks/" + slug, ...(card ? ["/library", ...ages] : [])];
}

/** Which /apps pages show each guide's summary: the same choice as guideForPlatform in lib/guides.ts. */
export function guideApps(root = ROOT) {
  return guideConsumers(root).apps;
}

/** Everything routesFor needs to know about who reads each copy file. */
export function guideConsumers(root = ROOT) {
  const dir = (d, ext = ".mdx") => { try { return readdirSync(join(root, d)).filter((f) => f.endsWith(ext)); } catch { return []; } };
  const meta = new Map();
  for (const kind of ["guides", "platforms", "playbooks"]) for (const f of dir("content/" + kind)) {
    const { data } = matter(readFileSync(join(root, "content", kind, f), "utf8"));
    meta.set(`content/${kind}/${f}`, { area: typeof data.area === "string" && data.area ? data.area : null, ageBands: Array.isArray(data.ageBands) ? data.ageBands : [] });
  }
  const guides = dir("content/guides").map((f) => ({ slug: f.slice(0, -4), ...matter(readFileSync(join(root, "content/guides", f), "utf8")).data }))
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const apps = new Map();
  for (const p of dir("content/platforms").map((f) => f.slice(0, -4))) {
    const matches = guides.filter((g) => (g.platforms ?? []).includes(p));
    const g = matches.find((x) => x.kind !== "Scam guide") ?? matches[0];
    if (g) apps.set(g.slug, [...(apps.get(g.slug) ?? []), p]);
  }
  const evidence = new Map();
  for (const f of dir("content/evidence", ".json")) {
    const card = JSON.parse(readFileSync(join(root, "content/evidence", f), "utf8"));
    for (const href of card.usedIn ?? []) {
      const g = /^\/guides\/([^/#?]+)$/.exec(typeof href === "string" ? href : href?.href ?? "")?.[1];
      if (g) evidence.set(g, [...(evidence.get(g) ?? []), card.slug ?? f.slice(0, -5)]);
    }
  }
  return { apps, meta, evidence };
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

/**
 * Copy files not yet registered sentence by sentence (scripts/gate/sentence-inventory.json). Every other guide,
 * platform and playbook is held to full coverage on each route it renders on, approved or not. The list may only
 * shrink: tests/gate/new-sentences.test.ts fails if a listed file is now fully registered or a new file is added.
 */
export function sentenceInventory(root = ROOT) {
  try { return new Set(JSON.parse(readFileSync(join(root, "scripts/gate/sentence-inventory.json"), "utf8")).notYetRegistered); }
  catch { return new Set(); }
}

let routeIndex;
/**
 * The copy sentences that render on a route, from every covered guide, platform and playbook, each with its file
 * and field. A step number is dropped for matching, since lists render their numbers outside the text.
 */
export function routeSentences(route) {
  if (!routeIndex) {
    routeIndex = new Map();
    const inventory = sentenceInventory();
    const consumers = guideConsumers();
    for (const kind of ["guides", "platforms", "playbooks"]) {
      let files = [];
      try { files = readdirSync(join(ROOT, "content", kind)).filter((f) => f.endsWith(".mdx")); } catch { /* no folder */ }
      for (const f of files) {
        const file = `content/${kind}/${f}`;
        if (inventory.has(file)) continue;
        for (const o of extractOccurrences(file, readFileSync(join(ROOT, file), "utf8"))) {
          for (const r of routesFor(file, o.field, consumers)) {
            if (!routeIndex.has(r)) routeIndex.set(r, []);
            routeIndex.get(r).push({ file, ...o });
          }
        }
      }
    }
  }
  return routeIndex.get(route) ?? [];
}

/** True when an entry with this status test registers the whole sentence for this file and route. */
export function registeredFor(sentence, file, route, claims, ok = (c) => c.status !== "withdrawn") {
  const want = normalise(sentence);
  return claims.some((c) => ok(c) && c.sources?.includes(file) && c.surfaces?.includes(route)
    && sentencesOf(visibleText(c.wording)).some((s) => normalise(s) === want));
}

const key = (o) => `${o.field}\u0000${normalise(o.sentence)}`;

/** New, moved or edited sentences in a file that no register entry for that file and route covers. */
/** @param {Parameters<typeof routesFor>[2]} [appsForGuide] */
export function uncoveredOccurrences(file, baseText, candidateText, claims, appsForGuide = guideConsumers()) {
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

/** @param {Parameters<typeof routesFor>[2]} [appsForGuide] */
export function uncoveredSentences(file, baseText, candidateText, claims, appsForGuide) {
  return uncoveredOccurrences(file, baseText, candidateText, claims, appsForGuide).map((o) => o.sentence);
}

/** Every sentence in the file that no register entry covers: reported with its field and routes, never approved. */
/** @param {Parameters<typeof routesFor>[2]} [appsForGuide] */
export function legacyOccurrences(file, candidateText, claims, appsForGuide = guideConsumers()) {
  return extractOccurrences(file, candidateText)
    .map((o) => ({ file, ...o, routes: routesFor(file, o.field, appsForGuide) }))
    .filter((o) => !covered(o.sentence, file, o.routes, claims));
}

/** @param {Parameters<typeof routesFor>[2]} [appsForGuide] */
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
  const apps = guideConsumers();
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
