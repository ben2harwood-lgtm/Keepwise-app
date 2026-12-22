#!/usr/bin/env node
/**
 * KW167 source-change watcher (Team 10 Trust and sources, docs/LANES.md).
 *
 * Fetches every official page KeepWise advice is checked against (guide `sourceLinks`, evidence card sources and the
 * source records in content/sources/), reduces each page to its readable text, and compares a fingerprint of that
 * text with the last one recorded in content/watch/state.json. A material change (not just a date or a counter)
 * raises a recheck in content/watch/rechecks.json, naming every KeepWise page that relies on the source. The trust
 * pages show those pages as "being rechecked". It never edits advice: a person rechecks and either confirms the
 * guide (clearing the recheck) or corrects it (docs/trust/CORRECTIONS.md).
 *
 *   node scripts/sources/watch.mjs              check every source, write state and rechecks, print a report
 *   node scripts/sources/watch.mjs --dry        check and report only, write nothing
 *   node scripts/sources/watch.mjs --clear URL  a person rechecked the pages that rely on URL: clear its recheck
 *
 * Even a quiet run updates the dated coverage summary in state.json. Runs on a schedule in CI (network needed).
 * Fingerprint: 64-bit SimHash of word 4-shingles, so small edits to
 * dates, cookie banners or counters move only a few bits; MATERIAL_BITS or more is a material change.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MATERIAL_BITS = 10;
const STATE = "content/watch/state.json";
const RECHECKS = "content/watch/rechecks.json";

/** Most characters of a page that are fingerprinted, and most bytes read from the network (Neon review). */
export const MAX_TEXT_CHARS = 2_000_000;
export const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Remove comments and script/style/noscript/svg/template blocks with indexOf scans (linear time, no regex
 * backtracking). An unclosed block drops the rest of the page.
 */
export function stripBlocks(html) {
  const lower = html.toLowerCase();
  let out = "";
  let i = 0;
  const openers = ["<!--", "<script", "<style", "<noscript", "<svg", "<template"];
  while (i < html.length) {
    let next = -1;
    let which = "";
    for (const o of openers) {
      const at = lower.indexOf(o, i);
      if (at !== -1 && (next === -1 || at < next)) { next = at; which = o; }
    }
    if (next === -1) { out += html.slice(i); break; }
    out += `${html.slice(i, next)} `;
    const close = which === "<!--" ? "-->" : `</${which.slice(1)}`;
    const end = lower.indexOf(close, next + which.length);
    if (end === -1) break;
    const gt = which === "<!--" ? end + 3 : lower.indexOf(">", end);
    if (gt === -1) break;
    i = which === "<!--" ? gt : gt + 1;
  }
  return out;
}

/** Readable text of an HTML page: no scripts, styles, tags, entities or digits, whitespace collapsed, lower case. */
export function pageText(html) {
  return stripBlocks(String(html).slice(0, MAX_TEXT_CHARS))
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[0-9]+/g, " ")
    .toLowerCase()
    .replace(/[^\p{L}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Statistics on a page: percentages, money, "1 in 4", thousands with commas and decimals. pageText drops digits so
 * dates and counters don't raise rechecks; this catches a source that changes only its figures. Plain small
 * numbers and years are left out on purpose.
 */
const FIGURE = /(?:£|\$|€)\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:bn|m|k|million|billion)\b)?|\d[\d,]*(?:\.\d+)?\s?(?:%|per\s?cent\b)|\b\d+\s+in\s+\d+\b|\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b|\b\d+\.\d+\b/gi;

