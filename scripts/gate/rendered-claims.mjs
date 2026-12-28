#!/usr/bin/env node
/** Check signed-out, rendered launch pages against KW148. Run after next build and next start. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { serialiseChoices } from "../../lib/first-phone/choices.ts";
import { isLaunchPath } from "../../lib/launch.ts";
import { claimText } from "../approved-wording.mjs";
import { checkRegister } from "../claims-check.mjs";
import { isMemberRoute } from "./browser.mjs";
import { FIGURES, NEGATION, NEVER } from "./claims-lint.mjs";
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
const normalise = (text) => text.replace(/&(?:apos|#39|#x27|rsquo);|[‘’]/gi, "'").replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&").replace(/&quot;|[“”]/gi, '"').replace(/\s+/g, " ").trim().toLowerCase();

// Remembered by the words alone, never by claim or register, so a changed line or status can't get an old answer.
const cleaned = new Map();
const registered = (line) => {
  if (!cleaned.has(line)) cleaned.set(line, normalise(visibleText(line)));
  return cleaned.get(line);
};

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

export function checkRenderedClaims(route, copy, claims) {
  const text = normalise(copy);
  if (!text) return [`${route}: empty rendered page`];
  const problems = productClaims(route, copy);
  const spans = [];
  const { pathname } = new URL(route, "http://localhost");
  // A claim can hold more wording than its own line. Shorter parts are pieces of a sentence that turn up in other copy.
  const more = (claim) => claimText(claim).slice(1).map(registered).filter((line) => line.split(" ").length >= 5);
  const approved = claims.filter((claim) => claim.status === "approved")
    .flatMap((claim) => [registered(claim.wording), ...more(claim)]).join("\n");
  for (const claim of claims) {
    if (claim.status !== "approved") {
      for (const line of more(claim)) {
        if (text.includes(line) && !approved.includes(line)) problems.push(`${route}: ${claim.id} is ${claim.status}: "${line}"`);
      }
    }
    const wording = registered(claim.wording);
    if (!wording || !text.includes(wording)) continue;
    if (claim.status !== "approved") {
      problems.push(`${route}: ${claim.id} is ${claim.status}: "${claim.wording}"`);
      continue;
    }
    if (!claim.surfaces?.includes(pathname)) continue;
    for (let at = text.indexOf(wording); at >= 0; at = text.indexOf(wording, at + wording.length)) {
      spans.push({ start: at, end: at + wording.length });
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

// Next answers 200 with this built-in screen when a page throws, and it holds no claims, so it would look clean.
export const CRASH_COPY = "This page couldn’t load";

export async function checkPage(page, base, route, claims) {
  const url = new URL(route, base);
  // Answers last only for their tab unless they are kept, so /plan is reached by loading an answers file on
  // /start. Use the fictional /sample pairing.
  const response = await page.goto(route === "/plan" ? new URL("/start", base).href : url.href, { waitUntil: "networkidle" });
  if (!response?.ok()) return [`${route}: HTTP ${response?.status() ?? "no response"}`];
  if (route === "/plan") {
    // Once the page has been checked and runs. A file chosen before that is heard by nobody.
    await page.locator("[data-kw-checking]").waitFor({ state: "detached" });
    await page.locator("input[type=file]").setInputFiles({ name: "first-phone-answers.json", mimeType: "application/json",
      buffer: Buffer.from(serialiseChoices({ ageBand: "11-12", childPhone: "android", parentPhone: "iphone", apps: [] })) });
    await page.waitForURL(url.href);
  }
  if (page.url() !== url.href) return [`${route}: landed on ${page.url()}`];
  if (route === "/plan") await page.locator("[data-pairing]").waitFor();
  const copy = await page.locator("body").innerText();
  if (normalise(copy).includes(normalise(CRASH_COPY))) return [`${route}: the page crashed while loading`];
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
