#!/usr/bin/env node
/**
 * 10/10 gate: claims lint (Part A). Reads the words a person sees on public pages and fails on:
 *  1. Claims KeepWise must never make: "safe/safer", "protected", "guarantee", detecting deepfakes or scams,
 *     "AI-proof" and other "-proof" words. A negation earlier in the same sentence clears a match
 *     ("we never say it keeps anyone safe"), as in lib/content-lint.mjs.
 *  2. Fake urgency (DMCC Act 2024): hurry, last chance, "only 3 left", "offer ends tonight", countdowns.
 *  3. Numbers and comparisons that aren't in the claims register: percentages, £ millions and billions,
 *     "1 in 4", "3 times more", "better/cheaper/faster than". A figure passes when its sentence is the wording of
 *     a register claim (content/claims/register.json) that lists this file as a source.
 * A real deadline or a sourced line that trips a rule goes in scripts/gate/claims-allow.json with a reason; that
 * file is legal copy (Tier 2), so a second model reviews every entry.
 *
 *   node scripts/gate/claims-lint.mjs                       # every public copy file
 *   node scripts/gate/claims-lint.mjs --base origin/ultimate # fail only on files this branch changed; list the rest
 */
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from "node:fs";
import { join, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, changedFiles } from "./routes.mjs";
import { copyBlocks } from "./copy-text.mjs";

// Public pages only: KeepWise's own words to someone who hasn't joined. The member library under content/ teaches
// about scams and dark patterns (it quotes "last chance" banners on purpose) and has its own source and review
// process, so it is out of scope here until member screens join the gate.
export const SCAN_DIRS = ["app", "components"];
export const SCAN_FILES = ["lib/offer.ts", "lib/pricing.ts", "lib/legal.ts", "lib/brand.ts", "lib/quiz-data.ts", "lib/signpost.ts"];
const EXTS = new Set([".ts", ".tsx", ".md", ".mdx", ".json"]);
const SKIP = [/^app\/api\//, /^app\/admin\//, /^app\/skins\//, /^app\/library\/(?!page\.tsx$)/, /^app\/account\//, /\.test\.tsx?$/, /\/fixtures\//, /\/__tests__\//, /^content\/claims\//, /\.d\.ts$/,
  /^features\/[^/]+\/(?:logic|engine|data|schema)\//, /generated/];

export const NEVER = [
  { rule: "never-claim", label: "\"safe\" as an outcome", re: /\b(?:keeps?|keeping|kept|stays?|staying|be|being|is|are|feel|feels|totally|completely|fully|100%|always|truly|perfectly|guaranteed)\s+(?:\w+\s+){0,2}safe\b(?!\s+in\s+Education)/gi },
  { rule: "never-claim", label: "\"safer\" as an outcome", re: /\bsafer\b(?!\s+Internet)/gi },
  { rule: "never-claim", label: "\"protected\"", re: /\bprotected\b/gi },
  { rule: "never-claim", label: "protects you/your family", re: /\bprotects?\s+(?:you|your|them|everyone|families|kids|children|grandparents|against)\b/gi },
  { rule: "never-claim", label: "\"guarantee\"", re: /\bguarantee(?:s|d)?\b/gi },
  { rule: "never-claim", label: "detects deepfakes or scams", re: /\bdetect(?:s|ed|ing|ion|or)?\b[^.!?]{0,30}?\b(?:deep\s?fakes?|ai[\s-]fakes?|fakes?|scams?|fraud|clon(?:ed|es?)\s+voices?)\b/gi },
  { rule: "never-claim", label: "catches/stops every scam", re: /\b(?:spots?|catch(?:es)?|blocks?|stops?|prevents?)\s+(?:every|all|any)\s+(?:\w+\s+)?(?:scams?|fakes?|deepfakes?|frauds?)\b/gi },
  { rule: "never-claim", label: "\"-proof\"", re: /\b(?:ai|scam|hack|fraud|deep\s?fake|future|predator|kid|child)[\s-]?proof\b/gi },
  { rule: "fake-urgency", label: "hurry / act now", re: /\b(?:hurry|act\s+now|act\s+fast|don'?t\s+miss\s+out|selling\s+fast|before\s+it'?s\s+too\s+late|last\s+chance)\b/gi },
  { rule: "fake-urgency", label: "limited time / ends soon", re: /\b(?:limited[\s-]time|(?:offer|sale|price|deal|discount)s?\s+(?:ends?|expires?|closes?)|ends?\s+(?:tonight|today|soon|at\s+midnight))\b/gi },
  { rule: "fake-urgency", label: "scarcity count", re: /\b(?:only\s+\d+\s+(?:left|remaining|places|spots|memberships)|\d+\s+(?:places|spots|memberships)\s+left|almost\s+gone|countdown)\b/gi },
];

export const FIGURES = [
  { label: "percentage", re: /\b\d[\d,.]*\s?(?:%|per\s?cent\b)/gi },
  { label: "£ millions or billions", re: /£\s?\d[\d,.]*\s?(?:bn|m|k|million|billion|thousand)\b/gi },
  { label: "millions or billions", re: /\b\d[\d,.]*\s?(?:million|billion)\b/gi },
  { label: "N in N", re: /\b\d+\s+(?:in|out\s+of)\s+(?:every\s+)?\d+\b/gi },
  { label: "times more", re: /\b\d+(?:\.\d+)?\s?(?:x|times)\s+(?:more|less|fewer|likelier|as\s+likely|faster|cheaper|higher)\b/gi },
  { label: "comparison", re: /\b(?:better|faster|cheaper|smarter|easier|stronger|more\s+accurate)\s+than\b/gi },
];

export const NEGATION = /\b(?:no|not|never|without|cannot|can't|won't|don't|doesn't|isn't|aren't|nor|none|nothing|neither)\b|n't\b|n’t\b/i;

function walk(dir, out) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const e of readdirSync(abs)) {
    const rel = `${dir}/${e}`;
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, out);
    else if (EXTS.has(extname(e))) out.push(rel);
  }
  return out;
}

