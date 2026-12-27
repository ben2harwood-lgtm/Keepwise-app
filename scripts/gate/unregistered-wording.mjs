#!/usr/bin/env node
/**
 * 10/10 gate: flags sentences on launch pages that the claims register doesn't hold.
 *   node scripts/gate/unregistered-wording.mjs                 count them (never fails)
 *   node scripts/gate/unregistered-wording.mjs --base <ref>    fail on any that <ref> didn't already have
 *   add --list to print every one, old and new
 * It reads source files, so it needs no build and also sees states a crawl misses, such as errors and closed panels.
 * What already sits anywhere on the base branch is reported but doesn't fail, so moving code never does. Opening a page
 * or a feature is different: its unregistered sentences count as new, because readers see them for the first time. Comparing with
 * the base, not a saved list, means nobody can add a sentence to an exceptions file, and pull requests never clash.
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
import { generateCapabilityIndex } from "../../features/_shell/generate-index.mjs";

/** Folders shown to readers that pages load by name, so imports don't lead to them. */
export const CONTENT_DIRS = ["content/evidence", "lib/member/data", "content/guides", "content/playbooks", "content/platforms", "content/agebands", "content/currency", "content/research/library", "content/research/digests", "content/research/briefs"];
/** Folders that show only on /research and the pages below it. They count once any of those is on the launch list. */
const RESEARCH = /^content\/research\//;
/** Data the app imports that isn't page copy: the register itself, generated indexes and check settings. */
const NOT_COPY = /^(content\/claims\/|scripts\/|lib\/member\/data\/provenance\.json)|\.generated\.|\.(css|scss|d\.ts)$/;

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
  const blank = (m) => m.replace(/[^\n]/g, " ");
  const body = copyBlocks("x.md", source)[0].text.replace(/\{?\/\*[\s\S]*?\*\/\}?|<!--[\s\S]*?-->/g, blank);
  body.replace(/<\/?[A-Z]\w*(?:[^>"]|"[^"]*")*>/g, (tag, at) => {
    for (const m of tag.matchAll(/\s[a-z]\w*="([^"]*\s[^"]*)"/g)) blocks.push({ text: m[1], line: body.slice(0, at + m.index).split("\n").length });
    return blank(tag);
  }).split("\n").forEach((raw, i) => {
    const line = raw.trim();
    if (!line || /^(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||import\s|export\s)/.test(line)) block = null;
    if (!line || /^(import|export)\s/.test(line)) return;
    for (const cell of line.startsWith("|") ? line.split("|") : [line.replace(/^(#{1,6}|[-*+]|\d+[.)]|>)\s+/, "")]) {
      if (block && !line.startsWith("|")) block.text += ` ${cell}`;
      else blocks.push(block = { text: cell, line: i + 1 });
    }
  });
  return [...shown, ...blocks];
}

const walk = (dir) => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

const tree = (root, dir) => walk(join(root, dir)).map((f) => f.slice(root.length + 1).replaceAll("\\", "/"));
const copyFiles = (files) => [...files].filter((f) => /\.(tsx?|jsx?|mjs|json|mdx?)$/.test(f) && !NOT_COPY.test(f)).sort();

export async function launchPages(root = ROOT) {
  const { isLaunchPath } = await import(pathToFileURL(join(root, "lib/launch.ts")).href);
  return pageFiles(root).filter((page) => isLaunchPath(routeFromPageFile(page).replace(/\[[^\]]+\]/g, "x")));
}

const contentDirs = async (root) => {
  const research = (await launchPages(root)).some((page) => /^\/research(\/|$)/.test(routeFromPageFile(page)));
  return CONTENT_DIRS.filter((dir) => research || !RESEARCH.test(dir));
};

/** Every file whose words can show on these pages. */
export function filesFor(pages, root = ROOT) {
  const cache = new Map();
  return copyFiles(new Set(pages.flatMap((page) => [...importClosure(routeEntryFiles(page, root), root, cache)])));
}

/**
 * The features switched on for release. Pages reach them only through features/_shell/generated-index.ts, which isn't
 * committed, so a fresh checkout has none: write it first, or every word on a feature page would be missed.
 */
export async function openFeatures(root = ROOT) {
  if (!existsSync(join(root, "features/_shell"))) return [];
  const index = readFileSync(await generateCapabilityIndex(pathToFileURL(join(root, "features/"))), "utf8");
  return [...index.matchAll(/directory: "([^"]+)"/g)].map((m) => m[1]);
}

/** Every file whose words can show in these features, whether or not a launch page imports them. */
function featureFiles(features, root) {
  const entries = features.flatMap((name) => [`features/${name}/manifest.ts`, `features/${name}/ui/index.tsx`]);
  return copyFiles(importClosure(entries.filter((f) => existsSync(join(root, f))), root));
}

/** Every file whose words can show at launch: the pages, features, content loaded by name, and HTML sent by a route. */
export async function launchFiles(root = ROOT) {
  const features = featureFiles(await openFeatures(root), root); // First, because it writes the index the pages import.
  const html = tree(root, "app").filter((f) => /\/route\.tsx?$/.test(f) && readFileSync(join(root, f), "utf8").includes("text/html"));
  return copyFiles(new Set([...filesFor(await launchPages(root), root), ...features, ...html, ...(await contentDirs(root)).flatMap((dir) => tree(root, dir))]));
}

/** Every sentence in these files, keyed by its normalised words. */
export function sentencesIn(files, root = ROOT) {
  const all = new Map();
  for (const file of files) {
    const source = readFileSync(join(root, file), "utf8");
    for (const { text, line } of /\.mdx?$/.test(file) ? markdownBlocks(source) : copyBlocks(file, source, { whole: true })) {
      for (const sentence of sentences(text)) if (!all.has(normalise(sentence))) all.set(normalise(sentence), { file, line, sentence });
    }
  }
  return all;
}

const claimsIn = (root) => JSON.parse(readFileSync(join(root, "content/claims/register.json"), "utf8")).claims;

/** Sentences in these files that the register doesn't hold. */
export function unregistered(files, root = ROOT) {
  const registered = registeredBy(claimsIn(root));
  const all = sentencesIn(files, root);
  return { found: new Map([...all].filter(([, v]) => !registered(v.sentence))), checked: all.size };
}

/** Sentences `root` shows that aren't registered and weren't already there, unregistered, at `ref`. */
export async function compare(ref, root = ROOT) {
  const { found, checked } = unregistered(await launchFiles(root), root);
  const pages = await launchPages(root);
  return withBase(ref, async (base) => {
    const shown = await launchFiles(base);
    const before = new Set(await launchPages(base));
    const dirsBefore = await contentDirs(base);
    const openedDirs = (await contentDirs(root)).filter((dir) => !dirsBefore.includes(dir));
    const featuresBefore = await openFeatures(base);
    const openedFeatures = (await openFeatures(root)).filter((name) => !featuresBefore.includes(name));
    const opened = new Set([...filesFor(pages.filter((page) => !before.has(page)), root), ...featureFiles(openedFeatures, root), ...copyFiles(openedDirs.flatMap((dir) => tree(root, dir)))]
      .filter((f) => !shown.includes(f)));
    const there = sentencesIn(shown, base);
    const anywhere = sentencesIn(copyFiles(["app", "components", "features", "lib", "content"].flatMap((dir) => tree(base, dir))), base);
    // Only a claim that was removed or reworded can turn an old registered sentence into an unregistered one, so ask
    // the slow question, whether the base register held it, only of sentences that touch such a claim.
    const now = new Set(claimsIn(root).filter((c) => c.status !== "withdrawn").flatMap(claimText).map(normalise));
    const gone = claimsIn(base).filter((c) => c.status !== "withdrawn").flatMap(claimText).map(normalise).filter((l) => l && !now.has(l));
    const heldByBase = registeredBy(claimsIn(base));
    const wasRegistered = (key, sentence) => gone.some((l) => ` ${key} `.includes(` ${l} `) || ` ${l} `.includes(` ${key} `)) && heldByBase(sentence);
    const oldText = [...anywhere.keys()].join("\n");
    // A word swapped for a value, such as {price}, leaves a gap. The words around it are still the old sentence.
    const oldWithGap = ({ sentence }) => {
      const parts = sentence.split("…").map(normalise).filter(Boolean);
      const old = parts.join("\\b.*\\b");
      return sentence.includes("…") && parts.join(" ").split(" ").length >= 4 && new RegExp(`^${old}\\b|\\b${old}$`, "m").test(oldText);
    };
    const fresh = [...found].filter(([key, v]) => wasRegistered(key, v.sentence)
      || !there.has(key) && (opened.has(v.file) || !(anywhere.has(key) || oldWithGap(v)))).map(([, v]) => v);
    return { found, checked, fresh };
  }, root);
}

/** The base branch's files in a temporary folder, for reading only. */
export async function withBase(ref, read, root = ROOT) {
  const dir = mkdtempSync(join(tmpdir(), "kw-base-"));
  try {
    const tar = execFileSync("git", ["-C", root, "archive", ref], { maxBuffer: 2 ** 30 });
    execFileSync("tar", ["-x", "-C", dir], { input: tar });
    return await read(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

async function main() {
  const args = process.argv.slice(2);
  const base = args.includes("--base") ? args[args.indexOf("--base") + 1] : null;
  if (args.includes("--base") && !base) throw new Error("--base needs a branch or commit");
  const root = args.includes("--root") ? resolve(args[args.indexOf("--root") + 1]) : ROOT; // Another checkout, for tests.
  const { found, checked, fresh = [] } = base ? await compare(base, root) : unregistered(await launchFiles(root), root);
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
