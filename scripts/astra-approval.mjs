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
 * Only a line under PASSED, and under neither of the others, has passed. PASSED holds numbers only, a list ends at an empty
 * line, and an empty list says "none". The text sent has "### Page D1: /guides", or several pages with "; " between them, then
 * "[D1.1] the exact words". Every original file, and every job in it with verdicts, needs a record. A Claude review never
 * counts as Astra's.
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
 * earlier file under "replaces" passes them. Ben can also overrule it, for a claim Ben approves: "benOverrules": ["docs/astra/<name>.json"].
 * If Ben approved the claim before that answer, "overruledOn" gives the day Ben overruled it, and approvedOn stays as it was.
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
  { why: "emergency wording", words: /\b(?:999|112|101|111|159|116 ?123|0800|0808|nine nine nine|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|report harmful content|helplines?|crisis|in danger|immediate (?:danger|harm)|happening now|first hour|not breathing|difficulty breathing|(?:struggling|trouble) (?:to )?breath\w*|unconscious|poison\w*|a ?& ?e|(?:go|get|take \w+) (?:straight |back )?to (?:the |a )?hospital|silent solution|(?:5|five) twice|(?:press|dial|tap)\b[^.\n]{0,20}\b55|missing (?:child(?:ren)?|person|teen\w*)|(?:child|son|daughter|teen\w*)\b[^.\n]{0,20}\bmissing|report\w*\b[^.\n]{0,40}\bmissing)\b/i },
  { why: "child-safety wording", words: /\b(?:abus\w*|groom\w*|sextort\w*|blackmail\w*|nudes?|naked|sexual\w*|sext\w*|intimate|porn\w*|nudif\w*|suicid\w*|self\W*harm\w*|hurt(?:ing)? (?:yourself|themselves|himself|herself)|harm (?:young people|children|a child|your child)|end (?:your|their|my) life|undress\w*|indecent\w*|(?:not|isn.?t) (?:your|their|the child.?s) fault|(?:not|won.?t be) in trouble|done nothing wrong|meet(?:ing)? (?:them|up)|(?:private|sexy|fake) (?:pictures?|photos?|videos?|images?)|more (?:pictures?|photos?|images?)|adult you trust|trusted adult|overdos\w*|kill\w*|violen\w*|threat\w*|exploit\w*|radicali\w*|safeguard\w*|(?:cyber)?bull(?:y|ies|ied|ying)|predator\w*|traffick\w*|weapons?|eating disorder\w*|strangers?|(?:partner|ex)\b[^.\n]{0,30}\blive with|(?:afraid|scared|frightened) of (?:them|him|her|someone|a person|your|their)|unsafe|harass\w*|coerc\w*|private from|secret (?:chats?|friend\w*|messages?|conversations?)|(?:keep|kept|keeping)\b[^.\n]{0,60}\b(?:secret|between (?:us|you)))\b/i,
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
const ENTITIES = { quot: "\"", apos: "'", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", pound: "\u00a3", nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", zwnj: "", zwj: "", shy: "", lt: "<", gt: ">", amp: "&" };
/** As a page shows it: no tags, the number in a <Tel n="999" /> link, and "9&#57;9" reads as 999. */
const rendered = (text) => String(text ?? "").replace(/<Tel n="([\d ]+)" ?\/>/g, "$1").replace(/<\/?(?:br|div|h\d|li|ol|p|ul)\b[^>]*>/gi, " ").replace(/<\/?(?:a|b|em|i|span|strong|sub|sup|u)\b[^>]*>/gi, "")
  .replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, n, hex, name) => name ? ENTITIES[name] ?? all : String.fromCodePoint(n ? +n : parseInt(hex, 16)));
const shown = (text) => clean(rendered(text));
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

