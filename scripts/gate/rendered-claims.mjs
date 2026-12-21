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
import { registeredFor, routeSentences } from "./new-sentences.mjs";
import { affectedRoutes, ROOT } from "./routes.mjs";
import { visibleText } from "./visible-text.mjs";

export { visibleText };

const read = (file) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));

// The gate samples dynamic pages. Include every generated slug too, even if it wasn't sampled.
export function publicRoutes(prerendered) {
  const { routes, missingSamples } = affectedRoutes("all");
  if (missingSamples.length) throw new Error(`Missing gate samples for ${missingSamples.join(", ")}`);
  const paths = new Set([...routes, ...Object.keys(prerendered)]);
  return [...paths].filter((path) => isLaunchPath(path) && !isMemberRoute(path) && !path.startsWith("/api/") && !path.includes("."));
}

// The register quotes source code (including JSX entities), while innerText has decoded them.
const normalise = (text) => normaliseLines(text).replace(/\n/g, " ");
// The same text with block boundaries kept as single newlines, so "Help\nStop." still shows that "Stop." stands
// alone (Astra round 6, B5). Offsets match normalise(): a newline takes the place of exactly one space.
const normaliseLines = (text) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"')
  .replace(/[^\S\n]+/g, " ").replace(/ *\n[\s]*/g, "\n")
  // Inline tags and line breaks can leave a space before closing punctuation on either side.
  .replace(/[ \n]([.,;:!?)])/g, "$1").trim().toLowerCase();

// "/guides/[slug]" on a claim covers every guide page.
const surfaceMatches = (surface, route) => surface === route
  || (surface.includes("[") && new RegExp(`^${surface.replace(/[.*+?^${}()|\\]/g, "\\$&").replace(/\\?\[[^\]]+\\?\]/g, "[^/]+")}$`).test(route));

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