export function pageFigures(html) {
  const text = stripBlocks(String(html).slice(0, MAX_TEXT_CHARS))
    .replace(/<[^>]*>/g, " ")
    .replace(/&pound;|&#163;|&#xa3;/gi, "£")
    .replace(/&euro;|&#8364;/gi, "€")
    .replace(/&percnt;|&#37;/gi, "%")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ");
  return (text.match(FIGURE) ?? []).map((f) => f.toLowerCase().replace(/\s+/g, "").replace(/percent$/, "%")).sort();
}

/** Forget a changed page that is still waiting for a person, so that clearing its recheck can't accept it. */
const withoutPending = ({ pendingFingerprint: _fp, pendingFigures: _figs, pendingDocuments: _docs, ...recorded }) => recorded;

/** Short stable hash of a page's figures (order-free), so state.json stays small. */
export function figuresHash(figures) {
  return createHash("sha256").update(figures.join("|")).digest("hex").slice(0, 16);
}

const DOC_EXT = /\.(pdf|docx?|xlsx?|odt|ods|odp|pptx?|csv|rtf|zip)$/i;
const DOC_HOSTS = new Set(["assets.publishing.service.gov.uk"]);

/**
 * Linked documents on a page (PDFs, Word, spreadsheets, gov.uk asset files), resolved against the page URL with
 * query and fragment dropped, sorted and de-duplicated. A replacement document at a new address changes this list
 * even when the page's wording and figures stay the same. Ordinary page links are left out so menus don't churn.
 */
export function pageDocuments(html, pageUrl) {
  const out = new Set();
  const body = stripBlocks(String(html).slice(0, MAX_TEXT_CHARS));
  for (const m of body.matchAll(/\bhref\s*=\s*(["'])([^"'<>\s]{1,2000})\1/gi)) {
    let u;
    try { u = new URL(m[2].replace(/&amp;/gi, "&"), pageUrl); } catch { continue; }
    if (u.protocol !== "https:" && u.protocol !== "http:") continue;
    if (!DOC_EXT.test(u.pathname) && !DOC_HOSTS.has(u.hostname.toLowerCase())) continue;
    out.add(`${u.hostname.toLowerCase()}${u.pathname}`);
  }
  return [...out].sort();
}

/** 64-bit SimHash (hex) of the text's word 4-shingles. */
export function simhash(text) {
  const words = text.split(" ").filter(Boolean);
  const v = new Array(64).fill(0);
  const n = Math.max(1, words.length - 3);
  for (let i = 0; i < n; i++) {
    const h = createHash("sha256").update(words.slice(i, i + 4).join(" ")).digest();
    for (let b = 0; b < 64; b++) v[b] += (h[b >> 3] >> (b & 7)) & 1 ? 1 : -1;
  }
  let out = 0n;
  for (let b = 0; b < 64; b++) if (v[b] > 0) out |= 1n << BigInt(b);
  return out.toString(16).padStart(16, "0");
}

export function distance(a, b) {
  let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`);
  let d = 0;
  while (x) { d += Number(x & 1n); x >>= 1n; }
  return d;
}

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** Every watched URL and the KeepWise pages (or source records) that rely on it. */
export function collectSources(root = ROOT) {
  const map = new Map();
  const add = (url, page) => {
    if (!isWatchableUrl(url)) return;
    if (!map.has(url)) map.set(url, new Set());
    map.get(url).add(page);
  };
  for (const f of walk(join(root, "content", "guides")).filter((p) => p.endsWith(".mdx"))) {
    const text = readFileSync(f, "utf8");
    const slug = /^slug:\s*"?([a-z0-9-]+)"?\s*$/m.exec(text)?.[1];
    const front = text.split(/^---\s*$/m)[1] ?? "";
    for (const m of front.matchAll(/^\s*url:\s*"?([^"\s]+)"?\s*$/gm)) add(m[1], `/guides/${slug}`);
  }
  for (const f of walk(join(root, "content", "evidence")).filter((p) => p.endsWith(".json"))) {
    const card = JSON.parse(readFileSync(f, "utf8"));
    for (const s of card.evidence ?? []) add(s.url, `/trust/evidence/${card.slug}`);
  }
  for (const f of walk(join(root, "content", "sources")).filter((p) => p.endsWith(".json"))) {
    try {
      const rec = JSON.parse(readFileSync(f, "utf8"));
      if (rec.status !== "withdrawn") add(rec.url, `source:${rec.id ?? relative(root, f)}`);
    } catch { /* not a source record */ }
  }
  // Research library sources (content/research/sources.json, owned by the research library lane).
  const research = join(root, "content", "research", "sources.json");
  if (existsSync(research)) {
    for (const s of JSON.parse(readFileSync(research, "utf8")).sources ?? []) {
      if (s?.status === "withdrawn" || !/^[a-z0-9-]+$/i.test(String(s?.id ?? ""))) continue;
      add(s.url, `/research#src-${s.id}`);
    }
  }
  // Family updates (content/changes/log.json, docs/trust/FAMILY-UPDATES.md): a changed page takes its notice off the dashboard.
  const changes = join(root, "content", "changes", "log.json");
  if (existsSync(changes)) {
    for (const e of JSON.parse(readFileSync(changes, "utf8")).entries ?? []) {
      if (e?.withdrawnOn || !/^[a-z0-9-]+$/i.test(String(e?.id ?? ""))) continue;
      for (const s of e.sources ?? []) add(s?.url, `/library/whats-changing#${e.id.toLowerCase()}`);
    }
  }
  return new Map([...map].sort(([a], [b]) => a.localeCompare(b)).map(([u, s]) => [u, [...s].sort()]));
}

function readJson(root, file, fallback) {
  const p = join(root, file);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback;
}

/** Longer than any holding page, shorter than any advice. */
const STAND_IN_WORDS = 200;

/**
 * Some sites answer an automated visit with a holding or "are you human" page that looks like a success. It gives
 * itself away when one site sends the same short page, with no figures or documents, for two different addresses.
 * A page with no readable words, such as a script-only check, is never the source, even at one address.
 * Returns each such address with that page's fingerprint. A holding page with words seen at only one address isn't caught.
 */
function standIns(pagesFetched) {
  const seen = new Map();
  const empty = [];
  for (const [url, page] of pagesFetched) {
    if (!fetched(page)) continue;
    const text = pageText(page.html);
    if (!text) empty.push([url, simhash(text)]);
    if (!text || text.split(" ").length > STAND_IN_WORDS || pageFigures(page.html).length || pageDocuments(page.html, url).length) continue;
    const { hostname, pathname } = new URL(url);
    const key = `${hostname} ${text}`;
    seen.set(key, [...(seen.get(key) ?? []), { url, pathname, fp: simhash(text) }]);
  }
  const repeated = [...seen.values()].filter((same) => new Set(same.map(({ pathname }) => pathname)).size > 1).flat();
  return new Map([...empty, ...repeated.map(({ url, fp }) => [url, fp])]);
}

const fetched = (page) => page?.status >= 200 && page.status < 300 && Boolean(page.html?.trim());

/**
 * One watch run. `fetchPage(url)` resolves to { status, html } or throws. Returns the new state, the new rechecks
 * and a report; writes nothing itself.
 */
export async function runWatch({ root = ROOT, fetchPage, now = new Date().toISOString(), today = now.slice(0, 10), concurrency = 5 }) {
  const sources = collectSources(root);
  const state = readJson(root, STATE, { sources: {} });
  const rechecks = readJson(root, RECHECKS, { rechecks: [] });
  const open = new Map(rechecks.rechecks.map((r) => [r.url, r]));
  const report = { checked: 0, baseline: [], changed: [], unreachable: [], unchanged: 0 };
  const next = { sources: {} };
  const entries = [...sources];
  const pagesFetched = new Map();
  let cursor = 0;
  const worker = async () => {
    while (cursor < entries.length) {
      const [url] = entries[cursor++];
      try { pagesFetched.set(url, await fetchPage(url)); } catch (e) { pagesFetched.set(url, { status: 0, error: String(e?.message ?? e) }); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker));
  const standIn = standIns(pagesFetched);
  for (const [url, pages] of entries) {
    const before = state.sources[url];
    const page = pagesFetched.get(url);
    // New guides can start using a source while its original recheck is still open.
    const existing = open.get(url);
    if (existing) existing.pages = [...new Set([...existing.pages, ...pages])].sort();
    report.checked++;
    if (!fetched(page) || standIn.has(url)) {
      report.unreachable.push({ url, status: standIn.has(url) ? 0 : page?.status ?? 0, pages });
      // An earlier run may have taken this stand-in for the source, as its baseline or as a change to it.
      const mistaken = standIn.get(url);
      if (before && before.fingerprint !== mistaken) next.sources[url] = before.pendingFingerprint === mistaken ? withoutPending(before) : before;
      continue;
    }
    const fp = simhash(pageText(page.html));
    const figs = figuresHash(pageFigures(page.html));
    const docs = figuresHash(pageDocuments(page.html, url));
    if (!before?.fingerprint) {
      report.baseline.push(url);
      next.sources[url] = { fingerprint: fp, figures: figs, documents: docs, recordedOn: today };
      continue;
    }
    // State recorded before figures or documents were tracked: record them now without raising a recheck.
    const base = { ...before, figures: before.figures ?? figs, documents: before.documents ?? docs };
    const bits = distance(base.fingerprint, fp);
    const figuresChanged = base.figures !== figs;
    const documentsChanged = base.documents !== docs;
    if (bits >= MATERIAL_BITS || figuresChanged || documentsChanged) {
      const parts = [bits >= MATERIAL_BITS && "its wording", figuresChanged && "its figures", documentsChanged && "its linked documents"].filter(Boolean);
      const what = `The official page changed (${parts.join(", ")}) since it was last recorded.`;
      report.changed.push({ url, bits, figuresChanged, documentsChanged, pages });
      if (!open.has(url)) open.set(url, { url, raisedOn: today, bits, figuresChanged, documentsChanged, pages, reason: what });
      // Keep the old fingerprint until a person clears the recheck, so the change can't silently become the baseline.
      // While a recheck is open, only a further change moves the pending values (no weekly churn).
      const keep = base.pendingFingerprint && distance(base.pendingFingerprint, fp) < MATERIAL_BITS
        && (base.pendingFigures ?? base.figures) === figs && (base.pendingDocuments ?? base.documents) === docs;
      next.sources[url] = keep ? base : { ...base, pendingFingerprint: fp, pendingFigures: figs, pendingDocuments: docs };
    } else {
      report.unchanged++;
      next.sources[url] = withoutPending(base); // It may have changed and gone back.
    }
  }
  // A first fetch gives us a baseline, but no comparison. A partial run cannot advance full coverage.
  const lastRun = {
    on: today,
    at: now, // Tells apart two runs on one day (source-watch.yml).
    total: sources.size,
    firstRecorded: report.baseline.length,
    compared: report.unchanged + report.changed.length,
    failures: report.unreachable,
    lastSuccessOn: sources.size > 0 && !report.unreachable.length ? today : state.lastRun?.lastSuccessOn ?? null,
  };
  return {
    state: { ...next, lastRun },
    rechecks: { rechecks: [...open.values()].sort((a, b) => a.url.localeCompare(b.url)) },
    report: { ...report, lastRun },
  };
}

/** A person rechecked the pages relying on `url`: accept the page as it is now and close the recheck. */
export function clearRecheck({ state, rechecks }, url, today) {
  if (!rechecks.rechecks.some((r) => r.url === url)) throw new Error(`No open recheck for ${url}`);
  const s = state.sources[url];
  if (s?.pendingFingerprint) {
    state.sources[url] = { ...s, fingerprint: s.pendingFingerprint, recordedOn: today };
    if (s.pendingFigures) state.sources[url].figures = s.pendingFigures;
    if (s.pendingDocuments) state.sources[url].documents = s.pendingDocuments;
    delete state.sources[url].pendingDocuments;
    delete state.sources[url].pendingFingerprint;
    delete state.sources[url].pendingFigures;
  }
  return { state, rechecks: { rechecks: rechecks.rechecks.filter((r) => r.url !== url) } };
}

export function formatReport(report, rechecks) {
  const { on, total, compared, firstRecorded, failures, lastSuccessOn } = report.lastRun;
  const lines = [
    `Source watcher ${on}: ${total - failures.length} of ${total} fetched, ${failures.length} failed, ${firstRecorded} recorded for the first time.`,
    `${compared} compared with a baseline, ${report.unchanged} unchanged, ${report.changed.length} changed. Last full fetch: ${lastSuccessOn ?? "none recorded"}.`,
    `Open rechecks: ${rechecks.rechecks.length}.`,
  ];
  if (report.changed.length) {
    lines.push("", "Changed materially (recheck raised):");
    for (const c of report.changed) lines.push(`- ${c.url} (${c.bits} bits${c.figuresChanged ? ", figures changed" : ""}${c.documentsChanged ? ", linked documents changed" : ""}) → ${c.pages.join(", ")}`);
  }
  if (report.unreachable.length) {
    lines.push("", "Could not fetch (no recheck raised; try by hand if it persists):");
    for (const u of report.unreachable) lines.push(`- ${u.url} (HTTP ${u.status || "error"}) → ${u.pages.join(", ")}`);
  }
  const changed = new Set(report.changed.map((c) => c.url));
  const carried = rechecks.rechecks.filter((r) => !changed.has(r.url));
  if (carried.length) lines.push("", "Earlier rechecks awaiting review:");
  for (const r of carried) lines.push(`- Still open since ${r.raisedOn}: ${r.url} → ${r.pages.join(", ")}`);
  const text = lines.join("\n");
  return text.length > 60_000 ? `${text.slice(0, 60_000)}\n… (cut; run the watcher for the full list)` : text;
}

/** https only, no credentials, no IP-literal or local hosts, no whitespace or backticks. */
export function isWatchableUrl(raw) {
  if (typeof raw !== "string" || /[\s`]/.test(raw)) return false;
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:" || u.username || u.password) return false;
  const host = u.hostname.toLowerCase();
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host === "localhost") return false;
  if (/^[\d.]+$/.test(host) || host.startsWith("[")) return false;
  return true;
}

/** A resolved address that must never be fetched: loopback, private, link-local, CGNAT, unspecified, multicast. */
export function isPrivateAddress(ip) {
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip.replace(/^::ffff:/i, ""));
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  const v6 = ip.toLowerCase();
  return v6 === "::" || v6 === "::1" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe8") || v6.startsWith("fe9")
    || v6.startsWith("fea") || v6.startsWith("feb") || v6.startsWith("ff");
}

async function publicHost(hostname) {
  const { lookup } = await import("node:dns/promises");
  const addrs = await lookup(hostname, { all: true });
  return addrs.length > 0 && addrs.every((a) => !isPrivateAddress(a.address));
}

async function readCapped(res) {
  const reader = res.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) { await reader.cancel(); throw new Error(`larger than ${MAX_BYTES} bytes`); }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

/** Fetch with manual redirects: at most 5 hops, each https, public and checked before it is requested. */
async function realFetch(url) {
  let current = url;
  for (let hop = 0; hop <= 5; hop++) {
    if (!isWatchableUrl(current)) throw new Error("redirect to a URL that isn't watchable");
    if (!(await publicHost(new URL(current).hostname))) throw new Error("host resolves to a private address");
    const res = await fetch(current, {
      redirect: "manual",
      headers: { "user-agent": "KeepWiseSourceWatcher/1.0 (+https://github.com/ben2harwood-lgtm/Keepwise-app)", accept: "text/html,*/*" },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      await res.body?.cancel();
      current = new URL(res.headers.get("location"), current).toString();
      continue;
    }
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    const bytes = await readCapped(res);
    if (!bytes.length) return { status: res.status, html: "" };
    // PDFs and other binaries: fingerprint the bytes' hash words so any change is material.
    const html = type.includes("html") || type.includes("text") ? bytes.toString("utf8")
      : createHash("sha256").update(bytes).digest("hex").replace(/(.{4})/g, "w$1 ");
    return { status: res.status, html };
  }
  throw new Error("too many redirects");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  const write = (file, data) => writeFileSync(join(ROOT, file), `${JSON.stringify(data, null, 2)}\n`);
  if (args[0] === "--clear") {
    const out = clearRecheck({ state: readJson(ROOT, STATE, { sources: {} }), rechecks: readJson(ROOT, RECHECKS, { rechecks: [] }) }, args[1], today);
    write(STATE, out.state);
    write(RECHECKS, out.rechecks);
    console.log(`Cleared the recheck for ${args[1]}.`);
  } else {
    const out = await runWatch({ fetchPage: realFetch, today });
    if (!args.includes("--dry")) { write(STATE, out.state); write(RECHECKS, out.rechecks); }
    console.log(formatReport(out.report, out.rechecks));
  }
}
