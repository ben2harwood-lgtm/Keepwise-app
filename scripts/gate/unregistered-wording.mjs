#!/usr/bin/env node
/**
 * 10/10 gate: flags sentences on launch pages that the claims register doesn't hold.
 *   node scripts/gate/unregistered-wording.mjs                 count them (never fails)
 *   node scripts/gate/unregistered-wording.mjs --base <ref>    fail on any that <ref> didn't already have
 *   add --list to print every one, old and new
 * It reads source files, so it needs no build and also sees states a crawl misses, such as errors and closed panels.
 * What already sits on the base branch is reported but doesn't fail. Comparing with the base, not a saved list, means
 * nobody can add a sentence to an exceptions file, and two pull requests never clash over one.
 * To fix a failure, add the sentence to content/claims/register.json as pending. Only its approver marks it approved.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { copyBlocks } from "./copy-text.mjs";
import { ROOT, importClosure, pageFiles, routeEntryFiles, routeFromPageFile } from "./routes.mjs";
import { visibleText } from "./visible-text.mjs";
import { claimText } from "../approved-wording.mjs";

/** Content folders whose Markdown is shown to readers. Pages load it by name, so imports don't lead to it. */
export const CONTENT_DIRS = ["content/guides", "content/playbooks", "content/platforms", "content/agebands", "content/currency", "content/research/library"];
/** Data the app imports that isn't page copy: the register itself, generated indexes and check settings. */
const NOT_COPY = /^(content\/claims\/|scripts\/)|\.generated\.|\.(css|scss|d\.ts)$/;