const sentences = (text) => text.split(/(?<=[.?!])\s+/);
/** Whether the text is the whole line, or whole sentences of it in order. Part of a sentence can mean something else. */
function within(line, text, same = (value) => value) {
  const [all, part] = [sentences(line).map(same), sentences(text).map(same)];
  return same(line) === same(text) || all.some((_, i) => part.every((one, j) => one && one === all[i + j]));
}
/** The parts of a line between values put in when the page is shown ("…"), as letters only. Short parts match too much. */
const parts = (text) => text.split(/\u2026|\.{3}/).map(letters).filter((part) => part.length >= 12);
/** For failures only: whether one holds any part of the other. Blocking too much is safe, but a failure that misses its claim isn't. */
const overlaps = (one, line) => parts(one).some((part) => letters(line).includes(part)) || parts(line).some((part) => letters(one).includes(part));
/** With only line breaks and spacing evened out. For a pass, nothing else may differ between what was sent and what a page shows. */
const spaced = (text) => String(text).replace(/\s+/g, " ").trim();
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ID = "[A-Z]+\\d+(?:\\.\\d+)?[a-z]?";
/** E1 to E3, D1.1-D1.3 or D1.1-3 as single line numbers, or null when it isn't one line or a run of them. */
function run(text) {
  const [, prefix, from, letter, endPrefix, to] = /^([A-Z]+(?:\d+\.)?)(\d+)([a-z]?)(?:\s*(?:-|\u2013|to)\s*([A-Z]+(?:\d+\.)?)?(\d+))?$/.exec(text) ?? [];
  if (!prefix || (endPrefix && endPrefix !== prefix) || (to && (letter || +to < +from || to - from > 5000))) return null;
  return to ? Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${+from + i}`) : [`${prefix}${from}${letter}`];
}

/** The other parts of an answer, which end a list. */
const NEXT_PART = /^(JOB|VERSION|MODEL|VERDICT|FINDINGS|ANSWERS|LINE RECORD|MISSING|LATER|SOURCES|DISAGREEMENTS|END OF)\b[^:\d]{0,40}(?:\([^()]*\)\s*)?(?::|$)/i;
/** Parts that can name a line without finding fault with it, such as an answer about a line that is fine, or an idea for later. */
const NO_FAULT = /^(?:JOB|VERSION|MODEL|VERDICT|ANSWERS|LINE RECORD|LATER|SOURCES|END OF)$/i;
/** What ends FINDINGS, MISSING or DISAGREEMENTS. A finding has lines of its own, such as "Sources:" or "Later versions:", which don't. */
const AFTER_FAULTS = /^(?:FINDINGS|ANSWERS|LINE RECORD|MISSING|LATER|DISAGREEMENTS|END OF)\b/;
/**
 * Line numbers under each verdict in one job of Astra's answer, or null when it has no lists. A list ends at an empty line.
 * PASSED may hold only numbers. The other two may add remarks in brackets, and a line number in a remark counts too. What can't be read for certain is
 * a problem, because a failure lost here would look like a pass. A line named under FINDINGS or MISSING hasn't passed,
 * whatever the PASSED list says. ANSWERS and LATER aren't read: whoever compares the answer must check that they agree with the lists.
 */
function verdicts(answer) {
  const lists = {};
  const found = { passed: new Set(), failed: new Set(), "not checked": new Set(), unclear: [], remarked: [] };
  const anyRun = () => new RegExp(`\\b${ID}(?:\\s*(?:-|\u2013|to)\\s*(?:${ID}|\\d+))?(?![\\w-])`, "g");
  const anyId = () => new RegExp(ID, "g"); // A run over two pages or written backwards, such as D1.5-D1.1, stays a pair until read() has the lines sent.
  let label = null;
  let ended = false;
  let part = "";
  for (const raw of answer.split(/\r?\n/)) {
    const line = raw.replace(/[*_`]/g, "").replace(/^[\s>|#-]+/, "").trim();
    const [, start, rest] = /^(PASSED|FAILED|NOT CHECKED)(?:\s*\(\d+\))?\s*(?::\s*(.*))?$/.exec(line) ?? [];
    if (start) {
      label = start.toLowerCase();
      ended = false;
      if (label in lists) found.unclear.push(`a second ${start} list`);
      lists[label] = rest ?? "";
    } else if (NEXT_PART.test(line)) {
      label = null;
      if (!/^(?:FINDINGS|MISSING|DISAGREEMENTS)$/i.test(part) || AFTER_FAULTS.test(line)) part = NEXT_PART.exec(line)[1];
    }
    else if (label && !line) ended = Boolean(lists[label]);
    else if (label && !ended && !/^\s*#/.test(raw)) lists[label] += ` ${line.replace(/^\d+[.)]\s+/, "")}`;
    else if ((label || /^(?:PASSED|FAILED|NOT CHECKED)\b/.test(line)) && anyRun().test(line)) found.unclear.push(line);
    if (!label && !NO_FAULT.test(part)) {
      for (const one of line.replace(/\bJ\d+[-\u2010-\u2015]\d+\b/g, " ").match(anyRun()) ?? []) for (const item of run(one) ?? [one.match(anyId())]) found.remarked.push(["not checked", item]);
    }
  }
  if (!Object.keys(lists).length) return null;
  for (const name of ["passed", "failed", "not checked"]) {
    if (!(name in lists)) { found.unclear.push(`it has no ${name.toUpperCase()} list`); continue; }
    const list = lists[name].replace(/\bJ\d+[-\u2010-\u2015]\d+\b/g, " ").trim().replace(/[.,;]$/, ""); // Finding numbers aren't lines.
    if (/^none(?:\s*\([^()\d]*\))?$/i.test(list)) continue;
    let outside = list;
    if (name !== "passed") for (let before = ""; before !== outside;) [before, outside] = [outside, outside.replace(/\([^()]*\)/g, " ")];
    const runs = name === "passed" ? list.split(/\s*[,;]\s*/) : outside.match(anyRun()) ?? [];
    const left = name === "passed" ? "" : outside.replace(anyRun(), " ");
    if (!runs.length || !/^(?:[\s,;]|\b(?:and|lines?)\b)*$/i.test(left)) found.unclear.push(`${name.toUpperCase()}: ${list}`);
    // A remark can name another line, or something like PS5, so it only counts if a line with that number was sent.
    if (name !== "passed") for (const one of list.match(anyRun()) ?? []) for (const item of run(one) ?? [one.match(anyId())]) found.remarked.push([name, item]);
    for (const one of runs) {
      const items = run(one.trim());
      if (items) for (const item of items) found[name].add(item);
      else found.unclear.push(one);
    }
  }
  return found;
}

/** A file cut into its jobs, because each job numbers its own lines. A file with no "Job" headings is one part. */
function jobsIn(text) {
  const lines = text.split(/\r?\n/);
  const starts = lines.flatMap((line, i) => /^#{1,2} job \d+\b/i.test(line) ? [i] : []);
  if (!starts.length) return [{ job: undefined, text }];
  return [{ job: undefined, text: lines.slice(0, starts[0]).join("\n") }, ...starts.map((from, i) => ({ job: Number(/\d+/.exec(lines[from])[0]), text: lines.slice(from, starts[i + 1]).join("\n") }))];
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
    const parts = jobsIn(bytes.toString("utf8")).filter(({ job }) => job === record.job);
    need(parts.length === 1, `must name one job in ${file}, or none if it has no jobs`);
    return parts.length === 1 ? parts[0].text : "";
  };
  const [sent, answer] = [original("sent"), verdicts(original("answer")) ?? { passed: new Set(), failed: new Set(), "not checked": new Set(), unclear: ["it has no lists"], remarked: [] }];
  for (const part of answer.unclear) need(false, `has an answer that can't be read: "${part}"`);
  const order = [...sent.matchAll(new RegExp(`^\\[(${ID})\\] `, "gm"))].map(([, item]) => item);
  answer.remarked = answer.remarked.flatMap(([verdict, one]) => {
    if (!Array.isArray(one)) return [[verdict, one]];
    const at = one.map((item) => order.indexOf(item)).filter((i) => i >= 0);
    return order.slice(Math.min(...at), Math.max(...at) + 1).map((item) => [verdict, item]);
  });
  const items = new Map();
  let pages = [];
  for (const line of sent.split(/\r?\n/)) {
    pages = /^#+ Page [A-Z]+\d+: (.+?)\s*$/.exec(line)?.[1].split("; ") ?? pages;
    const [, item, words] = new RegExp(`^\\[(${ID})\\] (?:\\((?:heading|title)\\) )?(.+)$`).exec(line) ?? [];
    if (!item) continue;
    const text = words.replace(/ ?<(?:[/#]|https?:|tel:|sms:|mailto:)[^>]*>/g, ""); // Link addresses noted beside the words.
    need(!items.has(item), `sent two lines numbered ${item}`);
    for (const [verdict, other] of answer.remarked) if (other === item) answer[verdict].add(item);
    const failed = answer.failed.has(item);
    items.set(item, { text: spaced(text), pages, failed, passed: answer.passed.has(item) && !failed && !answer["not checked"].has(item) });
  }
  for (const item of [...answer.passed, ...answer.failed, ...answer["not checked"]]) need(items.has(item), `has a verdict on ${item}, which wasn't sent`);
  need(Array.isArray(record.claims) && (record.replaces === undefined || Array.isArray(record.replaces)), "needs a list of claims, and replaces must be a list");
  return { record, items, at, problems };
}

/** Answers and texts that no record covers, whole or for one job, because a failure in them would go unread. */
function uncovered(root, all) {
  const dir = join(root, DIR, "originals");
  const done = [...all.values()].map(({ record }) => record).filter(Boolean);
  return (existsSync(dir) ? readdirSync(dir) : []).flatMap((name) => {
    const file = `${DIR}/originals/${name}`;
    const using = done.filter((record) => record.sent?.file === file || record.answer?.file === file);
    if (!using.length) return [`${file} is not named by any record`];
    if (!using.some((record) => record.answer?.file === file)) return [];
    return jobsIn(readFileSync(join(root, file), "utf8")).filter(({ job, text }) => verdicts(text) && !using.some((record) => record.job === job))
      .map(({ job }) => `${file} has verdicts ${job === undefined ? "outside its jobs" : `in Job ${job}`} that no record covers`);
  });
}

/** Every record, named or not, so a failure can't be left out. `files` caches them. */
function records(root, files) {
  if (files.has(DIR)) return files.get(DIR);
  const all = new Map((existsSync(join(root, DIR)) ? readdirSync(join(root, DIR)) : []).filter((name) => name !== "originals")
    .map((name) => [`${DIR}/${name}`, read(root, `${DIR}/${name}`)]));
  files.set(DIR, { all, problems: [...[...all.values()].flatMap((one) => one.problems), ...uncovered(root, all)] });
  return files.get(DIR);
}

/** Whether a page sent is one of the claim's pages. "[x]" stands for one part of an address, and an age's folder for its lessons. */
function onPage(surface, page) {
  if (surface === page || (/^\/library\/(?:academy|advanced)\/[^/]+$/.test(surface) && page.startsWith(`${surface}/`))) return true;
  const [wanted, given] = [surface.split("/"), page.split("/")];
  return surface.startsWith("/") && wanted.length === given.length && wanted.every((part, i) => part === given[i] || (/^\[[\w-]+\]$/.test(part) && given[i]));
}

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
  const pages = new Set([...items.values()].flatMap((line) => line.pages));
  for (const surface of claim.surfaces) if (![...pages].some((page) => onPage(surface, page))) out.push(`${file}: ${surface} is not one of the pages sent`);
  for (const { text, item } of lines) {
    const line = items.get(item);
    if (!line || !within(line.text, spaced(rendered(text)))) out.push(`${file}: line ${item} of the text sent is not "${text}"`);
    else if (!line.passed) out.push(`${file}: Astra did not pass ${item}: "${text}"`);
    else if (!claim.surfaces.some((surface) => line.pages.some((page) => onPage(surface, page)))) out.push(`${file}: line ${item} was checked on ${line.pages.join("; ")}, which isn't one of this claim's pages`);
  }
  if (record.compared.on > claim.approvedOn) out.push(`the approval must not come before ${file} was compared`);
  return out;
}

/** Problems with an approved claim, whoever approved it. */
export function astraProblems(claim, { root, today, files: cache = new Map() }) {
  const { all, problems: broken } = records(root, cache);
  const problems = [...broken];
  const reason = benReads(claim);
  const byAstra = claim.approvedBy === "Astra";
  if (byAstra && reason) problems.push(`Ben must read this one: ${reason}`);
  if (byAstra && (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY)) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);

  const texts = claimText(claim).map(shown);
  const same = (one, line) => within(shown(line), one, letters) || within(one, shown(line), letters);
  const failedBy = (one, line) => same(one, line) || overlaps(one, shown(line));
  const overrules = Array.isArray(claim.benOverrules) ? claim.benOverrules : [];
  const overruledOn = claim.overruledOn ?? claim.approvedOn;
  if (claim.overruledOn !== undefined && (!overrules.length || !realDay(claim.overruledOn) || claim.overruledOn > today || claim.overruledOn < claim.approvedOn)) problems.push("overruledOn must be a real day from approvedOn to today, beside benOverrules");
  if (claim.benOverrules !== undefined && (byAstra || !overrules.length || !overrules.every((file) => all.has(file) && overruledOn >= String(all.get(file).record?.answeredAt).slice(0, 10)))) {
    problems.push(`only a claim Ben approved can list benOverrules, and each must be an earlier file in ${DIR}/`);
  }
  // Ben can overrule a failure on a line that Astra never passed, but Astra must have given a verdict on all of it.
  const judged = overrules.flatMap((file) => [...(all.get(file)?.items.values() ?? [])]).filter((line) => (line.passed || line.failed) && claim.surfaces?.some((surface) => line.pages.some((page) => onPage(surface, page))));
  const overruled = judged.some((line) => line.failed && texts.some((one) => failedBy(one, line.text))) && texts.every((one) => judged.some((line) => within(shown(line.text), one, letters)));

  const needed = byAstra || claim.astraReview !== undefined || (reason && claim.approvedOn >= ASTRA_FIRST && !overruled);
  const files = !needed ? [] : Array.isArray(claim.astraReview) ? claim.astraReview : [claim.astraReview];
  const pass = files.flatMap((file) => passProblems(claim, all, file));
  const own = pass.length ? [] : files.map((file) => all.get(file));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it.
  if (needed && claim.audienceReviews && !pass.length && new Set(own.map(({ record }) => `${record.answer.sha256} ${record.job}`)).size < 2) pass.push("a course or Academy line needs a pass from two of Astra's jobs, so astraReview must list a file for each");
  problems.push(...pass);

  for (const [file, { items, at }] of all) {
    if (overrules.includes(file) || own.some((one) => one.record.replaces?.includes(file) && one.at > at)) continue;
    for (const [item, { text, failed }] of items) if (failed && texts.some((one) => failedBy(one, text))) problems.push(`Astra failed ${item} in ${file}: "${text}"`);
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
