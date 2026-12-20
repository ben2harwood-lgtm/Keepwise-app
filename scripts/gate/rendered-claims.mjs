#!/usr/bin/env node
/** Check signed-out, rendered launch pages against KW148. Run after next build and next start. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { serialiseChoices, STORAGE_KEY } from "../../lib/first-phone/choices.ts";
import { isLaunchPath } from "../../lib/launch.ts";
import { checkRegister } from "../claims-check.mjs";
import { isMemberRoute } from "./browser.mjs";
import { FIGURES, NEGATION, NEVER } from "./claims-lint.mjs";
import { affectedRoutes, ROOT } from "./routes.mjs";

const read = (file) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));

// The gate samples dynamic pages. Include every generated slug too, even if it wasn't sampled.
export function publicRoutes(prerendered) {
  const { routes, missingSamples } = affectedRoutes("all");
  if (missingSamples.length) throw new Error(`Missing gate samples for ${missingSamples.join(", ")}`);
  const paths = new Set([...routes, ...Object.keys(prerendered)]);
  return [...paths].filter((path) => isLaunchPath(path) && !isMemberRoute(path) && !path.startsWith("/api/") && !path.includes("."));
}

// The register quotes source code (including JSX entities), while innerText has decoded them.
const normalise = (text) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"').replace(/\s+/g, " ")
  // Inline tags and line breaks can leave a space before closing punctuation on either side.
  .replace(/ ([.,;:!?)])/g, "$1").trim().toLowerCase();

// Rendered guides include third-party descriptions and instructions such as "check they are safe".
// Apply the source gate's outcome rules to product promises, including those assembled across tags.
const outcomes = [...NEVER, { re: /\b(?:expert[ -]reviewed|scam[ -]detect(?:ion|or))\b/gi }];
const promise = /\b(?:keepwise|we|our|you are|you're|your \w+ (?:is|are)|keeps|fully|guarantee\w*|detect\w*|expert[ -]reviewed)\b/;
function productClaims(route, copy) {
  const problems = [];
  for (const line of copy.split(/[.!?\n]/)) {
    const sentence = normalise(line);
    if (!promise.test(sentence)) continue;
    for (const { re } of outcomes) {
      for (const m of sentence.matchAll(re)) {
        if (!NEGATION.test(sentence.slice(0, m.index))) problems.push(`${route}: forbidden claim "${m[0]}"`);
      }
    }
  }
  return problems;
}

// Register wording quotes the source, so Markdown and MDX markup can sit inside a claim. Compare the text a
// reader sees: link text without its URL, emphasis without its markers, tags dropped. Without this, a pending
// sentence with **bold** or a [link](...) in its source never matched the rendered page and slipped past.
export function visibleText(text) {
  return text
    // Link URLs may contain balanced parentheses (two levels deep), and a title in "double", 'single' or (round) quotes.
    .replace(/!?\[([^\]]*)\]\((?:[^()\s]|\((?:[^()\s]|\([^()\s]*\))*\))*(?:\s+(?:"[^"]*"|'[^']*'|\([^()]*\)))?\)/g, "$1")
    // Inline tags add nothing to the visible text; block tags and breaks separate words.
    .replace(/<\/?(?:a|abbr|b|code|em|i|kbd|mark|q|s|small|span|strong|sub|sup|u)\b[^>]*>/gi, "")
    .replace(/<\/?[A-Za-z][^>]*>/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "$2")
    .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?![\w*])/g, "$1$2")
    .replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, "$1$2");
}

// Where the wording occurs as whole words: "it resets" is not inside "the limit resets".
const wordChar = /[\p{L}\p{N}]/u;
function occurrences(text, wording) {
  const found = [];
  for (let at = text.indexOf(wording); at >= 0; at = text.indexOf(wording, at + 1)) {
    const before = text[at - 1] ?? " ";
    const after = text[at + wording.length] ?? " ";
    if (wordChar.test(wording[0]) && wordChar.test(before)) continue;
    if (wordChar.test(wording.at(-1)) && wordChar.test(after)) continue;
    found.push(at);
  }
  return found;
}

const SHORT_LABEL_WORDS = 3;
const ROUTE_SCOPED = /^content\/(?:guides|platforms|playbooks)\//;

export function checkRenderedClaims(route, copy, claims) {
  const text = normalise(copy);
  if (!text) return [`${route}: empty rendered page`];
  const problems = productClaims(route, copy);
  const spans = [];
  // Entries that share wording are judged together. On a route one of them lists, only those listing it decide:
  // an approved owner is not vetoed by an unrelated pending twin elsewhere. Where none lists the route, the owner
  // is ambiguous, so any pending or withdrawn twin fails it, and approved wording still needs this route listed.
  const groups = new Map();
  for (const claim of claims) {
    const wording = normalise(visibleText(claim.wording));
    if (wording) groups.set(wording, [...(groups.get(wording) ?? []), claim]);
  }
  // Live entries listing this route mark out the text they register. Withdrawn wording that sits wholly inside such
  // a span has been re-registered as part of newer copy (any pending text there fails on its own entry).
  const liveSpans = [];
  for (const [wording, group] of groups) {
    if (!group.some((c) => c.status !== "withdrawn" && c.surfaces?.includes(route))) continue;
    for (const a of occurrences(text, wording)) liveSpans.push({ start: a, end: a + wording.length });
  }
  const inside = (start, end) => liveSpans.some((span) => span.start <= start && end <= span.end && (span.end - span.start) > (end - start));
  for (const [wording, group] of groups) {
    const at = occurrences(text, wording);
    if (!at.length) continue;
    const owners = group.filter((c) => c.surfaces?.includes(route));
    // A label of one or two words ("Purchases", "Official help") only means something where it was registered.
    if (!owners.length && wording.split(" ").length < SHORT_LABEL_WORDS) continue;
    // A withdrawn entry is superseded where a live entry re-registers the same wording; otherwise it still fails.
    const pool = owners.length ? owners : group;
    const live = pool.filter((c) => c.status !== "withdrawn");
    if (!live.length && at.every((a) => inside(a, a + wording.length))) continue;
    const judged = live.length ? live : pool;
    const unapproved = judged.filter((c) => c.status !== "approved");
    for (const c of unapproved) problems.push(`${route}: ${c.id} is ${c.status}: "${c.wording}"`);
    if (unapproved.length) continue;
    if (!owners.length) {
      // Guide, platform and playbook copy must be approved for each route it shows on. Other site copy keeps the
      // older rule for now: its owners haven't listed every route yet (see scripts/gate/README.md).
      if (group.some((c) => c.sources?.some((f) => ROUTE_SCOPED.test(f)))) {
        problems.push(`${route}: ${group.map((c) => c.id).join(", ")} approved but not for this route: "${group[0].wording}"`);
      }
      continue;
    }
    for (const a of at) spans.push({ start: a, end: a + wording.length });
  }

  // Check each occurrence, not just the presence of the number somewhere in an approved sentence.
  for (const { label, re } of FIGURES) {
    if (label === "comparison") continue; // Qualitative comparisons belong to the source lint.
    for (const match of text.matchAll(re)) {
      const end = match.index + match[0].length;
      if (spans.some((span) => span.start <= match.index && end <= span.end)) continue;
      problems.push(`${route}: unregistered ${label} "${match[0]}" in "${text.slice(Math.max(0, match.index - 45), end + 45)}"`);
    }
  }
  return problems;
}

export async function checkPage(page, base, route, claims) {
  const url = new URL(route, base);
  // Without saved answers /plan sends visitors back to /start. Use the fictional /sample pairing.
  if (route === "/plan") {
    const answers = serialiseChoices({ ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] });
    await page.addInitScript(({ key, answers }) => localStorage.setItem(key, answers), { key: STORAGE_KEY, answers });
  }
  const response = await page.goto(url.href, { waitUntil: "networkidle" });
  if (!response?.ok()) return [`${route}: HTTP ${response?.status() ?? "no response"}`];
  if (page.url() !== url.href) return [`${route}: landed on ${page.url()}`];
  if (route === "/plan") await page.locator("[data-pairing]").waitFor();
  const copy = await page.locator("body").innerText();
  return checkRenderedClaims(route, copy, claims);
}

async function main() {
  const register = read("content/claims/register.json");
  const errors = checkRegister(register);
  if (errors.length) throw new Error(errors.join("\n"));
  const routes = publicRoutes(read(".next/prerender-manifest.json").routes);
  if (!routes.length) throw new Error("No public pages found");
  const { values: { url: base } } = parseArgs({ options: { url: { type: "string", default: "http://localhost:3100" } } });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const problems = [];
  try {
    for (const route of routes) {
      const page = await browser.newPage();
      try {
        problems.push(...await checkPage(page, base, route, register.claims));
      } catch (error) {
        problems.push(`${route}: ${error.message}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  if (problems.length) throw new Error(problems.join("\n"));
  console.log(`✓ Rendered claims passed on ${routes.length} public pages.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((error) => { console.error("Rendered claims failed:\n" + error.message); process.exitCode = 1; });
}
