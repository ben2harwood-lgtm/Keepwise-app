/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-29"
 * Ben still reads the lines in BEN_READS. Those claims say approvedBy "Ben", and need Astra's pass too, so the two decisions stay
 * apart. Course and Academy lines also need their age-group review (age-group-review.mjs), and a pass from two of Astra's jobs,
 * one for safety and one for teaching, whoever approves the line.
 *
 * THIS CHECK COMPARES. IT NEVER INTERPRETS. The part of a job that holds the claims is written from the register by
 * scripts/astra-job.mjs. This check writes the same part again from today's register, and a claim is passed only if every
 * character is the same. So it needs no idea of what bold, a link, a phone number or a gap is: Astra saw exactly what the register
 * holds, and any change at all needs a new answer. A character that people can't see, or that looks like another, is sent as its code.
 *
 * THE JOB (docs/astra/originals/<name>.sent.md). Instructions, sources and code may stand above "## The claims" in any form:
 *     # Run F01: What it is                     "(safety)" or "(teaching)" at the end, for a course or Academy job
 *     Code: 1a2b3c4d5e6f                        the start of the SHA-256 of everything below "## The claims"
 *     ...
 *     ## The claims
 *     ### C1
 *     Claim: "CLM-1234"
 *     Pages: ["/guides/x","/guides/y"]
 *     Scope: "..."
 *     Words 1: "The exact words"
 *     Words 2: "..."
 *
 * THE ANSWER (<name>.answer.md), and nothing else in it. "FAILED 1, 3" says which of the claim's words are wrong:
 *     JOB F01 1a2b3c4d5e6f
 *     VERDICT: FIX FIRST                        CLEAN only when every claim passed; or INCOMPLETE
 *     FINDINGS                                  "none", or paragraphs that each start with the number of a claim that didn't pass
 *     C2 - blocker - ...
 *     RECORD                                    every claim, once, in order
 *     C1 PASSED
 *     C2 FAILED 1, 3
 *     C3 NOT CHECKED
 * If an answer breaks this in any way, every claim in its job counts as failed. A claim that FINDINGS names, or that stands between
 * two it names in one paragraph, isn't passed, whatever RECORD says.
 *
 * THE RECORD (docs/astra/<name>.json) ties the two together:
 *     { "checker": "Astra", "model": "gpt-6.3-astra", "answeredAt": "2026-12-28T22:10:00Z",
 *       "sent": { "file": "docs/astra/originals/<name>.sent.md", "sha256": "..." }, "answer": { "file": "...answer.md", "sha256": "..." },
 *       "log": { "file": "docs/astra/originals/<name>.log.json", "sha256": "..." },
 *       "compared": { "by": "Claude reviewer B", "writer": "Claude writer A", "at": "2026-12-28T23:00:00Z", "doubts": ["C4"] } }
 * The program that asked Astra writes the log: { "runs": [{ "run": "F01", "sent": "<sha256>", "answer": "<sha256>", "answeredAt": "..." }] }.
 * Every finished run in it needs a record, so a failing answer can't be left out. "compared" names a reviewer who set both files
 * beside the log and read the whole answer. "doubts" lists any other claim that its words cast doubt on, or is empty.
 *
 * THE NEWEST ANSWER COUNTS. A claim is passed when the newest answer about it passed it, and its words, pages and scope are still
 * exactly those. Answers from before this layout aren't kept here and count for nothing, good or bad.
 *
 * THE SAME WORDS IN ANOTHER CLAIM. Astra read every passed claim whole, so this is a second net, for one sentence judged both ways.
 * - If a claim holds the whole of a text that Astra failed in another claim, it waits for a later pass, whoever approved it.
 *   Marks and capitals don't matter, and a gap such as [price] stands for whatever a page puts there.
 * - If it shares six words in a row with one, it waits for a later pass, or for a named reviewer who has read Astra's finding and says
 *   that the fault isn't in those words. docs/astra/shared/<name>.json: { "by": "Claude reviewer C", "at": "...",
 *   "clear": [{ "claim": "CLM-1234", "block": "<blockCode>", "failed": "F01 C2" }] }
 *
 * WHO READS IT. Two named reviewers each mark every claim, in docs/astra/readers/<name>.json: { "by": "Claude reviewer D", "at": "...",
 * "marks": { "CLM-1234": ["<blockCode>", "ordinary"] } }. The other marks are "Ben" and "ordinary number", which means ordinary, and
 * the digits in it aren't a number to ring or message. A claim with three digits or more needs that one. Astra may approve a
 * line only when both have marked these exact words ordinary, and one "Ben" is enough to send it to Ben. BEN_READS is a net under
 * them. It can only add to Ben's lines, never clear one, and "reader": "Ben" in the register does the same.
 *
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
import { claimText, fingerprint, repeatedFields } from "./approved-wording.mjs";

