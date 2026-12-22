/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-23", "astraReview": "docs/astra/<name>.json"
 * Ben still reads the lines in BEN_READS, after Astra. Those claims say approvedBy "Ben" and name astraReview too, so the
 * two decisions stay apart. Course and Academy lines also need their age-group review (age-group-review.mjs), and two of
 * Astra's jobs read them, so astraReview lists both files.
 *
 * Nobody types a verdict. docs/astra/originals/ holds the text sent and Astra's answer, both unchanged. The answer lists line
 * numbers, and this check reads the verdicts from it:
 *     PASSED: D1.1-D1.3, D1.5
 *     FAILED: D1.4
 *     NOT CHECKED: D1.6
 * Only a line under PASSED, and under neither of the others, has passed. A Claude review never counts as Astra's.
 *
 * docs/astra/<name>.json ties those line numbers to claims. Each entry fixes the claim's id, pages, scope and exact words in
 * order, so a pass can't be used for another plan, page or age. Any change to them needs a new check.
 *     { "checker": "Astra", "model": "GPT-6.2 Astra", "answeredAt": "2026-12-23T09:10:00Z", "job": 1,
 *       "sent": { "file": "docs/astra/originals/<name>.md", "sha256": "..." }, "answer": { "file": "...", "sha256": "..." },
 *       "delivered": { "by": "Ben", "message": "<link to the message in which Ben handed over the answer>" },
 *       "compared": { "by": "Claude reviewer B", "writer": "Claude writer A", "on": "2026-12-23" },
 *       "replaces": ["docs/astra/<earlier>.json"],
 *       "claims": [{ "id": "CLM-1234", "surfaces": ["/guides/x"], "scope": "...", "lines": [{ "text": "...", "item": "D1.1" }] }] }
 * "job" is for files that hold several jobs, each with its own line numbers. "compared" names an independent reviewer who set
 * the saved answer beside the one in Ben's message, and found it whole and unchanged and its findings in step with its lists.
 * This check can't open that message, so the record means "Astra's review, copied and compared by <name>".
 *
 * A failed line blocks every approved claim with those words, whoever approved it, until a later answer that names the
 * earlier file under "replaces" passes them. Ben can also overrule it: "benOverrules": ["docs/astra/<name>.json"].
 * Nothing in docs/astra/ may be edited or removed once merged: node scripts/astra-approval.mjs --base HEAD^1
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { realDay } from "./age-group-review.mjs";
import { claimText } from "./approved-wording.mjs";

const DIR = "docs/astra";
const FILE = /^docs\/astra\/[\w-][\w.-]*\.json$/;
const ORIGINAL = /^docs\/astra\/originals\/[\w-][\w.-]*\.md$/;
const RULE_DAY = "2026-12-22";
/** From this day, a line Ben reads needs Astra's pass first. Earlier approvals stand as they are. */
const ASTRA_FIRST = "2026-12-23";

