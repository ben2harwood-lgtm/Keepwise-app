/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-23", "astraReview": "docs/astra/<name>.json"
 * Ben still reads the lines in BEN_READS, after Astra. Those claims say approvedBy "Ben" and name astraReview too, so the
 * two decisions stay apart. Course and Academy lines also need their age-group review (age-group-review.mjs), and two of
 * Astra's jobs read them, one for safety and one for teaching, whoever approves the line. So astraReview lists both files.
 *
 * Nobody types a verdict. docs/astra/originals/ holds the text sent (<name>.sent.md) and Astra's answer (<name>.answer.md),
 * both unchanged. One job sent has one answer: a second answer needs a new job. The answer lists line numbers, and this check reads the verdicts from it:
 *     PASSED: D1.1-D1.3, D1.5
 *     FAILED: D1.4
 *     NOT CHECKED: D1.6
 * Only a line under PASSED, and under neither of the others, has passed. PASSED holds numbers only, a list ends at an empty
 * line, and an empty list says "none". The text sent has "### Page D1: /guides/x", or several pages with "; " between them, then
 * "(CLM-1234. ...)" to name the claim, then "[D1.1] the exact words" of its lines. J is kept for finding numbers. A claim's words
 * must have passed as whole numbered lines, on every page it lists, and under its own id if the job named one. A pass for "/guides/[slug]" covers no
 * guide by name, because Astra didn't see them. A line sent that Astra gave no verdict on counts as failed. Every original file, every job in it with
 * verdicts and every finished run in a log needs a record. A Claude review never counts as Astra's.
 *
 * docs/astra/<name>.json ties those line numbers to claims. Each entry fixes the claim's id, pages, scope and exact words in
 * order, so a pass can't be used for another plan, page or age. Any change to them needs a new check.
 *     { "checker": "Astra", "model": "gpt-6.3-astra", "answeredAt": "2026-12-28T22:10:00Z", "job": 1,
 *       "sent": { "file": "docs/astra/originals/<name>.sent.md", "sha256": "..." }, "answer": { "file": "docs/astra/originals/<name>.answer.md", "sha256": "..." },
 *       "delivered": { "by": "Codex run", "run": "A01", "log": { "file": "docs/astra/originals/<name>.log.json", "sha256": "..." } },
 *       "compared": { "by": "Claude reviewer B", "writer": "Claude writer A", "at": "2026-12-28T23:00:00Z", "files": ["<sent sha256>", "<answer sha256>"] },
 *       "replaces": ["docs/astra/<earlier>.json"],
 *       "claims": [{ "id": "CLM-1234", "surfaces": ["/guides/x"], "scope": "...", "lines": [{ "text": "...", "items": ["D1.1"] }],
 *         "distinct": [{ "file": "docs/astra/<other>.json", "item": "D2.1", "why": "That line tells people to share it. This one tells them not to." }] }] }
 * "job" is for files that hold several jobs, each with its own line numbers. Whether a job read for safety or for teaching comes
 * from the heading of the text sent, never from the record.
 * "delivered" ties the answer to the text it answers. The program that asked Astra writes the log: { "runs": [{ "run": "A01",
 * "sent": "<sha256>", "answer": "<sha256>", "answeredAt": "2026-12-28T22:10:00Z" }] }. The record's time must be the log's. A job with pictures also names a folder on the computer that ran it, so it has
 * "sentCommon" too: the fingerprint of the same text with our shared folder's name in its place. Save that copy here.
 * "compared" names an independent reviewer who set both saved files beside the log, found them whole and
 * unchanged, and found each claim's scope and pages right. This check can't judge a scope, so the record
 * means "Astra's review, copied and compared by <name>".
 * A line named in a finding fails, and one named in an answer or under MISSING wasn't checked, whatever the PASSED list says. That
 * includes a page named whole ("page D1") and small letters ("d1.1"). A line number that wasn't sent stops the record. There is
 * no way to explain one away: send the line again. Only LATER may name one freely.
 *
 * A failed line blocks every approved claim with those words, on any page and whoever approved it, until a later answer that names
 * the earlier file under "replaces" passes them. Nobody can overrule it here, Ben included: change the words, or send them again
 * with the reason. A failure that only looks like this claim's words, because one holds part of the other or has a value left
 * out, blocks it too, until a pass for this claim says under "distinct" why they aren't the same.
 * Ben's approvals from before this rule are in docs/astra-before.json, with a fingerprint of their words, their pages and
 * their scope. A new page or scope is a new use, and needs Astra's pass.
 * Nothing in docs/astra/ may be edited or removed once merged: node scripts/astra-approval.mjs --base HEAD^1
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { realDay } from "./age-group-review.mjs";
import { claimText, fingerprint } from "./approved-wording.mjs";

const DIR = "docs/astra";
const FILE = /^docs\/astra\/[\w-][\w.-]*\.json$/;
const ORIGINAL = {
  sent: /^docs\/astra\/originals\/[\w-][\w.-]*\.sent\.md$/,
  answer: /^docs\/astra\/originals\/[\w-][\w.-]*\.answer\.md$/,
  log: /^docs\/astra\/originals\/[\w-][\w.-]*\.log\.json$/,
};
const RULE_DAY = "2026-12-22";
/** From this day, a line Ben reads needs Astra's pass first. Earlier approvals stand if docs/astra-before.json lists them. */
const ASTRA_FIRST = "2026-12-23";
const HERE = dirname(fileURLToPath(import.meta.url));
let earlier;
const approvedBefore = () => (earlier ??= JSON.parse(readFileSync(join(HERE, "../docs/astra-before.json"), "utf8")));