const DIR = "docs/astra";
const ORIGINAL = {
  sent: /^docs\/astra\/originals\/[\w-][\w.-]*\.sent\.md$/,
  answer: /^docs\/astra\/originals\/[\w-][\w.-]*\.answer\.md$/,
  log: /^docs\/astra\/originals\/[\w-][\w.-]*\.log\.json$/,
};
const RULE_DAY = "2026-12-22";
/** From this day, a line Ben reads needs Astra's pass too. Earlier approvals stand if docs/astra-before.json lists them. */
const ASTRA_FIRST = "2026-12-23";
const HERE = dirname(fileURLToPath(import.meta.url));
let earlier;
const approvedBefore = () => (earlier ??= JSON.parse(readFileSync(join(HERE, "../docs/astra-before.json"), "utf8")));
const sha256 = (text) => createHash("sha256").update(text).digest("hex");

/* What is sent, and what is compared. */

/** One value on one line. Anything but everyday characters is written as its code, so nothing hidden or look-alike goes unseen. */
const quoted = (value) => JSON.stringify(value).replace(/[^\x20-\x7e\u00a3\u00d7\u00e9\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u2192]/g, (one) => `\\u${one.charCodeAt(0).toString(16).padStart(4, "0")}`);
/** A claim as Astra is shown it, and as it is compared: everything the claim lets a page show, where, and what it covers. */
export const claimBlock = (claim) => [`Claim: ${quoted(claim.id)}`, `Pages: ${quoted(claim.surfaces)}`, `Scope: ${quoted(claim.scope)}`,
  ...claimText(claim).map((words, i) => `Words ${i + 1}: ${quoted(words)}`)].join("\n");