/** To change what Ben reads, change this list. It errs towards Ben. It can't judge meaning, so people must too. */
export const BEN_READS = [
  { why: "emergency wording", words: /\b(?:999|112|101|111|159|116 ?123|0800|0808|nine nine nine|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|helplines?|crisis|in danger|immediate (?:danger|harm)|happening now|first hour|not breathing|difficulty breathing|(?:struggling|trouble) (?:to )?breath\w*|unconscious|poison\w*|a ?& ?e|silent solution|(?:press|dial|tap)\b[^.\n]{0,20}\b55|missing (?:child(?:ren)?|person|teen\w*)|(?:child|son|daughter|teen\w*)\b[^.\n]{0,20}\bmissing|report\w*\b[^.\n]{0,40}\bmissing)\b/i },
  { why: "child-safety wording", words: /\b(?:abus\w*|groom\w*|sextort\w*|blackmail\w*|nudes?|naked|sexual\w*|sext\w*|intimate|porn\w*|nudif\w*|suicid\w*|self\W*harm\w*|hurt(?:ing)? (?:yourself|themselves|himself|herself)|harm (?:young people|children|a child|your child)|end (?:your|their|my) life|undress\w*|indecent\w*|(?:not|isn.?t) (?:your|their|the child.?s) fault|(?:not|won.?t be) in trouble|done nothing wrong|meet(?:ing)? (?:them|up)|(?:private|sexy|fake) (?:pictures?|photos?|videos?|images?)|more (?:pictures?|photos?|images?)|adult you trust|trusted adult|overdos\w*|kill\w*|violen\w*|threat\w*|exploit\w*|radicali\w*|safeguard\w*|(?:cyber)?bull(?:y|ies|ied|ying)|predator\w*|traffick\w*|weapons?|eating disorder\w*|strangers?|unsafe|harass\w*|coerc\w*|secret (?:chats?|friend\w*|messages?|conversations?)|(?:keep|kept|keeping)\b[^.\n]{0,60}\b(?:secret|between (?:us|you)))\b/i,
    // Guides and scripts on these subjects, whatever words a line uses.
    places: /(?:^|\/)(?:ai-)?(?:nudify|deepfake|sextortion|sexting|grooming|self-harm|cyberbullying|disclosure|pornography|radicalisation|doxxing)[\w-]*(?:\.\w+|\/|$|[?#])/i },
  { why: "wording about Ben", words: /\b(?:ben|founder|director)\b/i, places: /(?:^|\/)(?:about|trust\/people)\b/i },
  { why: "a final legal, emergency or privacy page", places: /(?:^|\/)(?:privacy|terms|emergency|first-hour|offline)(?![\w-])|offline emergency page|^lib\/signpost\.ts$/i },
  // Ben held the first five by name. CLM-2023 answers a request for a child's picture in words too ordinary to match. The
  // last two are the notices of what the app keeps offline (lib/household/offline-copy.ts).
  { why: "a line held for Ben by name", ids: new Set(["CLM-853", "CLM-854", "CLM-863", "CLM-864", "CLM-869", "CLM-2023", "CLM-399-001", "CLM-399-002"]) },
];

/** Without invisible characters and odd spaces, which would hide a word or make identical lines look different. */
const clean = (text) => String(text ?? "").normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
/** Also as a page would show it, so "9&#57;9" reads as 999. */
const shown = (text) => clean(String(text ?? "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&amp;/g, "&").replace(/&(?:nbsp|ensp|emsp|thinsp);/g, " ").replace(/&(?:zwnj|zwj|shy);/g, ""));
const letters = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Why Ben must read this claim, or null. */
export function benReads(claim) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  if (claim.reader !== undefined) return "it is marked for Ben to read"; // For meaning that no word list can spot.
  const text = claimText(claim).map(shown).join("\n");
  const rule = BEN_READS.find(({ words, places, ids }) => words?.test(text) || ids?.has(claim.id)
    || (places && [...claim.surfaces, ...(claim.sources ?? [])].some((place) => places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}

const sentences = (text) => text.split(/(?<=[.?!:])\s+/);
/** Whether the text is the whole line, or whole sentences of it in order. Part of a sentence can mean something else. */
function within(line, text, same = (value) => value) {
  const [all, part] = [sentences(line).map(same), sentences(text).map(same)];
  return same(line) === same(text) || all.some((_, i) => part.every((one, j) => one && one === all[i + j]));
}
/** The words as sent, with only line breaks and spacing evened out. Nothing else about them may differ for a pass. */
const spaced = (text) => String(text).replace(/\s+/g, " ").trim();
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ID = "[A-Z]+\\d+(?:\\.\\d+)?[a-z]?";
/** E1 to E3, D1.1-D1.3 or D1.1-3 as single line numbers, or null when it isn't one line or a run of them. */
function run(text) {
  const [, prefix, from, letter, endPrefix, to] = /^([A-Z]+(?:\d+\.)?)(\d+)([a-z]?)(?:\s*(?:-|\u2013|to)\s*([A-Z]+(?:\d+\.)?)?(\d+))?$/.exec(text) ?? [];
  if (!prefix || (endPrefix && endPrefix !== prefix) || (to && (letter || +to < +from || to - from > 5000))) return null;
  return to ? Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${+from + i}`) : [`${prefix}${from}${letter}`];
}

/** Line numbers under each verdict in Astra's own answer. The PASSED list must be numbers only. Anything else is a problem. */
function verdicts(answer) {
  const found = { passed: new Set(), failed: new Set(), "not checked": new Set(), unclear: [] };
  const seen = new Set();
  let label = null;
  const take = (list) => {
    const bare = list.replace(/\([^()]*\)/g, " ").replace(/[*_`|]/g, " ").trim().replace(/^[-:]\s*/, "").replace(/[.;,\s]+$/, "");
    if (!bare || /^none$/i.test(bare)) return;
    const runs = label === "passed" ? bare.split(/\s*[,;]\s*(?:and\s+)?/)
      // Finding numbers such as J01-3 aren't lines.
      : bare.replace(/\bJ\d+-\d+\b/g, " ").match(new RegExp(`\\b${ID}(?:\\s*(?:-|\u2013|to)\\s*(?:${ID}|\\d+))?`, "g")) ?? [bare];
    for (const one of runs) {
      const items = run(one.trim());
      if (items) for (const item of items) found[label].add(item);
      else found.unclear.push(one);
    }
  };
  for (const line of answer.split("\n")) {
    const [, start, rest] = /^[\s>*_`#|-]*(PASSED|FAILED|NOT CHECKED)\b[*_`]*(.*)$/.exec(line) ?? [];
    if (start) {
      label = start.toLowerCase();
      seen.add(label);
      take(rest);
    } else if (label && new RegExp(`^[\\s>*_\`|-]*${ID}\\b`).test(line)) take(line.replace(/^[\s>|*-]+/, ""));
    else if (line.trim()) label = null;
  }
  if (seen.size !== 3) found.unclear.push("it must have a PASSED, a FAILED and a NOT CHECKED list");
  return found;
}

/** Only this job's part of a file that holds several, because each job numbers its own lines. */
function jobPart(text, job) {
  if (job === undefined) return text;
  const lines = text.split("\n");
  const starts = lines.flatMap((line, i) => /^#{1,2} job \d+\b/i.test(line) ? [i] : []);
  const mine = starts.filter((i) => new RegExp(`^#{1,2} job ${Number(job)}\\b`, "i").test(lines[i]));
  return mine.length === 1 ? lines.slice(mine[0], starts.find((i) => i > mine[0])).join("\n") : "";
}

/** One record, with what Astra's answer says about each line that was sent. */
function read(root, path) {
  const problems = [];
  let record;
  try { record = JSON.parse(readFileSync(join(root, path), "utf8")); } catch { return { problems: [`${path} is not JSON`], items: new Map(), at: NaN }; }
  const need = (ok, problem) => { if (!ok) problems.push(`${path} ${problem}`); };
  need(record.checker === "Astra" && /\bAstra\b/.test(record.model ?? ""), 'must have checker "Astra" and name the Astra model that answered');
  const at = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z$/.test(record.answeredAt ?? "") && realDay(record.answeredAt.slice(0, 10)) ? Date.parse(record.answeredAt) : NaN;
  need(!Number.isNaN(at), 'needs answeredAt, such as "2026-12-23T09:10:00Z"');
  need(record.delivered?.by === "Ben" && /^https:\/\/claude\.ai\/\S+$/.test(record.delivered?.message ?? ""), "must link the message in which Ben handed over the answer");
  const { by, writer, on } = record.compared ?? {};
  const name = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  need(name(by).length > 2 && name(writer).length > 2 && name(by) !== name(writer), "must name who compared the saved answer with Ben's message, and that can't be its writer");
  need(realDay(on) && on >= String(record.answeredAt).slice(0, 10), "must give the day it was compared, on or after the answer");
  const original = (label) => {
    const { file, sha256 } = record[label] ?? {};
    if (!ORIGINAL.test(file ?? "") || !existsSync(join(root, file))) { need(false, `must name the original "${label}" file in ${DIR}/originals/`); return ""; }
    const bytes = readFileSync(join(root, file));
    need(createHash("sha256").update(bytes).digest("hex") === sha256, `gives a different fingerprint from ${file}`);
    const part = jobPart(bytes.toString("utf8"), record.job);
    need(part, `has no single "Job ${record.job}" in ${file}`);
    return part;
  };
  const [sent, answer] = [original("sent"), verdicts(original("answer"))];
  for (const part of answer.unclear) need(false, `has an answer that can't be read: "${part}"`);
  const items = new Map();
  let page = "";
  for (const line of sent.split("\n")) {
    page = /^#+ (?:Page [A-Z]+\d+: |keepwise\.uk(?=\/))(\/[^\s:]*)/.exec(line)?.[1] ?? page;
    const [, item, words] = new RegExp(`^\\[(${ID})\\] (?:\\((?:heading|title)\\) )?(.+)$`).exec(line) ?? [];
    if (!item) continue;
    const text = words.replace(/<(?:\/|https?:|tel:|sms:|mailto:)[^>]*>/g, ""); // The addresses noted beside links.
    need(!items.has(item), `sent two lines numbered ${item}`);
    const failed = answer.failed.has(item);
    items.set(item, { text: spaced(text), page, failed, passed: answer.passed.has(item) && !failed && !answer["not checked"].has(item) });
  }
  for (const item of [...answer.passed, ...answer.failed, ...answer["not checked"]]) need(items.has(item), `has a verdict on ${item}, which wasn't sent`);
  need(Array.isArray(record.claims) && (record.replaces === undefined || Array.isArray(record.replaces)), "needs a list of claims, and replaces must be a list");
  return { record, items, at, problems };
}

/** Every record, named or not, so a failure can't be left out. `files` caches them. */
function records(root, files) {
  if (!files.has(DIR)) files.set(DIR, new Map((existsSync(join(root, DIR)) ? readdirSync(join(root, DIR)) : []).filter((name) => name !== "originals")
    .map((name) => [`${DIR}/${name}`, read(root, `${DIR}/${name}`)])));
  return files.get(DIR);
}

const reviewFiles = (claim) => Array.isArray(claim.astraReview) ? claim.astraReview : [claim.astraReview];

/** Problems with one pass this claim names: Astra passed these exact words, for this claim, on these pages. */
function passProblems(claim, all, name) {
  const file = String(name ?? "");
  if (!FILE.test(file)) return [`astraReview must name a .json file in ${DIR}/`];
  if (!all.has(file)) return [`${file} does not exist`];
  const { record, items, problems } = all.get(file);
  if (problems.length) return problems;
  if (claim.courseCopyFile) return [`its wording is in ${claim.courseCopyFile}, which this check can't match to Astra's answer`];
  const found = record.claims.filter((one) => one?.id === claim.id);
  if (found.length !== 1) return [`${file} must list ${claim.id} once`];
  const [{ lines = [], surfaces, scope }] = found;
  const out = [];
  if (!sameList(surfaces, claim.surfaces) || scope !== claim.scope) out.push(`${file} checked it for other pages or another scope`);
  if (!sameList(lines.map((line) => line.text), claimText(claim))) out.push(`${file} checked other words, or the same words in another order`);
  for (const { text, item } of lines) {
    const line = items.get(item);
    if (!line || !within(line.text, spaced(text))) out.push(`${file}: line ${item} of the text sent is not "${text}"`);
    else if (!line.passed) out.push(`${file}: Astra did not pass ${item}: "${text}"`);
    else if (!claim.surfaces.includes(line.page)) out.push(`${file}: line ${item} was checked on ${line.page}, which isn't one of this claim's pages`);
  }
  if (record.compared.on > claim.approvedOn) out.push(`the approval must not come before ${file} was compared`);
  return out;
}

/** Problems with an approved claim. Failures come first, whoever approved it. */
export function astraProblems(claim, { root, today, files: cache = new Map() }) {
  const all = records(root, cache);
  const problems = [...all.values()].flatMap((one) => one.problems);
  const reason = benReads(claim);
  const byAstra = claim.approvedBy === "Astra";
  if (byAstra && reason) problems.push(`Ben must read this one: ${reason}`);
  if (byAstra && (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY)) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);
  const needed = byAstra || claim.astraReview !== undefined || (reason && claim.approvedOn >= ASTRA_FIRST);
  const files = needed ? reviewFiles(claim) : [];
  const pass = files.flatMap((file) => passProblems(claim, all, file));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it.
  if (needed && claim.audienceReviews && new Set(files).size < 2) pass.push("a course or Academy line needs a pass from both of Astra's jobs, so astraReview must list two files");
  problems.push(...pass);
  const own = pass.length ? [] : files.map((file) => all.get(file));
  const overrules = Array.isArray(claim.benOverrules) ? claim.benOverrules : [];
  if (claim.benOverrules !== undefined && (byAstra || !overrules.length || !overrules.every((file) => all.has(file)))) problems.push("only a claim Ben approved can list benOverrules, and each must be a file in docs/astra/");
  const texts = claimText(claim).map(shown);
  for (const [file, { items, at, record }] of all) {
    const later = own.some((one) => one.record.replaces?.includes(file) && one.at > at);
    const overruled = overrules.includes(file) && claim.approvedOn >= String(record?.answeredAt).slice(0, 10);
    if (later || overruled) continue;
    for (const [item, { text, failed }] of items) {
      if (failed && texts.some((one) => within(shown(text), one, letters) || within(one, shown(text), letters))) problems.push(`Astra failed ${item} in ${file}: "${text}"`);
    }
  }
  return [...new Set(problems)];
}

/** Files in docs/astra/ that this branch changed or removed. New ones are fine. */
export const changedHistory = (root, base) => execFileSync("git", ["diff", "--no-renames", "--diff-filter=a", "--name-only", base, "HEAD", "--", DIR], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[process.argv.indexOf("--base") + 1];
  if (!process.argv.includes("--base") || !base) throw new Error("Name the commit to compare with: --base HEAD^1");
  const changed = changedHistory(join(dirname(fileURLToPath(import.meta.url)), ".."), base);
  if (changed.length) {
    console.error(`Astra's records can't be edited or removed. Add a new one instead:\n${changed.map((file) => `  ✖ ${file}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log("✓ No Astra record was edited or removed.");
}
