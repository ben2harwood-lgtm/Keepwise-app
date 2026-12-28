#!/usr/bin/env node
/**
 * KW-APPCARDS source watcher (docs/APP-CARDS.md). Records a hash of each card source's readable text in
 * content/appcards/watch-state.json. The first hash becomes the baseline. A later different hash leaves the
 * baseline alone and records the new one as current, which withdraws every card using that source
 * (lib/appcards/trust.ts) until a person rechecks the card and runs --confirm. It never edits a card.
 *
 *   node scripts/appcards-watch.mjs --fixtures DIR [--dry]   offline: DIR/manifest.json maps URL -> saved HTML file
 *   node scripts/appcards-watch.mjs --live [--dry]           fetches each source. NEVER run by CI or tests
 *   node scripts/appcards-watch.mjs --confirm URL [--dry]    a person rechecked the cards using URL: accept its text
 *
 * Keep policy numbers when hashing readable text. Fetch failures are reported and change nothing.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isWatchableUrl, MAX_TEXT_CHARS, stripBlocks } from "./sources/watch.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const CARDS_DIR = "content/appcards/cards";
export const STATE = "content/appcards/watch-state.json";

const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DATE = new RegExp(String.raw`\b(?:\d{1,2} ${MONTH}|${MONTH} \d{1,2}),? \d{4}\b`, "g");

export function textHash(html) {
  // The shared pageText drops every digit. Only discard recognisable dates and counters here.
  const text = stripBlocks(String(html).slice(0, MAX_TEXT_CHARS))
    .replace(/<[^<>]*>/g, " ")
    .replace(/&#(\d+|x[\da-f]+);/gi, (_, code) => {
      const n = Number(`0${code}`);
      return n >= 48 && n <= 57 ? String.fromCharCode(n) : " ";
    })
    .replace(/&[a-z#0-9]+;/gi, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(DATE, " ")
    .replace(/\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\b/g, " ")
    .replace(/\b\d+(?:,\d{3}){0,4} (?=(?:views?|likes?|comments?)\b(?!:)|people found this helpful\b)/g, "")
    .replace(/\b(views?|likes?|comments?): *\d[\d,]*/g, "$1")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
  return createHash("sha256").update(text).digest("hex");
}

export function loadCards(root = ROOT) {
  const dir = join(root, CARDS_DIR);
  return readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));
}

/** Every source URL and the cards that use it. */
export function sourceUrls(cards) {
  const out = new Map();
  for (const card of cards) for (const s of card.sources ?? []) {
    if (!out.has(s.url)) out.set(s.url, []);
    out.get(s.url).push(card.slug);
  }
  return out;
}

/** Pure: apply one fetched page to the state. */
export function recordFetch(state, url, html, today) {
  const hash = textHash(html);
  const before = state.sources[url];
  const entry = before
    ? { ...before, current: hash, fetchedOn: today, compared: true }
    : { baseline: hash, current: hash, fetchedOn: today };
  return { state: { sources: { ...state.sources, [url]: entry } }, changed: entry.current !== entry.baseline };
}

/** Pure: a person rechecked the cards that use url and accepts the current text as the new baseline. */
export function confirmSource(state, url, today) {
  const entry = state.sources[url];
  if (!entry) throw new Error(`no watched source ${url}`);
  return { sources: { ...state.sources, [url]: { ...entry, baseline: entry.current, confirmedOn: today } } };
}

/** Run every source through fetchPage(url) -> html. Returns the new state and a report. */
export async function runWatch({ cards, state, fetchPage, today }) {
  let next = { sources: { ...state.sources } };
  const report = { unchanged: [], changed: [], failed: [] };
  for (const [url, slugs] of sourceUrls(cards)) {
    if (!isWatchableUrl(url)) { report.failed.push({ url, slugs, error: "not a watchable https URL" }); continue; }
    let html;
    try { html = await fetchPage(url); } catch (e) { report.failed.push({ url, slugs, error: String(e?.message ?? e) }); continue; }
    const out = recordFetch(next, url, html, today);
    next = out.state;
    (out.changed ? report.changed : report.unchanged).push({ url, slugs });
  }
  return { state: next, report };
}

export function fixtureFetcher(dir) {
  const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
  return async (url) => {
    const file = manifest[url];
    if (!file) throw new Error("no fixture");
    return readFileSync(join(dir, file), "utf8");
  };
}

/** Live fetch. Only from the command line with --live; tests and CI use fixtures. */
async function liveFetch(url) {
  const res = await fetch(url, {
    redirect: "error",
    headers: { "user-agent": "KeepWiseAppCardsWatcher/1.0", accept: "text/html,*/*" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.text()).slice(0, 4 * 1024 * 1024);
}

function readState(root) {
  const path = join(root, STATE);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { sources: {} };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  const args = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  const write = (state) => writeFileSync(join(ROOT, STATE), `${JSON.stringify(state, null, 2)}\n`);
  const dry = args.includes("--dry");
  if (args[0] === "--confirm") {
    const state = confirmSource(readState(ROOT), args[1], today);
    if (dry) {
      console.log(`Would confirm ${args[1]}. No changes written.`);
    } else {
      write(state);
      console.log(`Confirmed ${args[1]}. Cards using it show again if they are within their expiry date.`);
    }
  } else if (args.includes("--live") || args.includes("--fixtures")) {
    const at = args.indexOf("--fixtures");
    const fetchPage = args.includes("--live") ? liveFetch : fixtureFetcher(resolve(args[at + 1] ?? ""));
    const { state, report } = await runWatch({ cards: loadCards(), state: readState(ROOT), fetchPage, today });
    if (!dry) write(state);
    for (const c of report.changed) console.log(`CHANGED ${c.url} (withdraws: ${c.slugs.join(", ")})`);
    for (const f of report.failed) console.log(`FAILED  ${f.url}: ${f.error}`);
    console.log(`${report.unchanged.length} unchanged, ${report.changed.length} changed, ${report.failed.length} failed.`);
  } else {
    console.error("Usage: --fixtures DIR | --live | --confirm URL  (add --dry to write nothing)");
    process.exitCode = 2;
  }
}
