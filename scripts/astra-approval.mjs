/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-23", "astraReview": "docs/astra/<name>.json"
 * Ben still reads the lines in BEN_READS, after Astra. Those claims say approvedBy "Ben" and name astraReview too, so the
 * two decisions stay apart. Course and Academy lines also need their age-group review (age-group-review.mjs), and two of
 * Astra's jobs read them, one for safety and one for teaching, whoever approves the line. So astraReview lists both files.
 *
 * Nobody types a verdict. docs/astra/originals/ holds the text sent (<name>.sent.md) and Astra's answer (<name>.answer.md),
 * both unchanged, and this check reads the verdicts from them. Our own scripts write every job, so it takes one layout and
 * refuses everything else. It doesn't try to understand another one: send the lines again.
 *
 * THE JOB. One job in each file:
 *     # Run A01: What it is                     "(safety)" or "(teaching)" at the end, for a course or Academy job
 *     ... ([W1.1] and so on, 2 in this job) ...
 *     ## The lines
 *     ### Page W1: /guides/x; /guides/y         pages count up from W1
 *     (CLM-1234. Our note.)                     the note above a line names its claim, until another note on that page does
 *     [W1.1] The exact words                    lines count up from 1 on each page
 *     [W1.2] [Words](https://example.com)       a link, so that both ends of its words and its address are read
 * Between the first page and the next "## " heading only those three kinds of line and empty ones may stand. A note that names a
 * claim starts with its id. A job with numbered lines and no "## The lines" passes nothing, and its words count as unchecked.
 *
 * THE ANSWER. These parts, once each and in this order: VERDICT, FINDINGS, ANSWERS, MISSING, perhaps LATER, then
 *     LINE RECORD
 *     PASSED: W1.1-W1.9, W2.1
 *     FAILED: W1.10
 *     NOT CHECKED: none
 * Every line sent is in one list, once. VERDICT is CLEAN only when nothing failed or went unchecked. Each finding starts J01-1
 * and names a line that failed. An answer that breaks any of this passes nothing. A line that passed is taken back when a
 * finding, an answer or MISSING names it, a range or page it is in, or its page's address,
 * even inside words it suggests. LATER isn't read, so it may stand only
 * straight before LINE RECORD.
 *
 * A CLAIM needs one whole numbered line for each of its texts, with the same words and link addresses, sent under its own id
 * and for every page it lists. docs/astra/<name>.json ties them together:
 *     { "checker": "Astra", "model": "gpt-6.3-astra", "answeredAt": "2026-12-28T22:10:00Z",
 *       "sent": { "file": "docs/astra/originals/<name>.sent.md", "sha256": "..." }, "answer": { "file": "docs/astra/originals/<name>.answer.md", "sha256": "..." },
 *       "delivered": { "by": "Codex run", "run": "A01", "log": { "file": "docs/astra/originals/<name>.log.json", "sha256": "..." } },
 *       "compared": { "by": "Claude reviewer B", "writer": "Claude writer A", "at": "2026-12-28T23:00:00Z", "files": ["<sent sha256>", "<answer sha256>"], "doubts": ["W1.4"] },
 *       "claims": [{ "id": "CLM-1234", "surfaces": ["/guides/x"], "scope": "...", "lines": [{ "text": "...", "item": "W1.1" }] }] }
 * "delivered" ties the answer to the text it answers. The program that asked Astra writes the log: { "runs": [{ "run": "A01",
 * "sent": "<sha256>", "answer": "<sha256>", "answeredAt": "2026-12-28T22:10:00Z" }] }. A job with pictures has "sentCommon" too: the
 * fingerprint of the same text with our shared folder's name in place of the computer's own. Save that copy here. All saved logs must agree, and every
 * finished run in them needs a record, so a failing answer can't be left out.
 * "doubts" lists every line that any words of the answer cast doubt on and that isn't in FAILED or NOT CHECKED, or is empty. No
 * program can read every way of pointing at a line ("W1.3 and those before it"), so that reviewer reads the answer and says so,
 * and a record without it passes nothing. It can only take passes back. This check's own reading, above, is a second look.
 * "compared" names an independent reviewer who set both saved files beside the log, found them whole and
 * unchanged, and found each claim's scope and pages right. This check can't judge a scope, so the record
 * means "Astra's review, copied and compared by <name>".
 *
 * WHO READS IT. A claim Astra approves also says "reader": "ordinary" and "readerBy": the person or reviewer who read the line and
 * decided that Ben needn't. No word list can find every sensitive line, so nothing is taken as ordinary without that. It never
 * overrules BEN_READS. "reader": "Ben" sends a line to Ben.
 *
 * WHAT IS TAKEN. A line passes only when it is written in the plain way listed above PLAIN, below: letters, digits, everyday
 * punctuation, **bold**, gaps such as [date], and links. A record and its log may hold only the fields shown above, each in its own
 * place, once. Everything else is refused, however harmless it looks. This check doesn't try to understand it. The way out is always
 * the same: write it more plainly, or send it again. A claim with three digits or more in it goes to Ben too, unless a named reviewer
 * has read it by hand and listed it in docs/astra-ordinary-numbers.json.
 *
 * THE LATEST ANSWER COUNTS. When an answer fails, doesn't check or can't be read on the same words, on any page, every approved
 * claim with those words is blocked, whoever approved it, until a later answer passes them and the claim names that one. The same
 * words include a sentence of a longer line, a line with a value left out, and up to four lines next to each other that make up the claim.
 * They also include any six words in a row that both hold, and a whole line of three words or more that the other holds, however either is
 * marked or split. Inside one answer that passed the claim's own line, only the first kind counts, because Astra saw both together.
 * Nobody can explain that away or overrule it here, Ben included: change the words, or send them again.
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
/** What a tag says only to a screen reader or in a pop-up. Null for one that isn't written out in full. */
const labels = (tag) => [...tag.matchAll(/\s(?:aria-label|aria-description|title|alt)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*(["'`])([^"'`{}]*)\3\s*\})?/gi)].map(([, a, b, , c]) => a ?? b ?? c ?? null);
/**
 * THE ONLY WAY A LINE MAY BE WRITTEN. sentForm takes this and nothing else. It never tries to understand another spelling:
 * - letters, digits, spaces and the punctuation in PLAIN;
 * - **bold**, which it takes out;
 * - a gap the page fills in: [date], or \u2026;
 * - a link, as [words](address), or as <a href="address">words</a> with nothing else in the tag. The address is one of ADDRESS;
 * - a number to ring, as [0800 1111](tel:08001111). It dials the number it shows, and no digit comes next to it on either side,
 *   whatever spaces, brackets or punctuation stand between.
 * So no other HTML, no code such as &nbsp;, no title on a link, no other mark. Write the line more plainly, and send it again.
 */
const PLAIN = /^[A-Za-z\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u00ff\u0174-\u0177\d .,;:?!'"\u2019\u2018\u201c\u201d()\u2013\u2014\u2026%/&\u00a3+=@\u2192>\u00d7\u00b7\u00b2\u2212-]*$/;
const ADDRESS = /^(?:https:\/\/[\w-]+(?:\.[\w-]+)+(?:[/?#][\w./?=&%#~+:@,!-]*)?|\/(?!\/)[\w./?=&%#-]*|#[\w-]+)$/;
const DIALS = /^tel:\+?\d{3,15}$/;
const UK = (number) => number.replace(/[^\d+]/g, "").replace(/^\+44/, "0");
function sentForm(text) {
  // An & that starts a code would be read as another character.
  if (/&(?=[#\w]+;|[a-z\d#]|[A-Z]{2})/.test(text) || /\[x\]/i.test(text)) return null; // [x] can be drawn as a tick box.
  if (/\]\([^)]*\*|<[^>]*\*/.test(text)) return null; // Bold inside an address would be taken out here and not on the page.
  const raw = String(text).replace(/\s+/g, " ").trim().replace(/\*\*([^*]+)\*\*/g, "$1").replace(/<a href="([^"<>\s]*)">([^<>[\]]+)<\/a>/g, "[$2]($1)");
  if (raw.includes("![")) return null; // A picture, not a link.
  let [form, seen, rings] = ["", "", []];
  // Every other piece is a link: words, then address.
  for (const [i, piece] of raw.split(/(\[[^[\]]+\]\([^()\s]*\))/).entries()) {
    if (i % 2 === 0) {
      // A gap stands alone. Next to another bracket it could be a link that this doesn't know.
      if (!PLAIN.test(piece.replace(/\[[A-Za-z][A-Za-z '\u2019]{0,29}\](?! ?[[(:])/g, ""))) return null;
      [form, seen] = [form + piece, seen + piece];
      continue;
    }
    const [, words, to] = /^\[(.+)\]\((.*)\)$/.exec(piece);
    if (!PLAIN.test(words) || !/[A-Za-z\d]/.test(words)) return null;
    if (DIALS.test(to)) {
      if (!/^\+?[\d ()-]+$/.test(words) || UK(words) !== UK(to)) return null;
      rings.push([seen.length, seen.length + words.length]);
      form += `[${words}](tel:${UK(to)})`;
    } else if (ADDRESS.test(to)) form += piece;
    else return null;
    seen += words;
  }
  if (!/[A-Za-z\d]/.test(seen)) return null;
  // A number that carries on outside its link: tapping "1111" in "(0800) 1111" rings someone else.
  if (rings.some(([from, to]) => /\d[^A-Za-z\u00c0-\u0177\d]*$/.test(seen.slice(0, from)) || /^[^A-Za-z\u00c0-\u0177\d]*\d/.test(seen.slice(to)))) return null;
  return form;
}
/** Whether a claim's words are the line that was sent, links and all. A phone link counts only when Astra saw it as a link. */
const sentAs = (words, line) => line !== null && words === line;
/** As a page shows it: no tags, the number in a <Tel n="999" /> link, and "9&#57;9" reads as 999. */
const rendered = (text) => marked(String(text ?? "")).replace(/<Tel n="([\d ]+)" ?\/>/g, "$1").replace(/<\/?(?:br|div|h\d|li|ol|p|ul)\b[^>]*>/gi, " ").replace(/<\/?(?:a|b|em|i|span|strong|u)\b[^>]*>/gi, "")
  .replace(/[\s\S]+/, decoded);
/** Keeps each answer, because every approved claim is compared with every line Astra failed. */
const remember = (make) => { const kept = new Map(); return (text) => { if (!kept.has(text)) kept.set(text, make(text)); return kept.get(text); }; };
const shown = remember((text) => clean(rendered(text)));
/** Letters and digits only. A point inside a number stays, so £9.99 is never £999. */
const letters = remember((text) => text.toLowerCase().replace(/(\d),(?=\d{3}(?!\d))/g, "$1").replace(/(?<=\d)\.(?=\d)/g, "\u00b7").replace(/[^\p{L}\p{N}\u00b7]+/gu, ""));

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

const ODD = "it isn't written in the plain way this check can read";
const DIGITS = "it has three digits or more, which may be a number to ring, and it isn't in docs/astra-ordinary-numbers.json";
const listed = () => (numbers ??= JSON.parse(readFileSync(join(HERE, "../docs/astra-ordinary-numbers.json"), "utf8")));
/** Lines Ben had approved before the check began to ask about these two, with a fingerprint of their words. */
const benBefore = () => listed().approvedByBenBefore;
let numbers;
/** Whether a named reviewer has read these exact words and said that the number in them is ordinary, such as a price or a finding. */
function readByHand(claim) {
  const { claims } = listed();
  const one = Object.hasOwn(claims, claim.id) ? claims[claim.id] : null;
  return Boolean(one) && one.words === fingerprint(claim) && hasName(one.by);
}

/** Why Ben must read this claim, or null. */
export function benReads(claim) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  if (claim.reader !== undefined && claim.reader !== "ordinary") return "it is marked for Ben to read"; // For meaning that no word list can spot.
  const own = claimText(claim).filter((one) => typeof one === "string");
  // Sentences can stand one after the other on a page, so the rules read all of a claim's words as one text too.
  const whole = own.map(plainly).join(" ");
  // Once as it stands, and once with no punctuation, so that a colon or a full stop between two texts doesn't part a phrase.
  const words = [...own, whole, whole.replace(/[^\p{L}\p{N}'\u2019-]+/gu, " ")];
  // As written, and as people read it, with every kind of dash as a hyphen, and once more with "live-location" as two words.
  const text = words.flatMap((one) => [shown(one), plainly(one)]).map((one) => one.replace(/[\p{Pd}\u2212]/gu, "-"))
    .flatMap((one) => [one, one.replace(/(?<=\p{L})-(?=\p{L})/gu, " ")]).join("\n");
  const rule = BEN_READS.find(({ words, places, ids, pages, raw }) => words?.test(raw ? `${text}\n${decoded(own.join("\n"))}` : text) || ids?.has(claim.id) || (pages && ([...claim.surfaces, ...(claim.sources ?? [])].some(unlisted) || claim.surfaces.some((place) => /^(?!\/|https?:).*\b(?:guide|playbook|platform)s?\b/i.test(place))))
    || (places && [...claim.surfaces, ...(claim.sources ?? [])].some((place) => places.test(place))));
  if (rule) return `it is ${rule.why}`;
  if (own.some((one) => sentForm(one) === null)) return ODD;
  // Three digits or more, whatever stands between them, may be a number to ring. A year on its own isn't, unless the claim talks of ringing.
  const digits = /(?:\b(?:call|ring|dial|text|txt|message|whatsapp|sms|number|contact|reach us)|phon(?:e|ing))/i.test(whole) ? whole
    : whole.replace(/(?<![\d.,/+-] ?|\d[^A-Za-z\d]{0,9})(?:19|20)\d\d(?![^A-Za-z\d]{0,9}\d)/g, "year");
  // An address can hold a number to message too.
  const message = own.some((one) => /(?:wa\.me|t\.me|whatsapp\.com|signal\.me|m\.me)\/|[?&](?:phone|tel|number)=/i.test(one));
  if ((message || /\d(?:[^A-Za-z\d]*\d){2,}/.test(digits)) && !readByHand(claim)) return DIGITS;
  return null;
}

const sentences = remember((text) => text.split(/(?<=[.?!][\u201d"'\u2019)]?)(?<!(?:^|[.?!]\s)\.{3})\s+/));
/** For failures only: whether the text is the whole line, or whole sentences of it in order. */
function within(line, text, same = (value) => value) {
  const [all, part] = [sentences(line).map(same), sentences(text).map(same)];
  return same(line) === same(text) || all.some((_, i) => part.every((one, j) => one && one === all[i + j]));
}
/** Where a page puts a value in: "\u2026", "...", "[date]" or "${name}". */
const GAP = /\u2026|\.{3}|\[[\w '\u2019]{1,30}\]|\$\{[^}]*\}/;
const pieces = remember((text) => text.split(GAP).map(letters));
/** Without spaces, or marks around it: "(\u00a399/yr)," is \u00a399/yr. */
const bare = remember((value) => value.replace(/\s+/g, "").replace(/^[-([{*_"'\u2018\u201c\u2013\u2014]+|[)\]}*_"'\u2019\u201d.,:;?!]+$/g, "").toLowerCase());
/** How to tell whether a text with values left out, such as "Pay £\u2026 now.", could be another text once a page puts them in. Null when it leaves none out. */
const template = remember((text) => {
  const bits = GAP.test(text) ? pieces(text) : [];
  if (bits.length < 2) return null;
  // With almost no letters, as in "£\u2026/yr" or "\u2026%", the signs decide, and only a number can fill the gap.
  if (bits.join("").length < 3) {
    const signs = text.replace(/\s+/g, "").toLowerCase().split(GAP);
    signs[0] = signs[0].replace(/^[-([{*_"'\u2018\u201c\u2013\u2014]+/, "");
    signs[signs.length - 1] = signs.at(-1).replace(/[)\]}*_"'\u2019\u201d.,:;?!]+$/, "");
    if (!signs.join("")) return null;
    const whole = new RegExp(`^${signs.map((bit) => bit.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")).join("[\u00a3$\u20ac]?[\\d.,]*\\d")}$`);
    return (one) => whole.test(bare(one));
  }
  const [first, end, middle] = [bits[0], bits.at(-1), bits.slice(1, -1)];
  return Object.assign((_one, whole) => {
    const last = whole.length - end.length;
    let from = first.length;
    if (!whole.startsWith(first) || !whole.endsWith(end) || last < from) return false;
    for (const bit of middle) {
      const found = whole.indexOf(bit, from);
      if (found < 0 || found + bit.length > last) return false;
      from = found + bit.length;
    }
    return true;
  }, { start: first.slice(0, 4) });
});
/** A line and each of its sentences, with their letters. */
const each = remember((text) => [...new Set([text, ...sentences(text)])].map((one) => ({ one, whole: letters(one) })));
/** The same for each sentence of a line, and the whole of it. */
const templates = remember((text) => (GAP.test(text) ? each(text).map(({ one }) => { const fits = template(one); return fits && Object.assign((...all) => fits(...all), { start: fits.start, text: one }); }).filter(Boolean) : []));
/** With only line breaks and spacing evened out. For a pass, nothing else may differ between what was sent and what a page shows. */
const spaced = (text) => marked(String(text)).replace(/\s+/g, " ").trim();
const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const LINES = "## The lines";
/** Guides whose address changed on 27 December 2026, and nothing else: old address to new. A line sent for the old one was sent for the new one. */
const RENAMED = { "/guides/nudify-apps": "/guides/ai-photo-apps", "/guides/deepfake-of-your-child": "/guides/picture-help" };
/** One job as it was sent: its run, its pages and its numbered lines. "problem" says what isn't in the layout. */
function sentJob(text) {
  const all = text.split(/\r?\n/);
  const title = /^# Run ([A-Z]+\d+): (.+)$/.exec(all[0]);
  const starts = all.flatMap((line, i) => (line === LINES ? [i] : []));
  const items = new Map();
  if (!title) return { problem: 'must start "# Run A01: what it is"', items };
  const job = { run: title[1], items, role: /\(safety\)$/.test(title[2]) ? "safety" : /\(teaching\)$/.test(title[2]) ? "teaching" : null };
  if (!starts.length) {
    // A job about code has no lines, and passes no words. One that does hold numbered lines isn't in the layout, so none of
    // them passes, and each blocks its words until a job in the layout passes them.
    // However and wherever the number stands: the words on either side of it count, and the next four lines too when it stands alone or
    // with only a note such as "(heading)". That can block a little more than it must, never less.
    for (const [i, line] of all.entries()) {
      const [number] = /\b[A-Z]\d+\.\d+(?![\d.])/i.exec(line) ?? [];
      if (!number) continue;
      const wordy = (one) => one.replace(/\([^()]*\)|<[^<>]*>/g, " ").match(/[A-Za-z]{2,}/g)?.length > 1;
      const sides = line.split(number).filter((one) => /[A-Za-z]/.test(one));
      const texts = [...sides, ...(sides.some(wordy) ? [] : all.slice(i + 1).filter((one) => /[A-Za-z]/.test(one)).slice(0, 4))];
      for (const text of texts) items.set(`${number}#${items.size}`, { text: text.replace(/^[\s*_|:\])]+|[\s|*_[(]+$/g, "").replace(/^\((?:heading|title)\) /, ""), pages: [], claims: [] });
    }
    return { ...job, code: true, ...(items.size && { unlaid: `the job has numbered lines but no "${LINES}"` }) };
  }
  if (starts.length > 1) return { ...job, problem: `has "${LINES}" twice` };
  const end = all.findIndex((line, i) => i > starts[0] && /^##? /.test(line));
  const body = all.slice(starts[0] + 1, end < 0 ? undefined : end);
  if ([...all.slice(0, starts[0]), ...(end < 0 ? [] : all.slice(end))].some((line) => /^(?:\[W\d+\.\d+\] |### Page W)/.test(line))) return { ...job, problem: `has numbered lines outside "${LINES}"` };
  let [page, pages, claims, noted, count] = [0, [], [], false, 0];
  for (const [i, line] of body.entries()) {
    const heading = /^### Page W(\d+): (\S.*)$/.exec(line);
    const words = /^\[W(\d+)\.(\d+)\] (?:\((?:heading|title)\) )?(\S.*)$/.exec(line);
    if (!line.trim()) continue;
    if (heading) {
      if (+heading[1] !== ++page) return { ...job, problem: `has page W${heading[1]} out of order` };
      [pages, claims, noted, count] = [heading[2].split("; ").flatMap((at) => (Object.hasOwn(RENAMED, at) ? [at, RENAMED[at]] : [at])), [], false, 0];
    } else if (words) {
      if (+words[1] !== page || +words[2] !== ++count) return { ...job, problem: `has line W${words[1]}.${words[2]} out of order` };
      items.set(`W${page}.${count}`, { text: words[3], pages, claims });
      noted = false;
    } else if (page && /^\(.*\)$/.test(line)) {
      const ids = /^\((CLM-\d+(?:-\d+)?(?:, CLM-\d+(?:-\d+)?)*)[.)]/.exec(line)?.[1].split(", ") ?? [];
      // Every note since the last line belongs to the next one. Notes with no id keep the claim of the line above.
      if (!ids.length && /CLM-/i.test(line)) return { ...job, problem: `has a note that doesn't start with its claim: "${line.slice(0, 60)}"` };
      if (ids.length) [claims, noted] = [noted ? [...claims, ...ids] : ids, true];
    } else if (page) return { ...job, problem: `has words with no number: "${line.slice(0, 60)}"` };
    else if (/^[[(#]/.test(line)) return { ...job, problem: `has "${line.slice(0, 60)}" before its first page` };
  }
  if (!items.size) return { ...job, problem: "has no numbered lines" };
  if (!text.includes(`([W1.1] and so on, ${items.size} in this job)`)) return { ...job, problem: `doesn't say it holds ${items.size} lines` };
  return job;
}

const PARTS = ["VERDICT", "FINDINGS", "ANSWERS", "MISSING", "LINE RECORD", "PASSED", "FAILED", "NOT CHECKED"];
/** W1.1 or W1.1-W1.9 as line numbers, or null. Both ends must be on one page, in order and sent. */
function span(text, order) {
  const [, page, from, endPage, to] = /^W(\d+)\.(\d+)(?:-W(\d+)\.(\d+))?$/.exec(text) ?? [];
  if (!page || (to && (endPage !== page || +to <= +from))) return null;
  const items = Array.from({ length: (to ?? from) - from + 1 }, (_, i) => `W${page}.${+from + i}`);
  return items.every((item) => order.includes(item)) ? items : null;
}
/** Which lines passed. Anything out of the layout, or that casts doubt nobody can place, passes none: { passed, failed, unread }. */
function verdict(answer, job) {
  const order = [...job.items.keys()];
  const none = (unread) => ({ passed: new Set(), failed: new Set(), unread });
  if (job.unlaid) return none(job.unlaid);
  const text = answer.replace(/\r/g, "").replace(/\*\*/g, "").replace(/^#+ +/gm, "");
  const heads = [...text.matchAll(/^(VERDICT|FINDINGS|ANSWERS|MISSING|LINE RECORD|PASSED|FAILED|NOT CHECKED|LATER)\b/gm)];
  if (heads.filter(([label]) => label !== "LATER").map(([label]) => label).join() !== PARTS.join()) return none("its parts aren't the eight asked for, once each and in order");
  const part = Object.fromEntries(heads.map((found, i) => [found[0], text.slice(found.index + found[0].length, heads[i + 1]?.index).replace(/^:/, "").trim()]));
  if (heads.some(([label], i) => label === "LATER" && heads[i + 1]?.[0] !== "LINE RECORD")) return none("LATER may stand only straight before LINE RECORD");
  if (heads.filter(([label]) => label === "LATER").length > 1 || part["LINE RECORD"]) return none("it has more under LINE RECORD than three lists");
  const lists = {};
  for (const name of ["PASSED", "FAILED", "NOT CHECKED"]) {
    const runs = part[name] === "none" ? [] : part[name].split(", ").map((one) => span(one, order));
    if (runs.includes(null)) return none(`its ${name} list isn't only line numbers that were sent`);
    lists[name] = runs.flat();
  }
  const sorted = [...lists.PASSED, ...lists.FAILED, ...lists["NOT CHECKED"]];
  if (sorted.length !== order.length || new Set(sorted).size !== order.length) return none("it doesn't put every line in one list");
  const faults = new Set([...lists.FAILED, ...lists["NOT CHECKED"]]);
  if (!["CLEAN", "FIX FIRST", "INCOMPLETE"].includes(part.VERDICT) || (part.VERDICT === "CLEAN") !== !faults.size) return none(`its verdict is ${part.VERDICT}, and its lists say something else`);
  // Lines named in the words. An address of a web page holds no line number.
  const [pageCount, lineCount] = [new Set(order.map((item) => item.split(".")[0])).size, Math.max(...order.map((item) => +item.split(".")[1]))];
  const named = (words) => {
    const plain = words.replace(/\[([^\]]*)\]\([^)]*\)/g, (_all, label) => (/w\d/i.test(label) ? label : " ")).replace(/https?:\/\/[^\s)]+/g, " ")
      .replace(/[`_*()[\]]/g, " ").replace(/\u2212/g, "-").toUpperCase();
    const joined = String.raw`(?:[,;/+&~]|AND|OR|UP TO|DOWN TO|ALL THE WAY TO|UNTIL|TILL|TO|THROUGH TO|THROUGH|THRU|\.{2,3}|[\u2026\u2192]|-?>|[-\u2010-\u2015]>?)`;
    // A range with one end or no numbers, or a line number with a space in it: nobody can place it.
    if (/\bBETWEEN W\d|\bW\s+\d+\.\d|\b(?:LINES?|PAGES?)\s+\.\d|\bW\d+(?:\.\d+)?\s+(?:ONWARDS?|UPWARDS?|DOWNWARDS?|AND (?:ON|UP|AFTER|BELOW|ABOVE|DOWN)\s*(?:[.,;:]|$)|AND (?:THE|EVERYTHING|ALL)\b[^.\n]{0,20}\b(?:NEXT|AFTER|BELOW|ABOVE|FOLLOWING|REST)\b|(?:UP )?TO THE (?:END|LAST|BOTTOM|FINAL|REST)\b)/m.test(plain)) return null;
    // "W1.3 and those before it", "W1.3, plus the two above": lines given only by where they stand, straight after a number.
    // Further away, such words are mostly about the page ("a step above the price"). The reviewer's "doubts" hold the rest.
    const side = "(?:BEFORE|AFTER|ABOVE|BELOW|EARLIER|LATER|PREVIOUS|PRECEDING|PRIOR|FOLLOWING|NEXT|AROUND|EITHER SIDE|BESIDE|ADJOINING|ADJACENT|UPWARDS?|DOWNWARDS?|ONWARDS?)";
    const some = String.raw`(?:THOSE|THESE|THEM|ONES|LINES?|OTHERS|EVERYTHING|ANYTHING|EACH|EVERY ONE|ALL|BOTH|THE (?:ONES?|TWO|THREE|FOUR|FIVE|SIX|\d+|FEW|LINES?|OTHERS?|REST))`;
    const placed = String.raw`(?:${some}\b[^.\n]{0,30}\b${side}\b|(?:THE |ALL |ANY )?${side}\s+(?:ONES?|LINES?|TWO|THREE|FOUR|FIVE|\d+)\b|(?:THE |ITS |ANY )?(?:IMMEDIATE )?(?:NEIGHBOU?RS?|PREDECESSORS?|SUCCESSORS?)\b|(?:NEIGHBOU?RING|ADJOINING|ADJACENT) LINES?\b)`;
    if (new RegExp(String.raw`\bW\d+(?:\.\d+)?\s*(?:[,;]\s*)?(?:(?:AND|OR|PLUS|WITH|AS WELL AS|ALONG WITH|TOGETHER WITH|[,;&+])\s*${placed}|(?:AND|OR|PLUS|&|\+)\s*(?:THE )?${side}\s*(?:[.,;:]|$))`, "m").test(plain)
      || /\b(?:EVERYTHING|ANYTHING|ALL|LINES|THOSE|ONES)\b[^.\n]{0,20}\b(?:UP TO|UNTIL|BEFORE|AFTER|ABOVE|BELOW|PRECEDING|FOLLOWING)\s+W\d/.test(plain)) return null;
    // "W1.1, 2 and 3", "line 1 is wrong" or "page 2 is unsafe", with a number this job has. Page 26 of a source, line 300 of a
    // file, 999 and 14 days are something else.
    const unit = String.raw`(?!\d|\s*(?:%|(?:MINUTE|HOUR|DAY|WEEK|MONTH|YEAR)S?\b|[AP]M\b))`;
    if ([...plain.matchAll(new RegExp(String.raw`\bW\d+(?:\.\d+)?\s*${joined}\s*(?:LINES?\s+)?(\d+)${unit}`, "g"))].some(([, n]) => +n <= lineCount)) return null;
    if (new RegExp(String.raw`\bW\d+(?:\.\d+)?\s*${joined}\s*\.\d`).test(plain)) return null;
    if ([...plain.matchAll(/\b(LINE|PAGE)S?\s+(?:NUMBERS?\s+|NO\.?\s*|#\s*)?(\d+)/g)].some(([, kind, n]) => +n <= (kind === "LINE" ? lineCount : pageCount))) return null;
    const out = [];
    for (const [, from, to] of plain.matchAll(new RegExp(String.raw`\b(W\d+(?:\.\d+)?)(?:\s*(?:(?:UP TO|DOWN TO|ALL THE WAY TO|UNTIL|TILL|TO|THROUGH TO|THROUGH|THRU)\b(?:\s+(?:AND INCLUDING|LINE|PAGE|THE)\b)*|\.{2,3}|[\u2026\u2192~]|[-\u2010-\u2015]>?)\s*(W\d+(?:\.\d+)?))?`, "g"))) {
      const ends = [from, to].filter(Boolean).map((one) => order.flatMap((item, i) => (item === one || item.startsWith(`${one}.`) ? [i] : [])));
      if (ends.some((end) => !end.length)) return null;
      const at = ends.flat();
      out.push(...order.slice(Math.min(...at), Math.max(...at) + 1));
    }
    return out;
  };
  const findings = /^none\.?$/i.test(part.FINDINGS) ? [] : part.FINDINGS.split(/^(?=J\d+-\d+\b)/m).filter((one) => one.trim());
  if (lists.FAILED.length && !findings.length) return none("it fails lines and has no findings");
  for (const one of findings) if (!/^J\d+-\d+\b/.test(one) || !named(one)?.some((item) => faults.has(item))) return none(`a finding names no line that failed: "${one.slice(0, 60)}"`);
  // The ways Astra says that nothing is missing, with this job's own count. Any other words about lines must give their numbers.
  const count = `${order.length} (?:numbered |supplied )?lines`;
  const gapsNamed = part.MISSING.replace(new RegExp(`^None[.;,] All ${count} (?:were |are )?checked\\.?$`, "i"), "")
    .replace(new RegExp(`^(?:None|No [^.\\d]*\\bgaps) for the ${count}(?:\\.|$)`, "i"), "").replace(/(?<=^|[.)]\s+)No (?:numbered )?lines? (?:remains?|is|are|was|were) (?:unchecked|missing)(?:\.(?=\s|$)|$)/gi, "");
  if (/\b(?:all|every|each|both|any|none|no|neither|not one|most|many|some|several|remaining|other|rest|first|last|above|below|these|those|following|whole|entire)\b[^.]{0,40}\blines?\b/i.test(gapsNamed)) return none("MISSING points at lines without their numbers");
  const doubts = new Set();
  const addresses = new Set();
  for (const words of [text.slice(0, heads[0].index), part.FINDINGS, part.ANSWERS, part.MISSING]) {
    const items = named(words);
    if (!items) return none("its words name lines in a way that can't be read");
    items.forEach((item) => doubts.add(item));
    for (const [, path] of words.matchAll(/(?:(?<![\w@.-])(?:https?:\/\/)?(?:[\w-]+\.)*(?:keepwise\.uk|workers\.dev)(?=\/)|(?<![\w./:])(?=\/[\w[]))(\/(?:[\w[\]-][\w/[\]-]*)?)/g)) addresses.add(path.replace(/(?<=.)\/$/, "").toLowerCase());
  }
  for (const [item, { pages }] of job.items) if (pages.some((page) => addresses.has(page.toLowerCase()))) doubts.add(item);
  return { passed: new Set(lists.PASSED.filter((item) => !doubts.has(item))), failed: new Set(lists.FAILED), unread: null };
}

/** A time such as "2026-12-23T09:10:00Z", or NaN. */
const moment = (time) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?Z$/.test(time ?? "") && realDay(time.slice(0, 10)) ? Date.parse(time) : NaN;
/** Whether a decision, with its day and perhaps its time, came at or after a time. On the same day, only a time can say. */
const decidedAfter = (day, time, from) => day > String(from).slice(0, 10) || (String(time).slice(0, 10) === day && moment(time) >= moment(from));

const FILE_FIELDS = { file: 1, sha256: 1 };
/** Every field a record and a log may hold, at every level. One in any other place, such as "doubts" inside a claim, would be passed over. */
const RECORD = { checker: 1, model: 1, answeredAt: 1, sent: FILE_FIELDS, answer: FILE_FIELDS, delivered: { by: 1, run: 1, log: FILE_FIELDS },
  compared: { by: 1, writer: 1, at: 1, files: [1], doubts: [1] }, claims: [{ id: 1, surfaces: [1], scope: 1, lines: [{ text: 1, item: 1 }] }] };
const LOG = { runs: [{ run: 1, sent: 1, sentCommon: 1, answer: 1, answeredAt: 1 }] };
/** Where a value holds a field that its shape doesn't name, or something other than one word, number or list where one belongs. */
function strange(value, shape, at = "") {
  if (value === undefined || (value === null && shape === 1 && !at.endsWith("]"))) return [];
  if (shape === 1) return typeof value === "object" ? [at || "the whole of it"] : [];
  if (Array.isArray(shape)) return Array.isArray(value) ? value.flatMap((one, i) => strange(one, shape[0], `${at}[${i}]`)) : [at];
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [at || "the whole of it"];
  return Object.entries(value).flatMap(([field, one]) => Object.hasOwn(shape, field) ? strange(one, shape[field], at ? `${at}.${field}` : field) : [at ? `${at}.${field}` : field]);
}
/** One record, with what Astra's answer says about each line that was sent. */
function read(root, path) {
  const problems = [];
  let record;
  let twice = [];
  try {
    const text = readFileSync(join(root, path), "utf8");
    twice = repeatedFields(text);
    record = JSON.parse(text);
  } catch { /* Said below. */ }
  if (!record || typeof record !== "object") return { problems: [`${path} is not JSON`], items: new Map(), at: NaN, rows: [] };
  const need = (ok, problem) => { if (!ok) problems.push(`${path} ${problem}`); };
  // JSON.parse keeps only the last of two fields with one name, so a second "doubts" would wipe out the first.
  need(!twice.length, "has a field twice, so a merge may have joined two records");
  const odd = strange(record, RECORD);
  need(!odd.length, `has a field this check doesn't know, or one in the wrong place: ${odd.slice(0, 3).join(", ")}`);
  need(record.checker === "Astra" && typeof record.model === "string" && /\bastra\b/i.test(record.model), 'must have checker "Astra" and name the Astra model that answered');
  const at = moment(record.answeredAt);
  need(!Number.isNaN(at), 'needs answeredAt, such as "2026-12-23T09:10:00Z"');
  const { by, writer, at: comparedAt, files } = record.compared ?? {};
  need(hasName(by) && WRITER.test(writer) && by.split(" ")[2] !== writer.split(" ")[2], 'must name who compared the saved files with the log, such as "Claude reviewer B", and that can\'t be their writer, such as "Claude writer A"');
  need(moment(comparedAt) >= at, 'needs the time it was compared, such as "2026-12-23T10:00:00Z", at or after the answer');
  need(sameList(files, [record.sent?.sha256, record.answer?.sha256]), "must give the fingerprints of the two files that were compared, sent then answer");
  const original = (label, one) => {
    const { file, sha256 } = one ?? {};
    if (typeof file !== "string" || !ORIGINAL[label].test(file) || !existsSync(join(root, file))) { need(false, `must name the original "${label}" file in ${DIR}/originals/`); return ""; }
    const bytes = readFileSync(join(root, file));
    need(createHash("sha256").update(bytes).digest("hex") === sha256, `gives a different fingerprint from ${file}`);
    return bytes.toString("utf8");
  };
  const job = sentJob(original("sent", record.sent));
  need(!job.problem, `names a job that ${job.problem}`);
  const answer = verdict(original("answer", record.answer), job);
  const { by: handed, run, log } = record.delivered ?? {};
  let rows = [];
  try {
    const text = original("log", log);
    need(!repeatedFields(text).length, "names a log that has a field twice");
    const saved = JSON.parse(text);
    need(!strange(saved, LOG).length, `names a log with a field this check doesn't know: ${strange(saved, LOG).slice(0, 3).join(", ")}`);
    // An answer that came back has a fingerprint. Without it, a failing answer would look like a run that never finished.
    need((saved.runs ?? []).every((row) => (row?.answeredAt === undefined && (row?.answer === undefined || row.answer === null)) || /^[\da-f]{64}$/.test(row.answer)), "names a log with an answer that has no fingerprint");
    rows = saved.runs;
  } catch { /* Said below. */ }
  if (!Array.isArray(rows)) rows = [];
  const own = rows.filter((row) => row?.answer && row.answer === record.answer?.sha256 && (row.sentCommon ?? row.sent) === record.sent?.sha256);
  need(handed === "Codex run" && own.length === 1 && own[0].run === run && run === job.run, "must name the run log that ties this answer to the text sent, in one entry, and the run the job names");
  need(own.every((row) => row.answeredAt === record.answeredAt), "must give answeredAt as the log does");
  need(Array.isArray(record.claims), "needs a list of claims");
  const { doubts } = record.compared ?? {};
  need(Array.isArray(doubts) && doubts.every((item) => job.items.has(item)), 'must say in "doubts" which lines sent the answer\'s words cast doubt on, in the opinion of the reviewer who compared it, or [] for none');
  const doubted = new Set(Array.isArray(doubts) ? doubts : []);
  const items = new Map([...job.items].map(([item, line]) => [item, { ...line, text: line.text, form: sentForm(line.text), passed: answer.passed.has(item) && !doubted.has(item), failed: answer.failed.has(item) }]));
  return { record, items, at, problems, rows, role: job.role, unread: answer.unread };
}

/** Saved files and finished runs that no record covers, and logs that disagree. Someone could otherwise leave a failure out or give an old pass a later time. */
function gaps(root, all) {
  const dir = join(root, DIR, "originals");
  const seen = [...all.entries()].filter(([, { record }]) => record);
  const names = (existsSync(dir) ? readdirSync(dir) : []).map((name) => `${DIR}/originals/${name}`);
  const used = new Set(seen.flatMap(([, { record }]) => [record.sent?.file, record.answer?.file, record.delivered?.log?.file]));
  const problems = names.flatMap((file) => (!Object.values(ORIGINAL).some((one) => one.test(file)) ? [`${file} must end .sent.md, .answer.md or .log.json`] : used.has(file) ? [] : [`${file} is not named by any record`]));
  // One job sent has one answer and one record.
  for (const kind of ["sent", "answer"]) {
    const once = new Map();
    for (const [path, { record }] of seen) {
      const sha = record[kind]?.sha256;
      if (once.has(sha)) problems.push(`${path} records the same ${kind === "sent" ? "job" : "answer"} as ${once.get(sha)}`);
      once.set(sha, path);
    }
  }
  const rows = seen.flatMap(([, { rows: some, record }]) => some.filter((row) => row?.answer).map((row) => ({ row, file: record.delivered.log.file })));
  const known = new Map();
  for (const { row, file } of rows) {
    const text = JSON.stringify([row.run, row.sent, row.sentCommon, row.answer, row.answeredAt]);
    for (const key of [`sent ${row.sent}`, `answer ${row.answer}`, ...(row.sentCommon ? [`sent ${row.sentCommon}`] : [])]) {
      if (known.has(key) && known.get(key) !== text) problems.push(`${file} disagrees with another entry about run ${row.run}`);
      known.set(key, text);
    }
    if (!seen.some(([, { record }]) => record.answer?.sha256 === row.answer && record.sent?.sha256 === (row.sentCommon ?? row.sent))) problems.push(`${file} has a finished run, ${row.run}, that no record covers`);
  }
  return [...new Set(problems)];
}

/** Every record, named or not, so a failure can't be left out. `files` caches them. */
function records(root, files) {
  if (files.has(DIR)) return files.get(DIR);
  const all = new Map((existsSync(join(root, DIR)) ? readdirSync(join(root, DIR)) : []).filter((name) => name !== "originals")
    .map((name) => [`${DIR}/${name}`, read(root, `${DIR}/${name}`)]));
  files.set(DIR, { all, problems: [...[...all.values()].flatMap((one) => one.problems), ...gaps(root, all)] });
  return files.get(DIR);
}

/** Problems with one pass this claim names: Astra passed these exact words, for this claim, on these pages. */
function passProblems(claim, all, name) {
  const file = typeof name === "string" ? name : "";
  if (!FILE.test(file)) return [`astraReview must name a .json file in ${DIR}/`];
  if (!all.has(file)) return [`${file} does not exist`];
  const { record, items, problems, unread } = all.get(file);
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
    if (!line) { out.push(`${file}: line ${item} wasn't sent`); continue; }
    if (!line.passed) out.push(`${file}: Astra did not pass ${item}: "${text}"${unread ? `. The answer can't be read: ${unread}` : ""}`);
    if (!line.claims.includes(claim.id)) out.push(`${file}: line ${item} was sent for ${line.claims.join(", ") || "no claim"}, not ${claim.id}`);
    const words = sentForm(text);
    if (words === null) out.push(`${file}: "${text}" has hidden or unusual parts, or a link that can't be read or rings another number than it shows. This check takes only the plain forms listed above PLAIN. Write it that way and send it again`);
    else if (!sentAs(words, line.form)) out.push(`${file}: "${text}" isn't the whole of line ${item}, with its links, as it was sent`);
    for (const surface of claim.surfaces) if (!line.pages.includes(surface)) out.push(`${file}: line ${item} wasn't sent for ${surface}`);
  }
  if (!decidedAfter(claim.approvedOn, claim.approvedAt, record.compared.at)) out.push(`the approval must not come before ${file} was compared. If both were on one day, give approvedAt`);
  return out;
}

/** A text as bare words, with a stop where a page puts a value in: no run of words goes across one. */
const bareWords = remember((text) => text.replace(new RegExp(GAP.source, "g"), " \u0000 ").toLowerCase().replace(/['\u2018\u2019]/g, "").split(/[^\p{L}\p{N}\u0000]+/u).filter(Boolean));
const RUN = 6;
/** Every run of six words in a list, and the whole of a shorter text of three words or more. */
const runsOf = (words, size = RUN) => words.flatMap((_, i) => { const run = words.slice(i, i + size); return run.length === size && !run.includes("\u0000") ? [run.join(" ")] : []; });
/**
 * The words a job's lines hold that didn't pass: every run of three to six words with one of those in it, across up to four lines next to
 * each other, and each whole line of three words or more. Each with the line it came from.
 */
function failedRuns(items) {
  const [runs, lines] = [new Map(), new Map()];
  const all = [...items].map(([item, line]) => ({ item, line, words: bareWords(plainly(line.text)) }));
  for (const [i, { item, line, words }] of all.entries()) {
    if (line.passed) continue;
    const near = all.slice(Math.max(0, i - 3), i + 4).filter((one) => one.item.split(".")[0] === item.split(".")[0]);
    const before = near.slice(0, near.findIndex((one) => one.item === item)).flatMap((one) => one.words);
    const after = near.slice(near.findIndex((one) => one.item === item) + 1).flatMap((one) => one.words);
    const said = { item, failed: line.failed, text: plainly(line.text) };
    for (const size of [3, 4, 5, 6]) for (const run of runsOf([...before.slice(1 - size), ...words, ...after.slice(0, size - 1)], size)) if (!runs.has(run)) runs.set(run, said);
    if (words.length >= 3 && !words.includes("\u0000")) lines.set(words.join(" "), said);
  }
  return { runs, lines };
}

/** Runs of up to four lines next to each other on one page, at least one of which didn't pass, because a job can split a sentence. */
function* unpassed(items) {
  const all = [...items];
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i; j < Math.min(i + 4, all.length) && all[j][0].split(".")[0] === all[i][0].split(".")[0]; j += 1) {
      const lines = all.slice(i, j + 1).map(([item, line]) => ({ item, words: plainly(line.text), passed: line.passed, failed: line.failed }));
      const bad = lines.find((line) => !line.passed);
      if (!bad) continue;
      const text = lines.map((line) => line.words).join(" ");
      yield { text, item: bad.item, failed: lines.some((line) => line.failed), alone: i === j, ...(i === j ? { over: [], good: [] } : { over: across(lines, text), good: lines.filter((line) => line.passed).map(({ words }) => ({ one: words, whole: letters(words) })) }) };
    }
  }
}
/**
 * The sentences of joined lines, and runs of them, that start in the first line, end in the last and take in words that didn't pass.
 * Fewer lines give the others, and one inside a single line is compared with that line.
 */
function across(lines, text) {
  let at = 0;
  const ends = lines.map((line) => { const from = at; at += line.words.length + 1; return { from, to: at - 1, passed: line.passed }; });
  let count = 0;
  at = 0;
  const all = sentences(text).map((one) => { const from = text.indexOf(one, at); at = from + one.length; const start = count; count += letters(one).length; return { from, to: at, start, end: count }; });
  const joined = all.map(({ from, to }) => letters(text.slice(from, to))).join("");
  const gaps = GAP.test(text);
  const out = [];
  for (const first of all) {
    if (first.from >= ends[0].to) break;
    const open = letters(text.slice(first.from).split(GAP)[0]).slice(0, 4);
    for (const last of all) {
      if (last.to <= ends.at(-1).from || last.to < first.to) continue;
      if (!ends.some((line) => !line.passed && line.from < last.to && line.to > first.from)) continue;
      const run = text.slice(first.from, last.to);
      out.push({ one: run, whole: joined.slice(first.start, last.end), open: gaps ? open : null });
    }
  }
  return out;
}

/** Problems with an approved claim, whoever approved it. */
export function astraProblems(claim, { root, today, files: cache = new Map(), before = approvedBefore() }) {
  const { all, problems: broken } = records(root, cache);
  const problems = [...broken];
  const byAstra = claim.approvedBy === "Astra";
  const why = benReads(claim);
  // These two came later. They ask nothing more of the lines that Ben had already approved, which are listed by their exact words.
  const reason = !byAstra && [ODD, DIGITS].includes(why) && benBefore()[claim.id] === fingerprint(claim) ? null : why;
  if (byAstra && reason) problems.push(`Ben must read this one: ${reason}`);
  if (byAstra && !reason && (claim.reader !== "ordinary" || !hasName(claim.readerBy))) problems.push('nobody has decided that Ben needn\'t read it: it needs "reader": "ordinary" and "readerBy", the name of who read it and decided');
  if (byAstra && (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < RULE_DAY)) problems.push(`approvedOn must be a real day from ${RULE_DAY} to today`);

  if (claim.approvedAt !== undefined && (Number.isNaN(moment(claim.approvedAt)) || !claim.approvedAt.startsWith(claim.approvedOn))) problems.push("approvedAt must be a time on the day in approvedOn");

  const then = !byAstra && claim.approvedOn < ASTRA_FIRST && Object.hasOwn(before, claim.id) ? before[claim.id] : null;
  const old = then && then.words === fingerprint(claim) && then.scope === claim.scope && claim.surfaces?.every((surface) => then.surfaces.includes(surface));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it, whoever approves it.
  const both = Boolean(claim.audienceReviews);
  const needed = byAstra || claim.astraReview !== undefined || (!old && (both || reason));
  const named = Array.isArray(claim.astraReview) ? claim.astraReview : [claim.astraReview];
  const files = !needed ? [] : named.length ? named : [undefined];
  const pass = files.flatMap((file) => passProblems(claim, all, file));
  const own = pass.length ? [] : files.map((file) => all.get(file));
  if (needed && both && !pass.length && !["safety", "teaching"].every((role) => own.some((one) => one.role === role))) {
    pass.push('a course or Academy line needs a pass from two of Astra\'s jobs, one headed "(safety)" and one "(teaching)", so astraReview must list a file for each');
  }
  problems.push(...pass);

  // A page can also show a claim's texts one after the other, as one line.
  const parts = claimText(claim).filter((one) => typeof one === "string").map(plainly);
  const texts = parts.flatMap((_, i) => [1, 2, 3, 4].flatMap((n) => (i + n <= parts.length ? [parts.slice(i, i + n).join(" ")] : [])));
  // Joined lines only count when they make up whole sentences of the claim, so most are ruled out by their first one.
  const known = new Set(texts.flatMap((one) => [one, ...sentences(one)]).map(letters));
  const firsts = new Set(texts.flatMap((one) => [letters(one), letters(sentences(one)[0])]));
  const gapped = texts.flatMap(templates);
  const every = texts.flatMap(each);
  // By their first four letters, because a template of more than that can only fit a line that starts like it.
  const starts = Map.groupBy(every, ({ whole }) => whole.slice(0, 4));
  // One can only hold the other when it holds its first sentence, which rules most of them out.
  const inside = (text) => (known.has(letters(text)) || known.has(letters(sentences(text)[0]))) && texts.some((one) => within(one, text, letters));
  const around = (text) => each(text).some(({ whole }) => firsts.has(whole)) && texts.some((one) => within(text, one, letters));
  const fills = (all, some) => some.length > 0 && all.some(({ one, whole }) => some.some((fits) => fits(one, whole)));
  const near = (fits) => (fits.start?.length === 4 ? starts.get(fits.start) ?? [] : every).filter(({ one, whole }) => fits(one, whole));
  // A gap at either end of a text would swallow the line next to it. So joined lines don't count when a line among them that passed has this text by itself.
  // By itself means exactly as the claim has it, gap and all. A line with a value in it may hold only the start of that value: "Renews on 3", then "May 2027.".
  const joins = ({ one, whole, open }, good) => known.has(whole) || gapped.some((mine) => mine(one, whole) && !good.some((line) => line.one === mine.text))
    || (open !== null && (open.length < 4 || starts.has(open)) && template(one) && near(template(one)).some((mine) => !good.some((line) => line.one === mine.one)));
  const said = [...parts, parts.join(" ")].map(bareWords);
  const claimWords = said.map((one) => one.join(" "));
  const mine = new Set(said.flatMap((one) => (one.length >= RUN ? runsOf(one) : one.length >= 3 ? runsOf(one, one.length) : [])));
  const same = ({ text, alone, over, good }) => inside(text) || (alone
    ? each(text).some(({ whole }) => known.has(whole)) || around(text) || fills(each(text), gapped) || templates(text).some((fits) => near(fits).length > 0)
    : over.some((run) => joins(run, good)));
  for (const [file, { role, items, at, unread }] of all) {
    // Only a later pass clears it, and for a course line, one that read it for the same thing.
    // A course line's failure in a job of neither kind takes a later pass from both.
    const later = own.filter((one) => one.at > at);
    if (!both ? later.length : role ? later.some((one) => one.role === role) : own.length && later.length === own.length) continue;
    if (!cache.has(items)) cache.set(items, [...unpassed(items)]);
    // However it was split or marked: a later answer that didn't pass words this claim shares, six in a row, or a whole line that this
    // claim holds. An answer that passed this claim's own line saw both, so there six shared words alone don't count.
    if (!cache.has(`${file} runs`)) cache.set(`${file} runs`, failedRuns(items));
    const { runs, lines } = cache.get(`${file} runs`);
    const hit = (files.includes(file) ? null : [...mine].map((run) => runs.get(run)).find(Boolean)) ?? [...lines].find(([line]) => claimWords.some((one) => ` ${one} `.includes(` ${line} `)))?.[1];
    if (hit) problems.push(`Astra ${hit.failed ? "failed" : "didn't check"} ${hit.item} in ${file}, which shares words with this claim, and no later pass is named: "${hit.text}"`);
    for (const { text, item, failed, ...rest } of cache.get(items)) if (same({ text, ...rest })) problems.push(`Astra ${failed ? "failed" : "didn't check"} ${item} in ${file}, and no later pass is named: "${text}"${unread ? `. The answer can't be read: ${unread}` : ""}`);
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
