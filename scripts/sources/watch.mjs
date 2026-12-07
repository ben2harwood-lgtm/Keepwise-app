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
 * State changes only when a source is first recorded, changes materially or is cleared, so a quiet week writes
 * nothing. Runs on a schedule in CI (network needed). Fingerprint: 64-bit SimHash of word 4-shingles, so small edits to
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

/** Readable text of an HTML page: no scripts, styles, tags, entities or digits, whitespace collapsed, lower case. */
export function pageText(html) {
  return String(html)
    .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[0-9]+/g, " ")
    .toLowerCase()
    .replace(/[^\p{L}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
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
    if (!/^https:\/\//.test(url ?? "")) return;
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
  return new Map([...map].sort(([a], [b]) => a.localeCompare(b)).map(([u, s]) => [u, [...s].sort()]));
}

function readJson(root, file, fallback) {
  const p = join(root, file);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : fallback;
}

/**
 * One watch run. `fetchPage(url)` resolves to { status, html } or throws. Returns the new state, the new rechecks
 * and a report; writes nothing itself.
 */
export async function runWatch({ root = ROOT, fetchPage, today = new Date().toISOString().slice(0, 10) }) {
  const sources = collectSources(root);
  const state = readJson(root, STATE, { sources: {} });
  const rechecks = readJson(root, RECHECKS, { rechecks: [] });
  const open = new Map(rechecks.rechecks.map((r) => [r.url, r]));
  const report = { checked: 0, baseline: [], changed: [], unreachable: [], unchanged: 0 };
  const next = { sources: {} };
  for (const [url, pages] of sources) {
    const before = state.sources[url];
    let page;
    try { page = await fetchPage(url); } catch (e) { page = { status: 0, error: String(e?.message ?? e) }; }
    report.checked++;
    if (!page || page.status < 200 || page.status >= 300 || !page.html) {
      report.unreachable.push({ url, status: page?.status ?? 0, pages });
      if (before) next.sources[url] = before;
      continue;
    }
    const fp = simhash(pageText(page.html));
    if (!before?.fingerprint) {
      report.baseline.push(url);
      next.sources[url] = { fingerprint: fp, recordedOn: today };
      continue;
    }
    const bits = distance(before.fingerprint, fp);
    if (bits >= MATERIAL_BITS) {
      report.changed.push({ url, bits, pages });
      if (!open.has(url)) open.set(url, { url, raisedOn: today, bits, pages, reason: "The official page changed materially since it was last recorded." });
      // Keep the old fingerprint until a person clears the recheck, so the change can't silently become the baseline.
      next.sources[url] = { ...before, pendingFingerprint: fp };
    } else {
      report.unchanged++;
      next.sources[url] = before;
    }
  }
  return { state: next, rechecks: { rechecks: [...open.values()].sort((a, b) => a.url.localeCompare(b.url)) }, report };
}

/** A person rechecked the pages relying on `url`: accept the page as it is now and close the recheck. */
export function clearRecheck({ state, rechecks }, url, today) {
  const s = state.sources[url];
  if (s?.pendingFingerprint) {
    state.sources[url] = { ...s, fingerprint: s.pendingFingerprint, recordedOn: today };
    delete state.sources[url].pendingFingerprint;
  }
  return { state, rechecks: { rechecks: rechecks.rechecks.filter((r) => r.url !== url) } };
}

export function formatReport(report, rechecks) {
  const lines = [`Source watcher: ${report.checked} sources checked, ${report.unchanged} unchanged, ${report.baseline.length} recorded for the first time.`];
  if (report.changed.length) {
    lines.push("", "Changed materially (recheck raised):");
    for (const c of report.changed) lines.push(`- ${c.url} (${c.bits} bits) → ${c.pages.join(", ")}`);
  }
  if (report.unreachable.length) {
    lines.push("", "Could not fetch (no recheck raised; try by hand if it persists):");
    for (const u of report.unreachable) lines.push(`- ${u.url} (HTTP ${u.status || "error"})`);
  }
  lines.push("", `Open rechecks: ${rechecks.rechecks.length}.`);
  return lines.join("\n");
}

async function realFetch(url) {
  const res = await fetch(url, {
    redirect: "follow",
    headers: { "user-agent": "KeepWiseSourceWatcher/1.0 (+https://github.com/ben2harwood-lgtm/Keepwise-app)", accept: "text/html,*/*" },
    signal: AbortSignal.timeout(20_000),
  });
  const type = res.headers.get("content-type") ?? "";
  // PDFs and other binaries: fingerprint the bytes' hash words so any change is material.
  const html = type.includes("html") || type.includes("text") ? await res.text()
    : createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex").replace(/(.{4})/g, "w$1 ");
  return { status: res.status, html };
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