/** To change what Ben reads, change this list. It errs towards Ben. It can't judge meaning, so people must too. */
export const BEN_READS = [
  { why: "emergency wording", words: /\b(?:999|112|(?<!lesson |unit |part )101|111|159|116 ?\d{3}|080[08][\d ]*|nine nine nine|9\W9\W9|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|report harmful content|helplines?|crisis|in danger|immediate (?:danger|harm)|happening now|first hour|not breathing|difficulty breathing|(?:struggling|trouble) (?:to )?breath\w*|unconscious|poison\w*|a ?& ?e|(?:go|get|take \w+) (?:straight |back )?to (?:the |a )?hospital|silent solution|(?:5|five) twice|(?:press|dial|tap)\b[^.\n]{0,20}\b55|missing (?:child(?:ren)?|person|people|teen\w*)|(?:run|ran|running) away|runaway\w*|(?:child|son|daughter|teen\w*)\b[^.\n]{0,20}\bmissing|report\w*\b[^.\n]{0,40}\bmissing)\b/i },
  { why: "child-safety wording", words: /\b(?:abus\w*|groom\w*|sextort\w*|blackmail\w*|nudes?|naked|sexual\w*|sext\w*|intimate|porn\w*|nudif\w*|suicid\w*|self\W*harm\w*|hurt(?:ing)? (?:yourself|themselves|himself|herself)|harm (?:young people|children|a child|your child)|end (?:your|their|my) life|undress\w*|indecent\w*|(?:not|isn.?t) (?:your|their|the child.?s) fault|(?:not|won.?t be) in trouble|done nothing wrong|meet(?:ing)? (?:them|up)|(?:private|sexy|fake) (?:pictures?|photos?|videos?|images?)|more (?:pictures?|photos?|images?)|adult you trust|trusted adult|overdos\w*|kill\w*|violen\w*|threat\w*|exploit\w*|radicali\w*|safeguard\w*|(?:cyber)?bull(?:y|ies|ied|ying)|predator\w*|traffick\w*|weapons?|eating disorder\w*|strangers?|(?:partner|ex)\b[^.\n]{0,30}\blive with|(?:afraid|scared|frightened) of (?:them|him|her|someone|a person|your|their)|unsafe|harass\w*|stalk\w*|knife|knives|stab(?:bed|bing)?|drinks? spiked|spiked drinks?|hurt(?:ing)? (?:you|them|someone)|hurt at home|coerc\w*|private from|secret (?:chats?|friend\w*|messages?|conversations?)|(?:keep|kept|keeping)\b[^.\n]{0,60}\b(?:secret|between (?:us|you)))\b/i,
    // Guides and scripts on these subjects, whatever words a line uses. A test holds every guide on a safety topic to this list.
    places: /(?:^|\/)[\w-]*(?:nudif|deepfake|sextort|sexting|groom|self-harm|suicid|bullying|disclosure|pornograph|radicali|doxx|livestream|abuse|running-away|runaway|missing|stalk|exploit|coerci|violence)[\w-]*(?:\.\w+|\/|$|[?#])/i },
  // Every guide, playbook and platform page is listed in docs/astra-ordinary-pages.json once a person has judged that it isn't a
  // safety page. One that isn't listed goes to Ben, whatever its name.
  { why: "on a guide that nobody has listed as ordinary", pages: true },
  { why: "wording about Ben", words: /\b(?:ben|founder|director)\b/i, places: /(?:^|\/)(?:about|trust\/people)\b/i },
  { why: "a final legal, emergency or privacy page", places: /(?:^|\/)(?:privacy|terms|emergency|first-hour|offline)(?![\w-])|offline emergency page|^lib\/signpost\.ts$/i },
  // Ben held the first five by name. CLM-2023 answers a request for a child's picture in words too ordinary to match. The
  // last two are the notices of what the app keeps offline (lib/household/offline-copy.ts).
  { why: "a line held for Ben by name", ids: new Set(["CLM-853", "CLM-854", "CLM-863", "CLM-864", "CLM-869", "CLM-2023", "CLM-399-001", "CLM-399-002"]) },
];

/** Raised and lowered text, marked so that "2<sup>3</sup>" and "2\u00b3" match each other but never "23". */
const RAISED = "\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079";
const LOWERED = "\u2080\u2081\u2082\u2083\u2084\u2085\u2086\u2087\u2088\u2089";
const digits = (from, mark) => (run) => `${mark}${[...run].map((one) => from.indexOf(one)).join("")}${mark}`;
const marked = (text) => text.replace(/<sup\b[^>]*>(.*?)<\/sup>/gis, "^$1^").replace(/<sub\b[^>]*>(.*?)<\/sub>/gis, "~$1~")
  .replace(new RegExp(`[${RAISED}]+`, "g"), digits(RAISED, "^")).replace(new RegExp(`[${LOWERED}]+`, "g"), digits(LOWERED, "~"));
/** Without invisible characters and odd spaces, which would hide a word or make identical lines look different. */
const clean = (text) => String(text ?? "").normalize("NFKC").replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, "").replace(/\s+/g, " ").trim();
const ENTITIES = { quot: "\"", apos: "'", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", pound: "\u00a3", nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", zwnj: "", zwj: "", shy: "", lt: "<", gt: ">", amp: "&" };
/** What closes a tag, which looks like an address noted in a job. */
const CLOSING = /^\/(?:a|b|br|div|em|h\d|i|li|ol|p|span|strong|sub|sup|u|ul)$/i;
const ANCHOR = /<a((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^{}]*\}))?)*)\s*>(.*?)<\/a>/gis;
/** Where the one address in a link's tag leads, or null when it isn't written out in full. */
function address(tag) {
  const all = [...tag.matchAll(/\s([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(["'`])([^"'`{}]*)\4\s*\}|(\{[^{}]*\})))?/g)].filter(([, name]) => name.toLowerCase() === "href");
  return all.length === 1 ? all[0][2] ?? all[0][3] ?? all[0][5] ?? null : null;
}
/**
 * Every link as the words up to its end and where it leads, or null when one can't be read. A page shows only the words, so a link
 * must stand after the same words in the job. One that rings the very number before it needs no note.
 */
function links(text) {
  const mark = (to) => `\u0001${to.trim()}\u0002`;
  let unread = false;
  const raw = String(text ?? "").replace(ANCHOR, (_all, tag, words) => {
    const to = address(tag);
    unread ||= to === null;
    return `${words}${mark(to ?? "")}`;
  }).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_all, words, to) => `${words}${mark(to)}`)
    .replace(/ ?<((?:[/#]|https?:|tel:|sms:|mailto:)[^>]*)>/gi, (all, to) => (CLOSING.test(to) ? all : mark(to)));
  if (unread || /<a\b/i.test(raw)) return null;
  const digits = (number) => number.replace(/[^\d+*#]/g, "").replace(/^\+44/, "0");
  const parts = raw.split(/\u0001([^\u0002]*)\u0002/);
  return parts.flatMap((to, i) => {
    if (i % 2 === 0) return [];
    const words = rendered(parts.slice(0, i).filter((_, at) => at % 2 === 0).join("")).trimEnd();
    if (/^tel:/i.test(to) && digits(to.slice(4)) === digits(/\d[\d ]*$/.exec(words)?.[0] ?? "")) return [];
    return [`${letters(words)} ${to}`];
  });
}
/** As a page shows it: no tags, the number in a <Tel n="999" /> link, and "9&#57;9" reads as 999. */
const rendered = (text) => marked(String(text ?? "")).replace(/<Tel n="([\d ]+)" ?\/>/g, "$1").replace(/<\/?(?:br|div|h\d|li|ol|p|ul)\b[^>]*>/gi, " ").replace(/<\/?(?:a|b|em|i|span|strong|u)\b[^>]*>/gi, "")
  .replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, n, hex, name) => name ? ENTITIES[name] ?? all : String.fromCodePoint(n ? +n : parseInt(hex, 16)));
/** Keeps each answer, because every approved claim is compared with every line Astra failed. */
const remember = (make) => { const kept = new Map(); return (text) => { if (!kept.has(text)) kept.set(text, make(text)); return kept.get(text); }; };
const shown = remember((text) => clean(rendered(text)));
/** Letters and digits only. A point inside a number stays, so £9.99 is never £999. */
const letters = remember((text) => text.toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/(?<=\d)\.(?=\d)/g, "\u00b7").replace(/[^\p{L}\p{N}\u00b7]+/gu, ""));

let ordinary;
/** Whether a page is a guide, playbook or platform page that isn't listed as ordinary. A pattern such as /guides/[slug] or /guides/*, or a description such as "Every guide", covers them all. */
function unlisted(place) {
  if (/^(?:https?:\/\/[^/]+)?\/(?:guides|library|playbooks|platforms)\/.*[^\w/#?&=.-]/.test(place)) return true;
  const [, kind, name] = /(?:^\/|^https?:\/\/[^/]+\/|\/library\/|^content\/(?=.*\.mdx))(guides|playbooks|platforms)\/([\w-]+)/.exec(place) ?? [];
  ordinary ??= new Set(JSON.parse(readFileSync(join(HERE, "../docs/astra-ordinary-pages.json"), "utf8")).pages);
  return Boolean(kind) && !ordinary.has(`${kind}/${name}`);
}

/** Why Ben must read this claim, or null. */
export function benReads(claim) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  if (claim.reader !== undefined) return "it is marked for Ben to read"; // For meaning that no word list can spot.
  const text = claimText(claim).map(shown).join("\n");
  const rule = BEN_READS.find(({ words, places, ids, pages }) => words?.test(text) || ids?.has(claim.id) || (pages && ([...claim.surfaces, ...(claim.sources ?? [])].some(unlisted) || claim.surfaces.some((place) => /^(?!\/|https?:).*\b(?:guide|playbook|platform)s?\b/i.test(place))))
    || (places && [...claim.surfaces, ...(claim.sources ?? [])].some((place) => places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}

const sentences = remember((text) => text.split(/(?<=[.?!])\s+/));
/** For failures only: whether the text is the whole line, or whole sentences of it in order. */
function within(line, text, same = (value) => value) {
  const [all, part] = [sentences(line).map(same), sentences(text).map(same)];
  return same(line) === same(text) || all.some((_, i) => part.every((one, j) => one && one === all[i + j]));
}
/** Where a page puts a value in: "\u2026", "...", "[date]" or "${name}". */
const GAP = /\u2026|\.{3}|\[[\w ]{1,30}\]|\$\{[^}]*\}/;
const pieces = remember((text) => text.split(GAP).map(letters));
/** Whether a line with values left out, such as "Pay £\u2026 now.", or one sentence of it, could be the other line or a sentence of that. */
const filled = (gapped, line) => GAP.test(gapped) && [gapped, ...sentences(gapped)].some((text) => {
  const bits = pieces(text);
  if (bits.length < 2 || bits.join("").length < 3) return false;
  return [line, ...sentences(line)].some((one) => {
    const whole = letters(one);
    const last = whole.length - bits.at(-1).length;
    let from = bits[0].length;
    if (!whole.startsWith(bits[0]) || !whole.endsWith(bits.at(-1)) || last < from) return false;
    for (const bit of bits.slice(1, -1)) {
      const found = whole.indexOf(bit, from);
      if (found < 0 || found + bit.length > last) return false;
      from = found + bit.length;
    }
    return true;
  });
});
/** For failures only: whether one holds a long part of the other. That can also be a line that says the opposite. */
const overlaps = (one, line) => [[one, line], [line, one]].some(([a, b]) => pieces(a).some((part) => part.length >= 12 && letters(b).includes(part)));
/** With only line breaks and spacing evened out. For a pass, nothing else may differ between what was sent and what a page shows. */
const spaced = (text) => marked(String(text)).replace(/\s+/g, " ").trim();
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const ID = "[A-Z]+\\d+(?:\\.\\d+)?[a-z]?";
/** E1 to E3, D1.1-D1.3 or D1.1-3 as single line numbers, or null when it isn't one line or a run of them. */
function run(text) {
  const [, prefix, from, letter, endPrefix, to] = /^([A-Z]+(?:\d+\.)?)(\d+)([a-z]?)(?:\s*(?:[-\u2010-\u2015]|to)\s*([A-Z]+(?:\d+\.)?)?(\d+))?$/.exec(text) ?? [];
  if (!prefix || (endPrefix && endPrefix !== prefix) || (to && (letter || +to < +from || to - from > 5000))) return null;
  return to ? Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${+from + i}`) : [`${prefix}${from}${letter}`];
}

const byNumber = new Intl.Collator("en", { numeric: true }).compare;

/** The other parts of an answer, which end a list. */
const NEXT_PART = /^(JOB|VERSION|MODEL|VERDICT|FINDINGS|ANSWERS|LINE RECORD|MISSING|LATER|SOURCES|DISAGREEMENTS|END OF)\b[^:\d]{0,40}(?:\([^()]*\)\s*)?(?::|$)/i;
/** Parts that can name a line without finding fault with it, such as an idea for later. Any other part, named or not, finds fault. */
const NO_FAULT = /^(?:LATER|END OF)$/i;
/** Labels that cover their own line and start no part, because a finding or an answer can hold one. */
const OWN_LINE = /^(?:JOB|VERSION|MODEL|SOURCES)\b|^LATER\b[^:]*:\s*\S/i;
/** What ends FINDINGS, MISSING or DISAGREEMENTS. A finding has lines of its own, such as "Sources:" or "Later versions:", which don't. */
const AFTER_FAULTS = /^(?:FINDINGS|ANSWERS|LINE RECORD|MISSING|LATER|DISAGREEMENTS|END OF)\b/;
/**
 * Line numbers under each verdict in one job of Astra's answer, or null when it has no lists. A list ends at an empty line.
 * PASSED may hold only numbers. The other two may add remarks in brackets, and a line number in a remark counts too. What can't be read for certain is
 * a problem, because a failure lost here would look like a pass. A line named under MISSING wasn't checked, whatever the PASSED
 * list says. LATER isn't read. read() says what happens to a line that passed and is named anywhere else.
 */
function verdicts(answer) {
  const lists = {};
  const found = { passed: new Set(), failed: new Set(), "not checked": new Set(), unclear: [], remarked: [] };
  const anyRun = () => new RegExp(`\\b${ID}(?:\\s*(?:[-\u2010-\u2015]|to)\\s*(?:${ID}|\\d+))?(?![\\w-])`, "g");
  /** Outside the lists people also write "d1.1", so small letters before a number with a point count too. Addresses of web pages don't. */
  const spoken = (text) => text.replace(/\]\([^)]*\)/g, "] ").replace(/https?:\/\/\S+/g, " ").replace(/\bJ\d+[-\u2010-\u2015]\d+\b/gi, " ")
    .replace(/\b[a-z]+\d+\.\d+[a-z]?\b/gi, (one) => one.slice(0, -1).toUpperCase() + one.slice(-1).toLowerCase()).replace(/\b([a-z])(\d+)\b/g, (all) => all.toUpperCase()).replace(/\b([A-Z]) (?=\d+\.\d)/g, "$1");
  /** Short forms that leave out part of a line's number, such as "D1.2, .1", "line 1.1" or "pages D2, 1". */
  const SHORT = /\b[A-Z]+\d+\.\d+[a-z]?\s*(?:,|and|&)\s*\.\d|\blines?\s+\.?\d+\.\d|\bpages?\s+[A-Z]+\d+\s*(?:,|and|&)\s*\d/i;
  const VAGUE = /(?:^|,|&|\band)\s*\.?\d+\.\d+\b|\b[A-Z]+\d+\.\d+[a-z]?\s*(?:,|&|and)\s*\d+(?!\d|\s+[a-z])|\b(?:those|lines?|the rest|everything|others)\b[^.]{0,20}\b(?:before|after|above|below)\b/i;
  // A run stays a pair until read() has the lines sent, because D1.1-D1.2 also holds D1.1a, and one can cross pages or go backwards.
  const named = (text) => { const items = run(text); return items?.length === 1 ? items : [items ? [items[0], items.at(-1)] : text.match(new RegExp(ID, "g"))]; };
  let label = null;
  let ended = false;
  let part = "";
  let depth = Infinity; // How deep the part's own heading is. A heading of the answer's own, such as "## Blockers", ends a part it isn't inside.
  for (const raw of answer.split(/\r?\n/)) {
    const level = /^\s*(#+)\s/.exec(raw)?.[1].length;
    const line = raw.replace(/[*_`]/g, "").replace(/^[\s>|#-]+/, "").trim();
    const ownLine = OWN_LINE.test(line) && NEXT_PART.test(line);
    const [, start, rest] = /^(PASSED|FAILED|NOT CHECKED)(?:\s*\(\d+\))?\s*(?::\s*(.*))?$/.exec(line) ?? [];
    if (start) {
      label = start.toLowerCase();
      ended = false;
      if (label in lists) found.unclear.push(`a second ${start} list`);
      lists[label] = rest ?? "";
    } else if (ownLine) { /* It isn't a part, and doesn't end the list or part it is in. */
    } else if (NEXT_PART.test(line)) {
      label = null;
      // LATER switches reading off, so only a heading, or the word alone in capitals, starts it.
      const starts = !/^LATER\b/i.test(line) || level || /^LATER:?$/.test(line);
      if (starts && (!/^(?:FINDINGS|MISSING|DISAGREEMENTS)$/i.test(part) || AFTER_FAULTS.test(line))) [part, depth] = [NEXT_PART.exec(line)[1], level ?? Infinity];
    } else if (/^LATER$/i.test(part) && /^(?:BLOCKERS?|SHOULD[- ]FIX|FAULTS?|PROBLEMS?)\W*$/i.test(line)) [part, depth] = ["", level ?? Infinity];
    else if (level && level <= depth) [part, depth] = ["", level];
    if (start || ownLine || NEXT_PART.test(line)) { /* Read above. */ }
    else if (label && !line) ended = Boolean(lists[label]);
    else if (label && !ended && !/^\s*#/.test(raw)) lists[label] += ` ${line.replace(/^\d+[.)]\s+/, "")}`;
    else if ((label || /^(?:PASSED|FAILED|NOT CHECKED)\b/.test(line)) && anyRun().test(spoken(line))) found.unclear.push(line);
    if (!label && !NO_FAULT.test(part) && !ownLine && !/^LINE RECORD\b/i.test(line)) {
      if (SHORT.test(spoken(line))) found.unclear.push(line);
      // MISSING may also give numbers with no letter, a direction such as "those before it", or a page's address.
      const missing = /^MISSING$/i.test(part) && spoken(line).replace(/^MISSING:?/i, "").trim();
      if (missing && VAGUE.test(missing)) found.unclear.push(line);
      if (missing) for (const [address] of spoken(line).matchAll(/(?<![\w.:/])\/[\w[\]/-]*/g)) found.remarked.push(["not checked", { address }]);
      for (const one of spoken(line).match(anyRun()) ?? []) for (const item of named(one)) found.remarked.push([/^MISSING$/i.test(part) ? "not checked" : /^ANSWERS$/i.test(part) ? "answers" : "findings", item]);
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
    if (name !== "passed") for (const one of spoken(list).match(anyRun()) ?? []) for (const item of named(one)) found.remarked.push([name, item]);
    for (const one of runs) {
      const items = name === "passed" && /[\u2014\u2015]/.test(one) ? null : run(one.trim()); // A long dash can start a remark.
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

/** A time such as "2026-12-23T09:10:00Z", or NaN. */
const moment = (time) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z$/.test(time ?? "") && realDay(time.slice(0, 10)) ? Date.parse(time) : NaN;
/** Whether a decision, with its day and perhaps its time, came at or after a time. On the same day, only a time can say. */
const decidedAfter = (day, time, from) => day > String(from).slice(0, 10) || (String(time).slice(0, 10) === day && moment(time) >= moment(from));

/** One record, with what Astra's answer says about each line that was sent. */
function read(root, path) {
  const problems = [];
  let record;
  try { record = JSON.parse(readFileSync(join(root, path), "utf8")); } catch { return { problems: [`${path} is not JSON`], items: new Map(), at: NaN }; }
  const need = (ok, problem) => { if (!ok) problems.push(`${path} ${problem}`); };
  need(record.checker === "Astra" && /\bastra\b/i.test(record.model ?? ""), 'must have checker "Astra" and name the Astra model that answered');
  const at = moment(record.answeredAt);
  need(!Number.isNaN(at), 'needs answeredAt, such as "2026-12-23T09:10:00Z"');
  const { by, writer, at: comparedAt, files } = record.compared ?? {};
  const name = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  need(name(by).length > 2 && name(writer).length > 2 && name(by) !== name(writer), "must name who compared the saved files with the log, and that can't be their writer");
  need(moment(comparedAt) >= at, 'needs the time it was compared, such as "2026-12-23T10:00:00Z", at or after the answer');
  need(sameList(files, [record.sent?.sha256, record.answer?.sha256]), "must give the fingerprints of the two files that were compared, sent then answer");
  const original = (label) => {
    const { file, sha256 } = record[label] ?? {};
    if (!ORIGINAL[label].test(file ?? "") || !existsSync(join(root, file))) { need(false, `must name the original "${label}" file in ${DIR}/originals/, ending .${label}.md`); return ""; }
    const bytes = readFileSync(join(root, file));
    need(createHash("sha256").update(bytes).digest("hex") === sha256, `gives a different fingerprint from ${file}`);
    const parts = jobsIn(bytes.toString("utf8")).filter(({ job }) => job === record.job);
    need(parts.length === 1, `must name one job in ${file}, or none if it has no jobs`);
    return parts.length === 1 ? parts[0].text : "";
  };
  const [sent, answer] = [original("sent"), verdicts(original("answer")) ?? { passed: new Set(), failed: new Set(), "not checked": new Set(), unclear: ["it has no lists"], remarked: [] }];
  const { by: handed, run: runName, log } = record.delivered ?? {};
  let runs = [];
  {
    if (ORIGINAL.log.test(log?.file ?? "") && existsSync(join(root, log.file))) {
      const bytes = readFileSync(join(root, log.file));
      if (createHash("sha256").update(bytes).digest("hex") === log.sha256) try { runs = JSON.parse(bytes.toString("utf8")).runs; } catch { /* Said below. */ }
    }
    need(Array.isArray(runs), "names a log with no list of runs");
    const rows = Array.isArray(runs) ? runs.filter((one) => one?.run === runName || one?.sent === record.sent?.sha256 || one?.sentCommon === record.sent?.sha256 || one?.answer === record.answer?.sha256) : [];
    need(handed === "Codex run" && rows.length === 1 && rows[0].run === runName && (rows[0].sentCommon ?? rows[0].sent) === record.sent?.sha256 && rows[0].answer === record.answer?.sha256, "must name the run log that ties this answer to the text sent, in one entry");
    if (rows.length === 1) need(rows[0].answeredAt === record.answeredAt, "must give answeredAt as the log does");
  }
  for (const part of answer.unclear) need(false, `has an answer that can't be read: "${part}"`);
  const order = [...sent.matchAll(new RegExp(`^\\[(${ID})\\] `, "gm"))].map(([, item]) => item);
  const onPage = (address) => [...sent.matchAll(/^#+ Page ([A-Z]+\d+): (.+?)\s*$/gm)].filter(([, , list]) => list.split("; ").includes(address)).flatMap(([, id]) => order.filter((item) => item.startsWith(`${id}.`)));
  const prefixes = new Set(order.map((item) => /^[A-Z]+/.exec(item)[0]));
  answer.remarked = answer.remarked.flatMap(([verdict, one]) => {
    if (one.address) return onPage(one.address).map((item) => [verdict, item]);
    // A page number, such as D1, stands for all its lines.
    const inside = (item) => (order.includes(item) ? [item] : order.filter((line) => line.startsWith(`${item}.`)));
    if (!Array.isArray(one)) {
      // PS5 isn't a line. D9.9 looks like the lines sent but wasn't one, so nobody can tell which line is meant.
      if (!inside(one).length) need(!prefixes.has(/^[A-Z]+/.exec(one)[0]), `names ${one}, which wasn't sent`);
      return inside(one).map((item) => [verdict, item]);
    }
    // By place in the text and by number, because either end may be a number that wasn't sent.
    const at = one.flatMap(inside).map((item) => order.indexOf(item));
    const [low, high] = [...one].sort(byNumber);
    return order.filter((item, i) => (at.length && i >= Math.min(...at) && i <= Math.max(...at)) || (byNumber(low, item) <= 0 && byNumber(item, high) <= 0)).map((item) => [verdict, item]);
  });
  need(!order.some((item) => /^J\d/.test(item)), "was sent with lines numbered J, which is kept for finding numbers");
  const items = new Map();
  let [pages, page, claims, place, open] = [[], "", [], 0, false];
  for (const line of sent.split(/\r?\n/)) {
    if (/^#+ Page [A-Z]+\d/.test(line)) {
      const [, id, list] = /^#+ Page ([A-Z]+\d+): (.+?)\s*$/.exec(line) ?? [];
      need(id, `sent a page heading that can't be read: "${line}"`);
      [page, pages, claims] = [id, list?.split("; ") ?? [], []];
    }
    // The note above a line names its claim. A note that names none starts words that had no claim yet.
    if (/^\(/.test(line) && !/^\(unchanged words, sent for the record\)$/.test(line)) claims = /^\(((?:CLM-\d+(?:-\d+)?(?:, | and )?)*)/.exec(line)[1].match(/CLM-\d+(?:-\d+)?/g) ?? [];
    const [, item, words] = new RegExp(`^\\[(${ID})\\] (?:\\((?:heading|title)\\) )?(.+)$`).exec(line) ?? [];
    const note = /^[(#]/.test(line);
    // Words with no number of their own may change the line above them, and nobody gave a verdict on them.
    need(!open || !line.trim() || item || note, `sent words with no number under a line: "${line.slice(0, 80)}"`);
    if (line.trim()) open = Boolean(item);
    else open = false;
    if (item || (line.trim() && !note)) place += 1; // Lines on either side of other words don't follow one another.
    if (!item) continue;
    const text = words.replace(/ ?<(?:[/#]|https?:|tel:|sms:|mailto:)[^>]*>/g, ""); // Link addresses noted beside the words.
    need(!page || !item.includes(".") || item.split(".")[0] === page, `sent ${item} under the heading of page ${page}`);
    need(!items.has(item), `sent two lines numbered ${item}`);
    // A finding fails the line it names, listed or not. An answer to a question that names it leaves a doubt.
    for (const [verdict, other] of answer.remarked) if (other === item) answer[{ findings: "failed", answers: "not checked" }[verdict] ?? verdict].add(item);
    const failed = answer.failed.has(item);
    // Astra must sort every line. One it left out may hide a fault, so it blocks like a failure until it is sent again.
    const missed = !failed && !answer.passed.has(item) && !answer["not checked"].has(item);
    items.set(item, { text: spaced(text), raw: words, claims, pages, place, failed: failed || missed, missed, passed: answer.passed.has(item) && !failed && !answer["not checked"].has(item) });
  }
  for (const item of [...answer.passed, ...answer.failed, ...answer["not checked"]]) need(items.has(item), `has a verdict on ${item}, which wasn't sent`);
  need(Array.isArray(record.claims) && (record.replaces === undefined || Array.isArray(record.replaces)), "needs a list of claims, and replaces must be a list");
  // Which reading a course or Academy line had is what the job itself says at its top.
  const top = sent.split(/\r?\n/).find((line) => /^#/.test(line)) ?? "";
  const role = /\(safety\)|: child safety, law, privacy and facts\s*$/.test(top) ? "safety" : /\(teaching\)|: as the people who read it\s*$/.test(top) ? "teaching" : null;
  return { record, items, at, comparedAt, problems, runs, role };
}

/** Answers and texts that no record covers, whole or for one job, because a failure in them would go unread. */
function uncovered(root, all) {
  const dir = join(root, DIR, "originals");
  const done = [...all.values()].map(({ record }) => record).filter(Boolean);
  return (existsSync(dir) ? readdirSync(dir) : []).flatMap((name) => {
    const file = `${DIR}/originals/${name}`;
    const kind = Object.keys(ORIGINAL).find((one) => ORIGINAL[one].test(file));
    if (!kind) return [`${file} must end .sent.md, .answer.md or .log.json`];
    const using = done.filter((record) => (kind === "log" ? record.delivered?.log : record[kind])?.file === file);
    if (!using.length) return [`${file} is not named by any record`];
    if (kind !== "answer") return [];
    return jobsIn(readFileSync(join(root, file), "utf8")).filter(({ job, text }) => (verdicts(text) || (job && /^[#*\s]*FINDINGS\b/m.test(text))) && !using.some((record) => record.job === job))
      .map(({ job }) => `${file} has verdicts ${job === undefined ? "outside its jobs" : `in Job ${job}`} that no record covers`);
  });
}

/** Finished runs in a saved log that no record covers. Someone could otherwise save only the answers that passed. */
function unrecorded(all) {
  const seen = [...all.values()].filter(({ record }) => record);
  const rows = new Map(seen.flatMap(({ record, runs }) => (Array.isArray(runs) ? runs : []).filter((row) => row?.answer).map((row) => [JSON.stringify(row), [row, record.delivered.log.file]])));
  return [...rows.values()].filter(([row]) => !seen.some(({ record }) => record.delivered?.run === row.run && record.answer?.sha256 === row.answer && record.sent?.sha256 === (row.sentCommon ?? row.sent)))
    .map(([row, file]) => `${file} has a finished run, ${row.run}, that no record covers`);
}

/** One job sent has one answer and one record. Otherwise a failing answer could be left behind, or given another date. */
function mismatched(all) {
  const problems = [];
  const pairs = [new Map(), new Map()];
  const once = new Map();
  for (const [path, { record }] of all) {
    const [sent, answer] = [record?.sent, record?.answer].map((one) => `${one?.sha256} ${record?.job ?? ""}`);
    if (once.has(sent)) problems.push(`${path} records the same job as ${once.get(sent)}`);
    else once.set(sent, path);
    for (const [i, [from, to]] of [[sent, answer], [answer, sent]].entries()) {
      if (pairs[i].has(from) && pairs[i].get(from) !== to) problems.push(`${path} pairs ${i ? "an answer with a second text sent" : "a job sent with a second answer"}`);
      pairs[i].set(from, to);
    }
  }
  return problems;
}

/** Every record, named or not, so a failure can't be left out. `files` caches them. */
function records(root, files) {
  if (files.has(DIR)) return files.get(DIR);
  const all = new Map((existsSync(join(root, DIR)) ? readdirSync(join(root, DIR)) : []).filter((name) => name !== "originals")
    .map((name) => [`${DIR}/${name}`, read(root, `${DIR}/${name}`)]));
  files.set(DIR, { all, problems: [...[...all.values()].flatMap((one) => one.problems), ...uncovered(root, all), ...unrecorded(all), ...mismatched(all)] });
  return files.get(DIR);
}

/** Whether a line was sent for this claim. One sent before it had a claim can get one later, because its words and pages are the same. */
const mine = (line, claim) => !line.claims.length || line.claims.includes(claim.id);
/** Whether these numbered lines, one after another in the job, are the whole text and stand on this page under this claim. */
const covers = (run, text, surface, claim) => run.map((line) => line.text).join(" ") === text
  && run.every((line, i) => line.passed && line.pages.includes(surface) && mine(line, claim) && (!i || line.place === run[i - 1].place + 1));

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
  for (const { text, items: numbers } of lines) {
    const named = (Array.isArray(numbers) && numbers.length ? numbers : [undefined]).map((item) => ({ item, line: items.get(item) }));
    for (const { item, line } of named) {
      if (!line) out.push(`${file}: line ${item} wasn't sent`);
      else if (!line.passed) out.push(`${file}: Astra did not pass ${item}: "${text}"`);
      else if (!mine(line, claim)) out.push(`${file}: line ${item} was sent for ${line.claims.join(", ")}, not ${claim.id}`);
    }
    const sentLines = named.flatMap(({ line }) => line ?? []);
    const words = spaced(rendered(text));
    const parts = sentLines.flatMap((_, i) => sentLines.slice(i).map((_line, j) => sentLines.slice(i, i + j + 1)));
    for (const surface of claim.surfaces) {
      const whole = parts.find((run) => covers(run, words, surface, claim));
      if (!whole) out.push(`${file}: "${text}" has no pass as whole lines on ${surface}`);
      else {
        const [here, sent] = [links(text), links(whole.map((line) => line.raw).join(" "))];
        if (!here) out.push(`${file}: "${text}" has a link whose address can't be read`);
        else for (const one of here) if (!sent?.includes(one)) out.push(`${file}: "${text}" leads to ${one.split(" ").slice(1).join(" ")}, which Astra wasn't shown there`);
      }
    }
  }
  if (!decidedAfter(claim.approvedOn, claim.approvedAt, record.compared.at)) out.push(`the approval must not come before ${file} was compared. If both were on one day, give approvedAt`);
  return out;
}

/** Problems with an approved claim, whoever approved it. */
export function astraProblems(claim, { root, today, files: cache = new Map(), before = approvedBefore() }) {
  const { all, problems: broken } = records(root, cache);
  const problems = [...broken];
  const reason = benReads(claim);
  const byAstra = claim.approvedBy === "Astra";
  if (byAstra && reason) problems.push(`Ben must read this one: ${reason}`);
  if (byAstra && (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY)) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);

  if (claim.approvedAt !== undefined && (Number.isNaN(moment(claim.approvedAt)) || !claim.approvedAt.startsWith(claim.approvedOn))) problems.push("approvedAt must be a time on the day in approvedOn");

  const texts = claimText(claim).map(shown);
  /** Whether a failed line is this claim's words: "same", or "part" when one only holds part of the other. */
  const failure = (line) => {
    const other = shown(line.text);
    if (texts.some((one) => within(other, one, letters) || within(one, other, letters))) return "same";
    return texts.some((one) => filled(one, other) || filled(other, one) || overlaps(one, other)) ? "part" : null;
  };
  const then = !byAstra && claim.approvedOn < ASTRA_FIRST && Object.hasOwn(before, claim.id) ? before[claim.id] : null;
  const old = then && then.words === fingerprint(claim) && then.scope === claim.scope && claim.surfaces?.every((surface) => then.surfaces.includes(surface));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it, whoever approves it.
  const both = Boolean(claim.audienceReviews);
  const needed = byAstra || claim.astraReview !== undefined || (!old && (both || reason));
  const named = Array.isArray(claim.astraReview) ? claim.astraReview : [claim.astraReview];
  const files = !needed ? [] : named.length ? named : [undefined];
  const pass = files.flatMap((file) => passProblems(claim, all, file));
  const own = pass.length ? [] : files.map((file) => all.get(file));
  if (needed && both && !pass.length && !(["safety", "teaching"].every((role) => own.some((one) => one.role === role)) && new Set(own.map(({ record }) => record.answer.sha256 + record.job)).size > 1)) {
    pass.push('a course or Academy line needs a pass from two of Astra\'s jobs, one headed "(safety)" and one "(teaching)", so astraReview must list a file for each');
  }
  problems.push(...pass);

  const distinct = own.flatMap(({ record }) => record.claims.find((one) => one.id === claim.id).distinct ?? []);
  for (const { file, item, why } of distinct) if (!all.get(file)?.items.get(item)?.failed || String(why ?? "").trim().length < 20) problems.push(`distinct must name a line Astra failed, and say why it isn't this one: ${file} ${item}`);
  for (const [file, { role, items, at }] of all) {
    if (own.some((one) => one.record.replaces?.includes(file) && one.at > at && one.role === role)) continue;
    for (const [item, line] of items) {
      const how = line.failed && failure(line);
      if (!how) continue;
      if (how === "part" && distinct.some((one) => one.file === file && one.item === item)) continue;
      problems.push(`Astra ${line.missed ? "gave no verdict on" : "failed"} ${item} in ${file}: "${line.text}"${how === "part" ? ". Only part of it matches, so say under \"distinct\" if it isn't this line" : ""}`);
    }
  }
  return [...new Set(problems)];
}

/** Files in docs/astra/ that this branch changed or removed, and the list of earlier approvals. New files are fine. */
export const changedHistory = (root, base) => execFileSync("git", ["diff", "--no-renames", "--diff-filter=a", "--name-only", base, "HEAD", "--", DIR, "docs/astra-before.json"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[process.argv.indexOf("--base") + 1];
  if (!process.argv.includes("--base") || !base) throw new Error("Name the commit to compare with: --base HEAD^1");
  const changed = changedHistory(join(dirname(fileURLToPath(import.meta.url)), ".."), base);
  if (changed.length) {
    console.error(`Astra's records can't be edited or removed. Add a new one instead:\n${changed.map((file) => `  ✖ ${file}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log("✓ No Astra record was edited or removed.");
}