export function copyFiles() {
  const files = SCAN_DIRS.flatMap((d) => walk(d, [])).concat(SCAN_FILES.filter((f) => existsSync(join(ROOT, f))));
  return files.filter((f) => !SKIP.some((re) => re.test(f)));
}

/** Sentence around index i in text. */
function sentenceAt(text, i) {
  const start = Math.max(text.lastIndexOf(".", i - 1), text.lastIndexOf("!", i - 1), text.lastIndexOf("?", i - 1)) + 1;
  const ends = [".", "!", "?"].map((c) => text.indexOf(c, i)).filter((n) => n >= 0);
  const end = ends.length ? Math.min(...ends) + 1 : text.length;
  return { start, text: text.slice(start, end).trim() };
}

/**
 * @param {string} file @param {string} source
 * @param {{ register?: any, allow?: {file?: string, phrase: string, reason: string}[] }} ctx
 */
export function lintCopy(file, source, ctx = {}) {
  const claims = (ctx.register?.claims ?? []).filter((c) => c.status !== "withdrawn" && (c.sources ?? []).includes(file));
  const allow = (ctx.allow ?? []).filter((a) => !a.file || a.file === file);
  const problems = [];
  for (const block of copyBlocks(file, source)) {
    const text = block.text;
    const lineAt = (i) => block.line + (text.slice(0, i).match(/\n/g)?.length ?? 0);
    const allowed = (sentence, match) => allow.some((a) => sentence.toLowerCase().includes(a.phrase.toLowerCase()) || match.toLowerCase() === a.phrase.toLowerCase());
    for (const { rule, label, re } of NEVER) {
      for (const m of text.matchAll(re)) {
        const s = sentenceAt(text, m.index);
        if (NEGATION.test(text.slice(s.start, m.index))) continue;
        if (allowed(s.text, m[0])) continue;
        problems.push({ file, line: lineAt(m.index), rule, label, match: m[0], sentence: s.text.slice(0, 200) });
      }
    }
    for (const { label, re } of FIGURES) {
      for (const m of text.matchAll(re)) {
        const s = sentenceAt(text, m.index);
        const norm = (x) => x.replace(/\s+/g, " ").trim();
        if (claims.some((c) => norm(c.wording).includes(norm(m[0])) && (norm(text).includes(norm(c.wording)) || norm(c.wording).includes(norm(s.text))))) continue;
        if (allowed(s.text, m[0])) continue;
        problems.push({ file, line: lineAt(m.index), rule: "unregistered-figure", label, match: m[0], sentence: s.text.slice(0, 200) });
      }
    }
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const bi = args.indexOf("--base");
  const changed = bi >= 0 ? new Set(changedFiles(args[bi + 1])) : null;
  const register = JSON.parse(readFileSync(join(ROOT, "content/claims/register.json"), "utf8"));
  const allow = JSON.parse(readFileSync(join(ROOT, "scripts/gate/claims-allow.json"), "utf8")).allow;
  const all = copyFiles().flatMap((f) => lintCopy(f, readFileSync(join(ROOT, f), "utf8"), { register, allow }));
  const blocking = changed ? all.filter((p) => changed.has(p.file)) : all;
  const elsewhere = changed ? all.filter((p) => !changed.has(p.file)) : [];
  const fmt = (p) => `  ✖ ${p.file}:${p.line} [${p.rule}: ${p.label}] "${p.match}" in: ${p.sentence}`;
  const md = ["### Claims lint", ""];
  if (blocking.length) {
    console.error(`Claims lint FAILED: ${blocking.length} problem(s) in files this change touches.\n${blocking.map(fmt).join("\n")}`);
    md.push(`**${blocking.length} to fix** in files this change touches:`, "", ...blocking.map((p) => `- \`${p.file}:${p.line}\` ${p.rule}, ${p.label}: "${p.match}"`));
    process.exitCode = 1;
  } else {
    console.log(`✓ Claims lint passed${changed ? " for the files this change touches" : ""}.`);
    md.push(`Passed${changed ? " for the files this change touches" : ""}.`);
  }
  if (elsewhere.length) {
    const files = [...new Set(elsewhere.map((p) => p.file))];
    console.log(`  ○ ${elsewhere.length} older problem(s) in ${files.length} file(s) this change doesn't touch. They block the next PR that edits those files.`);
    md.push("", `${elsewhere.length} older problems sit in ${files.length} files this change doesn't touch; they block the next PR that edits them.`);
  }
  const out = process.env.GATE_OUT;
  if (out) writeFileSync(join(out, "claims.md"), md.join("\n") + "\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