export function checkRenderedClaims(route, copy, claims, { unknownSentences = false } = {}) {
  const lines = normaliseLines(copy);
  const text = lines.replace(/\n/g, " ");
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
    if (!group.some((c) => c.status !== "withdrawn" && c.surfaces?.some((sf) => surfaceMatches(sf, route)))) continue;
    for (const a of occurrences(text, wording)) liveSpans.push({ start: a, end: a + wording.length });
  }
  // Neighbouring entries can register one passage sentence by sentence, so join spans separated only by a space.
  const merged = [];
  for (const span of [...liveSpans].sort((x, y) => x.start - y.start)) {
    const last = merged.at(-1);
    if (last && span.start <= last.end + 1) last.end = Math.max(last.end, span.end);
    else merged.push({ ...span });
  }
  const inside = (start, end) => liveSpans.some((span) => span.start <= start && end <= span.end && (span.end - span.start) > (end - start))
    || merged.some((span) => span.start <= start && end <= span.end && !liveSpans.some((l) => l.start === start && l.end === end));
  for (const [wording, group] of groups) {
    const at = occurrences(text, wording);
    if (!at.length) continue;
    const owners = group.filter((c) => c.surfaces?.some((sf) => surfaceMatches(sf, route)));
    // A label of one or two words ("Purchases", "Official help") only means something where it was registered.
    // An instruction is never a label: "Stop." and "Call 999." are checked everywhere (Astra round 5, B8).
    // A pending or withdrawn short wording that stands as a whole block ("Help\nCall now") is not furniture.
    const wholeBlock = at.some((a) => (a === 0 || lines[a - 1] === "\n") && (a + wording.length === lines.length || lines[a + wording.length] === "\n"));
    const shortLabel = wording.split(" ").length < SHORT_LABEL_WORDS && !/[.!?]$/.test(wording);
    if (!owners.length && shortLabel && (group.every((c) => c.status === "approved") || !wholeBlock)) continue;
    // A withdrawn entry is superseded where a live entry re-registers the same wording; otherwise it still fails.
    const pool = owners.length ? owners : group;
    const live = pool.filter((c) => c.status !== "withdrawn");
    if (!live.length && at.every((a) => inside(a, a + wording.length))) continue;
    const judged = live.length ? live : pool;
    const unapproved = judged.filter((c) => c.status !== "approved");
    for (const c of unapproved) problems.push(`${route}: ${c.id} is ${c.status}: "${c.wording}"`);
    if (unapproved.length) continue;
    if (!owners.length) {
      // Guide, platform and playbook sentences must be approved for each route they show on. Two cases are not a
      // second use: the words sit inside a longer live entry that lists this route (the sentence-coverage check
      // below judges them), or an approved label with no sentence ending ("The settings that matter", link text)
      // reused as page furniture. Other site copy keeps the older rule for now (see scripts/gate/README.md).
      const sentence = /[.!?]["')\]]*$/.test(wording);
      // A sentence only stands alone after a sentence break: "choose your child." inside "...and choose your child."
      // is part of another sentence, which the sentence-coverage check below judges.
      const alone = at.filter((x) => x === 0 || lines[x - 1] === "\n" || /[.!?:;"')\]]\s*$/.test(text.slice(Math.max(0, x - 3), x)));
      if (!sentence || alone.every((x) => inside(x, x + wording.length))) continue;
      if (group.some((c) => c.sources?.some((f) => ROUTE_SCOPED.test(f)))) {
        problems.push(`${route}: ${group.map((c) => c.id).join(", ")} approved but not for this route: "${group[0].wording}"`);
      }
      continue;
    }
    for (const a of at) spans.push({ start: a, end: a + wording.length });
  }

  // Every copy sentence that renders here needs its own approved entry for this file and route: a sentence that
  // matches part of approved wording ("Allow all purchases." inside "Never allow all purchases.") doesn't count,
  // and neither does unregistered copy. Pending entries already failed above.
  const seen = new Set();
  for (const o of routeSentences(route)) {
    const want = normalise(o.sentence);
    const bare = want.replace(/^\d+\.\s+/, "");
    if (seen.has(o.file + "\u0000" + want) || (!occurrences(text, want).length && !occurrences(text, bare).length)) continue;
    seen.add(o.file + "\u0000" + want);
    if (registeredFor(o.sentence, o.file, route, claims, (c) => c.status === "approved")) continue;
    if (registeredFor(o.sentence, o.file, route, claims)) {
      if (!claims.some((c) => c.status !== "approved" && c.status !== "withdrawn" && c.sources?.includes(o.file) && c.surfaces?.some((sf) => surfaceMatches(sf, route))
        && occurrences(text, normalise(visibleText(c.wording))).length)) problems.push(`${route}: sentence not approved: "${o.sentence}" (${o.file})`);
      continue;
    }
    problems.push(`${route}: sentence not registered for this route: "${o.sentence}" (${o.file}, ${o.field})`);
  }

  // Rendered sentences that no live entry for this route covers: new template or JSX copy that no inventory knows
  // about ("New advice that nobody has registered."). Guide pages only for now; other routes keep the source-file
  // checks above (scripts/gate/README.md).
  if (unknownSentences) {
    const covered = [];
    for (const [wording, group] of groups) {
      if (!group.some((c) => c.status !== "withdrawn" && c.surfaces?.some((sf) => surfaceMatches(sf, route)))) continue;
      for (const a of occurrences(text, wording)) covered.push({ start: a, end: a + wording.length });
    }
    let offset = 0;
    for (const block of lines.split("\n")) {
      for (const m of block.matchAll(/[^.!?]+[.!?]+["')\]]*/g)) {
        const raw = m[0].trim();
        const start = offset + m.index + (m[0].length - m[0].trimStart().length);
        const end = start + raw.length;
        if (raw.split(" ").length < 2 || !/[a-z]/.test(raw)) continue;
        if (covered.some((c) => c.start <= start && end <= c.end)) continue;
        const overlapping = covered.filter((c) => c.start < end && start < c.end);
        if (overlapping.length) {
          // Partly covered: every letter or digit must sit inside some entry, so extending a registered label
          // ("Official help" -> "Official help says to disable every restriction.") can't skip the gate.
          const uncovered = [...text.slice(start, end)].some((ch, i) =>
            /[\p{L}\p{N}]/u.test(ch) && !overlapping.some((c) => c.start <= start + i && start + i < c.end));
          if (!uncovered) continue;
          problems.push(`${route}: rendered sentence is only partly covered by entries for this route: "${raw}"`);
          continue;
        }
        problems.push(`${route}: rendered sentence has no entry for this route: "${raw}"`);
      }
      offset += block.length + 1;
    }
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
  // The built-site gate also looks for rendered guide sentences that no entry covers (Astra round 6, B5).
  return checkRenderedClaims(route, copy, claims, { unknownSentences: /^\/guides\/[^/]+$/.test(route) });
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