/** A short name for one exact block, used where a reviewer's mark must stay tied to it. */
export const blockCode = (claim) => sha256(claimBlock(claim)).slice(0, 16);
const START = "\n## The claims\n";
/** A whole job. `above` is everything Astra needs to judge the claims. */
export function astraJob(run, title, above, claims) {
  if (new Set(claims.map(({ id }) => id)).size !== claims.length || !claims.length) throw new Error("A job holds each claim once");
  if (claims.some((claim) => claim.courseCopyFile)) throw new Error("A claim whose words are in another file can't be sent like this");
  const part = claims.map((claim, i) => `### C${i + 1}\n${claimBlock(claim)}\n`).join("");
  const text = `# Run ${run}: ${title}\nCode: ${sha256(part).slice(0, 12)}\n${above}\n${START}${part}`;
  const { problem } = sentJob(text);
  if (problem) throw new Error(`The job ${problem}`);
  return text;
}
/** Reads a job back. Its claims part may hold only numbered blocks. */
function sentJob(text) {
  const [, run, title, code] = /^# Run ([A-Z]+\d+): (.+)\nCode: ([\da-f]{12})\n/.exec(text) ?? [];
  if (!run) return { problem: 'must start "# Run F01: what it is", then its code', items: [] };
  const [above, part, more] = text.split(START);
  if (part === undefined || more !== undefined) return { problem: 'must have "## The claims" once', items: [] };
  if (/^### C\d/m.test(above)) return { problem: 'has a numbered claim above "## The claims"', items: [] };
  if (sha256(part).slice(0, 12) !== code) return { problem: "has claims that don't fit its code", items: [] };
  const items = [];
  let rest = part;
  while (rest) {
    const found = /^### C(\d+)\n(Claim: (".+")\nPages: \[.*\]\nScope: ".*"(?:\nWords \d+: .+)+)\n/.exec(rest);
    if (!found || +found[1] !== items.length + 1 || !/^"CLM-\d+(?:-\d+)?"$/.test(found[3])) return { problem: `can't be read at C${items.length + 1}`, items: [] };
    let words;
    try { words = [...found[2].matchAll(/^Words \d+: (.+)$/gm)].map(([, one]) => JSON.parse(one)); } catch { return { problem: `can't be read at C${items.length + 1}`, items: [] }; }
    items.push({ id: JSON.parse(found[3]), block: found[2], words });
    rest = rest.slice(found[0].length);
  }
  if (!items.length || new Set(items.map(({ id }) => id)).size !== items.length) return { problem: "must hold each claim once", items: [] };
  return { run, code, items, role: /\(safety\)$/.test(title) ? "safety" : /\(teaching\)$/.test(title) ? "teaching" : null };
}
/** What the answer says about each claim, in order: { passed, failed: [the words that are wrong] }. Null when it isn't in the layout. */
function verdicts(answer, { run, code, items }) {
  const text = answer.replace(/\r/g, "").replace(/\*\*/g, "").replace(/^#+ +/gm, "").replace(/[ \t]+$/gm, "").trim();
  const [, by, verdict, findings, record] = /^JOB (\S+ \S+)\n+VERDICT: (CLEAN|FIX FIRST|INCOMPLETE)\n+FINDINGS:?\s+([\s\S]+?)\n+RECORD:?\n+([\s\S]+)$/.exec(text) ?? [];
  if (by !== `${run} ${code}`) return null;
  const rows = record.split(/\n+/);
  if (rows.length !== items.length) return null;
  const out = rows.map((row, i) => {
    const [, n, said, list] = /^C(\d+) (PASSED|NOT CHECKED|FAILED (\d+(?:, \d+)*))$/.exec(row) ?? [];
    const failed = list?.split(", ").map(Number) ?? [];
    return +n === i + 1 && failed.every((one) => one >= 1 && one <= items[i].words.length) ? { passed: said === "PASSED", failed } : null;
  });
  if (out.includes(null) || (verdict === "CLEAN") !== out.every(({ passed }) => passed)) return null;
  const paragraphs = /^none\.?$/i.test(findings) ? [] : findings.split(/\n(?=\s*C\d+\b)/);
  const named = new Set();
  for (const one of paragraphs) {
    const numbers = [...one.matchAll(/\bC\s?(\d+)\b/gi)].map(([, n]) => +n).concat(items.flatMap(({ id }, i) => (new RegExp(`\\b${id}(?![\\d-])`).test(one) ? [i + 1] : []))).filter((n) => n >= 1 && n <= items.length);
    if (!/^\s*C\d+\b/.test(one) || !numbers.length) return null;
    for (let n = Math.min(...numbers); n <= Math.max(...numbers); n += 1) named.add(n);
  }
  // Every claim that failed has its finding, so a reader can tell what is wrong.
  if (out.some(({ failed }, i) => failed.length && !named.has(i + 1))) return null;
  return out.map((one, i) => (named.has(i + 1) ? { ...one, passed: false } : one));
}

/* Who must read it. */

/** To change what Ben reads, change this list. It errs towards Ben. It can't judge meaning, so people must too. */
export const BEN_READS = [
  { why: "emergency wording", words: /\b(?:999|112|(?<!lesson |unit |part )101|111|159|116\W{0,3}\d{3}|080[08][\d ]*|nine nine nine|9\W9\W9|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|report harmful content|helplines?|crisis|in danger|immediate (?:danger|harm)|happening now|first hour|not breathing|(?:stop(?:s|ped)?|isn.?t|can.?t|cannot) breath\w*|chok(?:es|ed|ing)|seizures?|collaps(?:es|ed|ing)|difficulty breathing|(?:struggling|trouble) (?:to )?breath\w*|unconscious|poison\w*|a ?& ?e|(?:go|get|take \w+) (?:straight |back )?to (?:the |a )?hospital|silent solution|(?:5|five) twice|(?:press|dial|tap)\b[^.\n]{0,20}\b55|missing (?:child(?:ren)?|person|people|teen\w*)|(?:run|ran|running) away|runaway\w*|(?:child|son|daughter|teen\w*)\b[^.\n]{0,20}\bmissing|report\w*\b[^.\n]{0,40}\bmissing)\b/i },
  { why: "child-safety wording", words: /\b(?:abus\w*|groom\w*|sextort\w*|blackmail\w*|nudes?|naked|sexual\w*|sext\w*|intimate|porn\w*|nudif\w*|suicid\w*|self\W*harm\w*|hurt(?:ing)? (?:yourself|themselves|himself|herself)|harm (?:young people|children|a child|your child)|end (?:your|their|my) life|undress\w*|indecent\w*|(?:not|isn.?t) (?:your|their|the child.?s) fault|(?:not|won.?t be) in trouble|done nothing wrong|meet(?:ing)? (?:them|up)|(?:private|sexy|fake) (?:pictures?|photos?|videos?|images?)|more (?:pictures?|photos?|images?)|adult you trust|trusted adult|overdos\w*|kill\w*|violen\w*|threat\w*|exploit\w*|radicali\w*|safeguard\w*|(?:cyber)?bull(?:y|ies|ied|ying)|predator\w*|traffick\w*|weapons?|eating disorder\w*|strangers?|(?:partner|ex)\b[^.\n]{0,30}\blive with|(?:afraid|scared|frightened) of (?:them|him|her|someone|a person|your|their)|unsafe|harass\w*|stalk\w*|knife|knives|stab(?:bed|bing)?|drinks? spiked|spiked drinks?|hurt(?:ing)? (?:you|them|someone)|hurt at home|coerc\w*|private from|secret (?:chats?|friend\w*|messages?|conversations?)|(?:keep|kept|keeping)\b[^.\n]{0,60}\b(?:secret|between (?:us|you)))\b/i,
    // Guides and scripts on these subjects, whatever words a line uses. A test holds every guide on a safety topic to this list.
    places: /(?:^|\/)[\w-]*(?:nudif|deepfake|sextort|sexting|groom|self-harm|suicid|bullying|disclosure|pornograph|radicali|doxx|livestream|abuse|running-away|runaway|missing|stalk|exploit|coerci|violence)[\w-]*(?:\.\w+|\/|$|[?#])/i },
  // Every guide, playbook and platform page is listed in docs/astra-ordinary-pages.json once a person has judged that it isn't a
  // safety page. One that isn't listed goes to Ben, whatever its name.
  { why: "on a guide that nobody has listed as ordinary", pages: true },
  { why: "wording with a phone number, or a link that rings or sends a text", words: /\b1800[01]\b|(?:\+44|\b0)(?:[ ().-]*\d){8,}|\b(?:text|sms|message)\b[^.\n]{0,40}\b\d{5}\b|\b7726\b|<Tel\b|(?:tel|sms):/i, raw: true },
  { why: "wording about where a child is or lives", words: /\b(?:live location|location (?:history|data)|(?:child|teen\w*|son|daughter)(?:.?s)? (?:\w+ )?location|(?:exact|precise) location|whereabouts|home address|where (?:your|the|a|their) (?:child|teen\w*|son|daughter) (?:is|lives)|who can see\b[^.\n]{0,60}\b(?:location|address))\b/i },
  { why: "wording about Ben", words: /\b(?:ben|founder|director)\b/i, places: /(?:^|\/)(?:about|trust\/people)\b/i },
  { why: "a final legal, emergency or privacy page", places: /(?:^|\/)(?:privacy|terms|emergency|first-hour|offline)(?:[-_](?:policy|notice|statement|page|for-\w+|and-conditions|of-\w+|help|card|\d+))*(?![\w-])|(?:^|\/)[\w-]*(?:privacy|cookies?|terms)[\w-]*[-_](?:policy|notice|statement|conditions|for)(?![a-z])|offline emergency page|^lib\/signpost\.ts$/i },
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
const clean = (text) => String(text ?? "").normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
const ENTITIES = { quot: "\"", apos: "'", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", pound: "\u00a3", nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", zwnj: "", zwj: "", shy: "", lt: "<", gt: ">", amp: "&" };
const decoded = (text) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, n, hex, name) => name ? ENTITIES[name] ?? all : String.fromCodePoint(n ? +n : parseInt(hex, 16)));
/** As a page shows it: no tags, the number in a <Tel n="999" /> link, and "9&#57;9" reads as 999. */
const rendered = (text) => marked(String(text ?? "")).replace(/<Tel n="([\d ]+)" ?\/>/g, "$1").replace(/<\/?(?:br|div|h\d|li|ol|p|ul)\b[^>]*>/gi, " ").replace(/<\/?(?:a|b|em|i|span|strong|u)\b[^>]*>/gi, "")
  .replace(/[\s\S]+/, decoded);
/** Keeps each answer, because every approved claim is compared with every line Astra failed. */
const remember = (make) => { const kept = new Map(); return (text) => { if (!kept.has(text)) kept.set(text, make(text)); return kept.get(text); }; };
const shown = remember((text) => clean(rendered(text)));
/** The words people see, however they are written: no tags, link addresses, codes or marks for bold. Failures and Ben's rules are matched on these. */
const plainly = remember((text) => shown(String(text ?? "").replace(/\{\s*(["'`])\s*\1\s*\}/g, " ").replace(/\[([^[\]]+)\]\([^)]*\)/g, "$1").replace(/ <(?:[/#]|https?:|sms:|tel:|mailto:)[^<> ]*>/g, "")).replace(/<[^>]*>/g, " ").replace(/&#?\w+;/g, " ").replace(/[*_`~\\]+/g, "").replace(/\s+/g, " ").trim());


/** Whether a decision says who made it: "Claude reviewer B" and nothing looser, so "Pending review" can't pass for a name. */
export const hasName = (by) => typeof by === "string" && /^Claude reviewer [A-Z]\d{0,2}$/.test(by);
const WRITER = /^Claude (?:writer|reviewer) [A-Z]\d{0,2}$/;

let ordinary;
/** Whether a page is a guide, playbook or platform page that isn't listed as ordinary. A pattern such as /guides/[slug] or /guides/*, or a description such as "Every guide", covers them all. */
function unlisted(place) {
  if (/^(?:https?:\/\/[^/]+)?\/(?:guides|library|playbooks|platforms|apps)\/.*[^\w/#?&=.-]/.test(place)) return true;
  const [, kind, name] = /(?:^\/|^https?:\/\/[^/]+\/|\/library\/|^content\/(?=.*\.mdx))(guides|playbooks|platforms|apps)\/([\w-]+)/.exec(place) ?? [];
  ordinary ??= new Set(JSON.parse(readFileSync(join(HERE, "../docs/astra-ordinary-pages.json"), "utf8")).pages);
  return Boolean(kind) && !ordinary.has(`${kind === "apps" ? "platforms" : kind}/${name}`);
}

const says = (claim) => claimText(claim).map((one) => (typeof one === "string" ? one : JSON.stringify(one) ?? ""));
/** Why Ben must read this claim, or null when only the two readers can say. */
export function benReads(claim) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  if (claim.reader !== undefined) return "it is marked for Ben to read";
  const own = says(claim);
  // Sentences can stand one after the other on a page, so the rules read all of a claim's words as one text too.
  const words = [...own, own.map(plainly).join(" ")];
  // As written, as people read it, and once more as letters and digits alone, so that no mark can part a phrase.
  const text = words.flatMap((one) => [shown(one), plainly(one)]).map((one) => one.replace(/[\p{Pd}\u2212]/gu, "-"))
    .flatMap((one) => [one, one.replace(/(?<=\p{L})-(?=\p{L})/gu, " "), one.replace(/[^\p{L}\p{N}]+/gu, " ")]).join("\n");
  const places = [...claim.surfaces, ...(claim.sources ?? [])];
  const rule = BEN_READS.find((one) => one.words?.test(one.raw ? `${text}\n${decoded(own.join("\n"))}` : text) || one.ids?.has(claim.id)
    || (one.pages && (places.some(unlisted) || claim.surfaces.some((place) => /^(?!\/|https?:).*\b(?:guide|playbook|platform)s?\b/i.test(place))))
    || (one.places && places.some((place) => one.places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}
/** Three digits or more, with no letter between them, may be a number to ring. No guess is made: each reader says. */
const holdsNumber = (claim) => says(claim).some((one) => /[?&](?:phone|tel|number)=|\b(?:wa|t|m)\.me\//i.test(one)) || /\d(?:[^\p{L}\d]*\d){2}/u.test(says(claim).map(plainly).join(" "));

/** Why two readers haven't yet said that Ben needn't read these exact words, or null. */
function readerProblem(claim, marks) {
  const mine = (marks.get(claim.id) ?? []).filter((one) => one.block === blockCode(claim));
  if (mine.some(({ mark }) => mark === "Ben")) return `Ben must read this one: ${mine.find(({ mark }) => mark === "Ben").by} marked it for Ben`;
  const enough = new Set(mine.filter(({ mark }) => mark === "ordinary number" || !holdsNumber(claim)).map(({ by }) => by));
  if (enough.size >= 2) return null;
  return `two named readers must each mark these exact words ${holdsNumber(claim) ? '"ordinary number", because they hold three digits or more' : '"ordinary"'}, and ${enough.size ? "one has" : "neither has"}`;
}

/* The same words in another claim. */

const GAP = "\u0000";
/** Words, numbers and money signs. A gap that a page fills in is kept as a gap. */
const tokens = remember((text) => plainly(text).replace(/\u2026|\.{3}|\[[\w '\u2019]{1,30}\]|\$?\{[^{}]*\}/g, ` ${GAP} `).toLowerCase().replace(/(?<=\p{L})['\u2018\u2019](?=\p{L})/gu, "")
  .match(/\d+(?:[.,]\d+)*|\p{L}+|[\u00a3$\u20ac%]|\u0000/gu) ?? []);
const FILLS = 6;
/**
 * Whether `short` stands in `long` from `at`, or is the whole of it. A gap on either side stands for one to six words, and at least
 * `least` words must be the same on both sides, so that a gap alone never makes two texts alike.
 */
function fits(short, long, at, { whole, least }) {
  const seen = new Set();
  const next = [[0, at, 0]];
  while (next.length) {
    const [i, j, same] = next.pop();
    if (i === short.length && same >= least && (!whole || j === long.length)) return true;
    const key = `${i} ${j} ${same}`;
    if (i >= short.length || j >= long.length || seen.has(key)) continue;
    seen.add(key);
    if (short[i] === long[j]) next.push([i + 1, j + 1, Math.min(least, same + (short[i] === GAP ? 0 : 1))]);
    for (let n = 1; n <= FILLS; n += 1) {
      if (short[i] === GAP && j + n <= long.length) next.push([i + 1, j + n, same]);
      if (long[j] === GAP && i + n <= short.length) next.push([i + n, j + 1, same]);
    }
  }
  return false;
}
/** Whether a claim's words hold the whole of a text. One of only a word or two must be the whole of one of the claim's texts. */
function holds(texts, failed) {
  const real = failed.filter((one) => one !== GAP).length;
  if (!real) return false;
  if (real < 3) return texts.some((one) => fits(failed, one, 0, { whole: true, least: 1 }));
  const all = texts.flat();
  // Rules most claims out quickly: a word that the claim lacks can only stand where the claim has a gap.
  const own = new Set(all);
  const missing = failed.filter((one) => one !== GAP && !own.has(one)).length;
  if (real - missing < 3 || missing > FILLS * all.filter((one) => one === GAP).length) return false;
  return all.some((one, at) => (one === failed[0] || one === GAP || failed[0] === GAP) && fits(failed, all, at, { least: 3 }));
}
const RUN = 6;
const runs = (words) => words.flatMap((_, i) => { const run = words.slice(i, i + RUN); return run.length === RUN && !run.includes(GAP) ? [run.join(" ")] : []; });

/* The saved files. */

/** A time such as "2026-12-23T09:10:00Z", or NaN. */
const moment = (time) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z$/.test(time ?? "") && realDay(time.slice(0, 10)) ? Date.parse(time) : NaN;
const FILE_FIELDS = { file: 1, sha256: 1 };
/** Every field each saved file may hold, at every level. "*" stands for any name. */
const RECORD = { checker: 1, model: 1, answeredAt: 1, sent: FILE_FIELDS, answer: FILE_FIELDS, log: FILE_FIELDS, compared: { by: 1, writer: 1, at: 1, doubts: [1] } };
const LOG = { runs: [{ run: 1, sent: 1, answer: 1, answeredAt: 1 }] };
const READER = { by: 1, at: 1, marks: { "*": [1] } };
const SHARED = { by: 1, at: 1, clear: [{ claim: 1, block: 1, failed: 1 }] };
/** Where a value holds a field that its shape doesn't name, or something other than one word, number or list where one belongs. */
function strange(value, shape, at = "") {
  if (value === undefined || (value === null && shape === 1 && !at.endsWith("]"))) return [];
  if (shape === 1) return typeof value === "object" ? [at || "the whole of it"] : [];
  if (Array.isArray(shape)) return Array.isArray(value) ? value.flatMap((one, i) => strange(one, shape[0], `${at}[${i}]`)) : [at];
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [at || "the whole of it"];
  return Object.entries(value).flatMap(([field, one]) => Object.hasOwn(shape, field) || shape["*"] ? strange(one, shape[field] ?? shape["*"], at ? `${at}.${field}` : field) : [at ? `${at}.${field}` : field]);
}
/** A saved JSON file, or null with its problem noted. */
function json(text, name, shape, problems) {
  try {
    const value = JSON.parse(text);
    // JSON.parse keeps only the last of two fields with one name, so a second "doubts" would wipe out the first.
    const odd = [...repeatedFields(text), ...strange(value, shape)];
    if (!odd.length) return value;
    problems.push(`${name} has a field twice, one this check doesn't know, or one in the wrong place: ${odd.slice(0, 3).join(", ")}`);
  } catch { problems.push(`${name} is not JSON`); }
  return null;
}
/** One record, with what Astra's answer says about each claim that was sent. */
function read(root, path) {
  const problems = [];
  const record = json(readFileSync(join(root, path), "utf8"), path, RECORD, problems);
  if (!record) return { path, problems, items: [], rows: [] };
  const need = (ok, problem) => { if (!ok) problems.push(`${path} ${problem}`); };
  need(record.checker === "Astra" && typeof record.model === "string" && /\bastra\b/i.test(record.model), 'must have checker "Astra" and name the Astra model that answered');
  const at = moment(record.answeredAt);
  need(!Number.isNaN(at), 'needs answeredAt, such as "2026-12-23T09:10:00Z"');
  const { by, writer, at: comparedAt, doubts } = record.compared ?? {};
  need(hasName(by) && WRITER.test(writer) && by.split(" ")[2] !== writer.split(" ")[2], 'must name who compared the saved files with the log, such as "Claude reviewer B", and that can\'t be their writer, such as "Claude writer A"');
  need(moment(comparedAt) >= at, 'needs the time it was compared, such as "2026-12-23T10:00:00Z", at or after the answer');
  const original = (label) => {
    const { file, sha256: code } = record[label] ?? {};
    if (typeof file !== "string" || !ORIGINAL[label].test(file) || !existsSync(join(root, file))) { need(false, `must name the original "${label}" file in ${DIR}/originals/`); return ""; }
    const bytes = readFileSync(join(root, file));
    need(sha256(bytes) === code, `gives a different fingerprint from ${file}`);
    return bytes.toString("utf8");
  };
  const job = sentJob(original("sent"));
  need(!job.problem, `names a job that ${job.problem}`);
  const said = job.problem ? null : verdicts(original("answer"), job);
  const rows = json(original("log"), `${path}'s log`, LOG, problems)?.runs ?? [];
  // An answer that came back has a fingerprint. Without it, a failing answer would look like a run that never finished.
  need(rows.every((row) => (row.answer === undefined && row.answeredAt === undefined) || (/^[\da-f]{64}$/.test(row.answer) && !Number.isNaN(moment(row.answeredAt)))), "names a log with an answer that has no fingerprint or time");
  need(rows.filter((row) => row.answer === record.answer?.sha256 && row.sent === record.sent?.sha256 && row.run === job.run && row.answeredAt === record.answeredAt).length === 1, "must fit one entry of its log: the run, both fingerprints and the time");
  need(Array.isArray(doubts) && doubts.every((one) => /^C[1-9]\d*$/.test(one) && +one.slice(1) <= job.items.length), 'must say in "doubts" which claims the answer\'s words cast doubt on, in the opinion of the reviewer who compared it, or [] for none');
  const items = job.items.map((item, i) => {
    const name = `C${i + 1}`;
    const { passed, failed } = said?.[i] ?? { passed: false, failed: item.words.map((_, n) => n + 1) };
    return { ...item, name: `${job.run} ${name}`, passed: passed && Array.isArray(doubts) && !doubts.includes(name), failed: failed.map((n) => item.words[n - 1]), unread: !said, at, role: job.role };
  });
  return { path, record, run: job.run, items, at, problems, rows };
}
/** Saved files and finished runs that no record covers, and logs or records that repeat or disagree. */
function gaps(root, all) {
  const dir = join(root, DIR, "originals");
  const seen = all.filter(({ record }) => record);
  const used = new Set(seen.flatMap(({ record }) => [record.sent?.file, record.answer?.file, record.log?.file]));
  const problems = (existsSync(dir) ? readdirSync(dir) : []).map((name) => `${DIR}/originals/${name}`).filter((file) => !used.has(file)).map((file) => `${file} is not named by any record`);
  for (const [what, key] of [["run", (one) => one.run], ["job", (one) => one.record.sent?.sha256], ["answer", (one) => one.record.answer?.sha256]]) {
    const once = new Map();
    for (const one of seen) {
      if (once.has(key(one))) problems.push(`${one.path} records the same ${what} as ${once.get(key(one))}`);
      once.set(key(one), one.path);
    }
  }
  for (const { path, rows } of seen) for (const row of rows.filter(({ answer }) => answer)) {
    if (!seen.some(({ run, record }) => run === row.run && record.sent?.sha256 === row.sent && record.answer?.sha256 === row.answer && record.answeredAt === row.answeredAt)) problems.push(`${path}'s log has a finished run, ${row.run}, that no record covers`);
  }
  return [...new Set(problems)];
}
/** Everything in docs/astra/, read once and kept in `files`. */
function saved(root, files) {
  if (files.has(DIR)) return files.get(DIR);
  const problems = [];
  const list = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)) : []).filter((name) => !(dir === DIR && ["originals", "readers", "shared"].includes(name))).map((name) => `${dir}/${name}`);
  const all = list(DIR).map((path) => read(root, path));
  problems.push(...all.flatMap((one) => one.problems), ...gaps(root, all));
  const decided = (dir, shape) => list(`${DIR}/${dir}`).flatMap((path) => {
    const value = json(readFileSync(join(root, path), "utf8"), path, shape, problems);
    if (value && hasName(value.by) && !Number.isNaN(moment(value.at))) return [{ ...value, path }];
    if (value) problems.push(`${path} must name who decided, such as "Claude reviewer B", and when`);
    return [];
  });
  const marks = new Map();
  for (const { by, path, marks: own } of decided("readers", READER)) for (const [id, mark] of Object.entries(own ?? {})) {
    if (mark.length !== 2 || !/^[\da-f]{16}$/.test(mark[0]) || !["ordinary", "ordinary number", "Ben"].includes(mark[1])) problems.push(`${path} has a mark for ${id} that can't be read`);
    marks.set(id, [...(marks.get(id) ?? []), { by, block: mark[0], mark: mark[1] }]);
  }
  const clear = new Set(decided("shared", SHARED).flatMap((one) => one.clear ?? []).map((one) => `${one.claim} ${one.block} ${one.failed}`));
  const items = all.flatMap((one) => one.items);
  const faults = items.flatMap((item) => item.failed.map((text) => ({ item, text, words: tokens(typeof text === "string" ? text : JSON.stringify(text)) }))).filter(({ words }) => words.length).map((one) => ({ ...one, runs: runs(one.words) }));
  files.set(DIR, { problems, marks, clear, items, faults });
  return files.get(DIR);
}

/** Problems with an approved claim, whoever approved it. */
export function astraProblems(claim, { root, today, files = new Map(), before = approvedBefore() }) {
  const { problems: broken, marks, clear, items, faults } = saved(root, files);
  const problems = [...broken];
  const byAstra = claim.approvedBy === "Astra";
  const why = benReads(claim);
  if (byAstra) {
    const reader = why ? `Ben must read this one: ${why}` : readerProblem(claim, marks);
    if (reader) problems.push(reader);
    if (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);
  }
  const then = !byAstra && claim.approvedOn < ASTRA_FIRST && Object.hasOwn(before, claim.id) ? before[claim.id] : null;
  const old = then && then.words === fingerprint(claim) && then.scope === claim.scope && claim.surfaces?.every((surface) => then.surfaces.includes(surface));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it, whoever approves it.
  const both = Boolean(claim.audienceReviews);
  const block = claimBlock(claim);
  const about = items.filter(({ id }) => id === claim.id);
  const newest = (list) => list.reduce((last, one) => (!last || one.at > last.at || (one.at === last.at && !one.passed) ? one : last), null);
  let passedAt = Infinity;
  for (const role of both ? ["safety", "teaching"] : [null]) {
    const last = newest(about.filter((one) => !both || one.role === role || (one.role === null && !one.passed)));
    const forRole = role ? ` for ${role}` : "";
    const good = Boolean(last?.passed) && last.block === block && (!role || last.role === role) && !claim.courseCopyFile;
    passedAt = Math.min(passedAt, good ? last.at : -Infinity);
    if (good) {
      if (byAstra && !Number.isNaN(last.at) && claim.approvedOn < new Date(last.at).toISOString().slice(0, 10)) problems.push(`the approval is dated before Astra's answer in ${last.name}`);
    } else if (last && !last.passed) problems.push(`Astra ${last.unread ? "gave an answer that can't be read about" : last.failed.length ? "failed" : "didn't pass"} ${last.name}${forRole}, and no later answer passes it`);
    else if (byAstra || (!old && (both || why))) problems.push(last?.passed ? `Astra passed other words, pages or scope in ${last.name}${forRole}` : `Astra hasn't checked it${forRole}`);
  }
  const texts = says(claim).map(tokens);
  const mine = new Set(texts.flatMap(runs).concat(runs(texts.flat())));
  for (const { item, text, words, runs: theirs } of faults) {
    if (item.id === claim.id || passedAt > item.at) continue;
    if (holds(texts, words)) problems.push(`it holds words that Astra failed in ${item.name}, and no later answer passes it: "${text}"`);
    else if (theirs.some((run) => mine.has(run)) && !clear.has(`${claim.id} ${blockCode(claim)} ${item.name}`)) problems.push(`it shares six words with a text that Astra failed in ${item.name}. It needs a later pass, or a named reviewer in ${DIR}/shared/: "${text}"`);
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