export const normalise = (text) => visibleText(text)
  .replace(/\\(['"`])/g, "$1")
  .replace(/\$?\{[^}]*\}|…/g, " ")
  .replace(/&(?:apos|#39|#x27|rsquo|lsquo);|[‘’]/gi, "'")
  .replace(/&(?:nbsp|quot|ldquo|rdquo|[mn]dash);/gi, " ")
  .replace(/&amp;/gi, "&")
  .toLowerCase().replace(/[^\p{L}\p{N}£%]+/gu, " ").trim();

const segmenter = new Intl.Segmenter("en-GB", { granularity: "sentence" });
/** Sentences worth registering: labels and buttons are too short to count, unless they are punctuated as a sentence. */
export const sentences = (text) => [...segmenter.segment(visibleText(text).replace(/\s+/g, " "))].map((s) => s.segment.trim()).filter((s) => {
  const words = normalise(s).split(" ").length;
  return /[a-z]/.test(s) && (words >= 8 || (words >= 4 && /[.?!]["'”’)]*$/.test(s)));
});

/** Says whether claims (any status except withdrawn) hold at least 60% of a sentence. */
export function registeredBy(claims) {
  const lines = [...new Set(claims.filter((c) => c.status !== "withdrawn").flatMap(claimText).map(normalise))].filter((l) => l.includes(" "));
  const all = `\n ${lines.join(" \n ")} \n`;
  const long = lines.filter((l) => l.split(" ").length >= 4);
  return (sentence) => {
    const text = ` ${normalise(sentence)} `;
    if (all.includes(text)) return true;
    const held = new Uint8Array(text.length);
    for (const l of long) for (let i = text.indexOf(` ${l} `); i >= 0; i = text.indexOf(` ${l} `, i + 1)) held.fill(1, i + 1, i + 1 + l.length);
    return held.reduce((n, x) => n + x, 0) >= 0.6 * (text.length - 2);
  };
}

/** Markdown as separate blocks, so a heading or list item never runs into the next sentence. */
export function markdownBlocks(source) {
  const front = source.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? "";
  const shown = [...front.matchAll(/^(?:title|description|summary|lede|question|answer):\s*(.+)$/gm)].map((m) => ({ text: m[1].replace(/^["']|["']$/g, ""), line: source.slice(0, source.indexOf(m[0])).split("\n").length }));
  const blocks = [];
  let block = null;
  copyBlocks("x.md", source)[0].text.replace(/\{?\/\*[\s\S]*?\*\/\}?|<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " ")).split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || /^(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||<\/?[A-Z]|import\s|export\s)/.test(line)) block = null;
    if (!line || /^(import|export)\s/.test(line)) return;
    for (const m of line.matchAll(/\s[a-z]+="([^"]*\s[^"]*)"/g)) if (line.startsWith("<")) blocks.push({ text: m[1], line: i + 1 });
    for (const cell of line.startsWith("|") ? line.split("|") : [line.replace(/^(#{1,6}|[-*+]|\d+[.)]|>)\s+/, "")]) {
      if (block && !line.startsWith("|")) block.text += ` ${cell}`;
      else blocks.push(block = { text: cell, line: i + 1 });
    }
  });
  return [...shown, ...blocks];
}

const walk = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

/** Every file whose words can show on a launch page. */
export async function launchFiles(root = ROOT) {
  const { isLaunchPath } = await import(pathToFileURL(join(root, "lib/launch.ts")).href);
  const cache = new Map();
  const files = new Set();
  for (const page of pageFiles(root)) {
    if (!isLaunchPath(routeFromPageFile(page).replace(/\[[^\]]+\]/g, "x"))) continue;
    for (const f of importClosure(routeEntryFiles(page, root), root, cache)) files.add(f);
  }
  for (const dir of CONTENT_DIRS) for (const f of walk(join(root, dir))) if (/\.mdx?$/.test(f)) files.add(f.slice(root.length + 1).replaceAll("\\", "/"));
  return [...files].filter((f) => !NOT_COPY.test(f)).sort();
}

/** Unregistered sentences in one tree, keyed by their normalised words. */
export async function unregistered(root = ROOT) {
  const registered = registeredBy(JSON.parse(readFileSync(join(root, "content/claims/register.json"), "utf8")).claims);
  const found = new Map();
  let checked = 0;
  for (const file of await launchFiles(root)) {
    const source = readFileSync(join(root, file), "utf8");
    for (const { text, line } of /\.mdx?$/.test(file) ? markdownBlocks(source) : copyBlocks(file, source, { whole: true })) {
      for (const sentence of sentences(text)) {
        const key = normalise(sentence);
        checked++;
        if (!found.has(key) && !registered(sentence)) found.set(key, { file, line, sentence });
      }
    }
  }
  return { found, checked };
}

/** The base branch's files in a temporary folder, for reading only. */
export async function withBase(ref, use, root = ROOT) {
  const dir = mkdtempSync(join(tmpdir(), "kw-base-"));
  try {
    const tar = execFileSync("git", ["-C", root, "archive", ref], { maxBuffer: 2 ** 30 });
    execFileSync("tar", ["-x", "-C", dir], { input: tar });
    return await use(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function main() {
  const args = process.argv.slice(2);
  const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : null;
  if (args.includes("--base") && !base) throw new Error("--base needs a branch or commit");
  const { found, checked } = await unregistered();
  const old = base ? (await withBase(base, unregistered)).found : found;
  const fresh = [...found].filter(([key]) => !old.has(key)).map(([, v]) => v);
  const at = (p) => `${p.file}:${p.line} "${p.sentence.slice(0, 200)}"`;
  if (args.includes("--list")) for (const p of found.values()) console.log(`  ○ ${at(p)}`);
  const total = `${found.size} older sentences on launch pages aren't in the claims register (${checked} read)`;
  const md = ["### Unregistered wording", ""];
  if (fresh.length) {
    console.error(`Unregistered wording FAILED: ${fresh.length} new sentence(s) aren't in the claims register.\n${fresh.map((p) => `  ✖ ${at(p)}`).join("\n")}\nAdd each to content/claims/register.json as pending. Only its approver marks it approved.`);
    md.push(`**${fresh.length} new sentence(s) to register** as pending:`, "", ...fresh.map((p) => `- \`${p.file}:${p.line}\` ${p.sentence.slice(0, 200)}`));
    process.exitCode = 1;
  } else {
    console.log(`✓ No new unregistered wording. ${total}.`);
    md.push(`No new ones. ${total}.`);
  }
  if (process.env.GATE_OUT) writeFileSync(join(process.env.GATE_OUT, "wording.md"), md.join("\n") + "\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
