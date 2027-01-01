/**
 * Wording that Astra, the outside reviewer, has checked can go live without Ben reading it (Ben, 22 Dec 2026: "get Astra
 * to check everything"). Such a claim says approvedBy "Astra", so nothing ever suggests that Ben read it:
 *     "status": "approved", "approvedBy": "Astra", "approvedOn": "2026-12-29"
 * Ben still reads the lines in BEN_READS. Those claims say approvedBy "Ben", and need Astra's pass too, so the two decisions stay
 * apart. Course and Academy lines also need their age-group review (age-group-review.mjs), and a pass from two of Astra's jobs,
 * one for safety and one for teaching, whoever approves the line.
 *
 * Claude Sonnet 5.6 checks ordinary lines in Astra's place (Ben, 29 Dec 2026: "Yes, let's switch to that"). Such a claim says
 * approvedBy "Claude Sonnet 5.6", never "Astra", so nothing suggests that Astra or Ben read it. Everything on this page holds for it too: the
 * same job, answer, log, comparison and two readers. These are different:
 * - EVERYTHING IS ASTRA'S UNLESS IT IS ON A SHORT LIST. No list of words can name every critical line (roll-103 J01-1), so a claim is ordinary only when
 *   its kind, every page and every source are in ORDINARY, AND nothing in its words or its scope is in ASTRA_KEEPS (safety, scams, buying, sign-in,
 *   privacy, legal, health), AND Ben doesn't read it, AND both readers mark it ordinary. `node scripts/astra-approval.mjs --who`
 *   prints who checks each claim, and why. A reader who finds one critical marks it "Astra" (or "Astra number"), and one is enough.
 * - The "(safety)" job of a course or Academy line is always Astra's. The "(teaching)" one can be Sonnet's.
 * - A failure counts whoever found it. ONLY ASTRA CAN CLEAR WHAT ASTRA FAILED: once Astra has failed a claim, that claim is Astra's from then on, whatever
 *   its words, pages or sources become. Nor does Sonnet's pass let another claim hold words that Astra failed (roll-103 J01-2).
 * - Its record says { "checker": "Claude Sonnet 5.6", "model": "claude-sonnet-5-6", "answeredBy": "Claude reviewer S1", "authors": ["Claude writer Y"], ... }:
 *   who answered, and who wrote the lines. The one who answered never wrote a line or a job, and isn't one of the readers.
 * - Its answer file opens with the lines below, which name the model. Astra's may have them too.
 *       Model: claude-sonnet-5-6 ...
 *       Version checked: ...
 *       Started: ...
 *       Finished: ...
 *       (a gap, "---" and a gap, then the answer)
 *   From 29 December, Astra's must.
 *
 * THIS CHECK COMPARES. IT NEVER INTERPRETS. The part of a job that holds the claims is written from the register by
 * scripts/astra-job.mjs. This check writes the same part again from today's register, and a claim is passed only if every
 * character is the same. So it needs no idea of what bold, a link, a phone number or a gap is: Astra saw exactly what the register
 * holds, and any change at all needs a new answer. A character that people can't see, or that looks like another, is sent as its code.
 *
 * THE JOB (docs/astra/originals/<name>.sent.md). Instructions, sources and code stand above "## The claims". No line there
 * may look like a claim's: a heading with an id, "## The claims" or "Words 1:". Line endings are plain ones, never Windows ones:
 *     # Run F01: What it is                     "(safety)" or "(teaching)" at the end, for a course or Academy job
 *     Code: 1a2b3c4d5e6f                        the start of the SHA-256 of everything below "## The claims"
 *     ...
 *     ## The claims
 *     ### CLM-1234
 *     Pages: ["/guides/x","/guides/y"]
 *     Scope: "..."
 *     Words 1: "The exact words"
 *     Words 2: "..."
 *
 * THE ANSWER (<name>.answer.md), and nothing else in it. "FAILED 1, 3" says which of the claim's words are wrong:
 *     JOB F01 1a2b3c4d5e6f
 *     VERDICT: FIX FIRST                        CLEAN only when every claim passed; or INCOMPLETE
 *     FINDINGS                                  "none", or paragraphs that each open and end as shown
 *     CLM-1235 - blocker - ...                  one id, a dash, words
 *     ALSO: CLM-1237, CLM-1240                  every other claim of the job with the same fault, each in full; or "ALSO: none"
 *     RECORD                                    every claim, once, in order
 *     CLM-1234 PASSED
 *     CLM-1235 FAILED 1, 3
 *     CLM-1236 NOT CHECKED
 * If an answer breaks this in any way, every claim in its job counts as failed. So does a finding that shortens an id or gives a range
 * ("CLM-384-001 to 003"). A claim isn't passed, whatever RECORD says, when a finding opens with it, lists it after ALSO, or holds the
 * last number of its id anywhere, with its zeros. Doubt put any other way ("and those after it") is for the reviewers' "doubts", below.
 *
 * THE RECORD (docs/astra/<name>.json) ties the two together:
 *     { "checker": "Astra", "model": "gpt-6.3-astra", "answeredAt": "2026-12-28T22:10:00Z",
 *       "sent": { "file": "docs/astra/originals/<name>.sent.md", "sha256": "..." }, "answer": { "file": "...answer.md", "sha256": "..." },
 *       "log": { "file": "docs/astra/originals/<name>.log.json", "sha256": "..." },
 *       "compared": { "writer": "Claude writer A", "readers": [{ "by": "Claude reviewer B", "at": "2026-12-28T23:00:00Z", "doubts": ["CLM-1237"] },
 *         { "by": "Claude reviewer C", "at": "2026-12-28T23:10:00Z", "doubts": [] }] } }
 * The program that asked Astra writes the log: { "runs": [{ "run": "F01", "sent": "<sha256>", "answer": "<sha256>", "answeredAt": "..." }] }.
 * Every finished run in it needs a record, so a failing answer can't be left out. A job may be sent again: each answer has its own
 * record, and the newest counts. "compared" names two reviewers who each set both files beside the log and read the whole answer, and
 * neither is the job's writer. Two jobs that share a run must have different codes and times. "doubts" lists any other claim that its words cast doubt on, or is empty. One doubt is enough.
 *
 * THE NEWEST ANSWER COUNTS. A claim is passed when the newest answer about it passed it, and its words, pages and scope are still
 * exactly those. Answers from before this layout aren't kept here and count for nothing, good or bad.
 *
 * THE SAME WORDS IN ANOTHER CLAIM. Astra read every passed claim whole, so this is a second net, for one sentence judged both ways.
 * - A claim that didn't pass, with no text named as wrong, counts as wrong in every text. Failed texts in a row also count as one.
 * - If a claim holds the whole of a text that Astra failed, in any claim, it waits for a later pass, whoever approved it. A text of one or
 *   two words counts when it is the whole of one of the claim's texts or sentences. Marks and capitals don't matter. A gap such as
 *   [price] stands for up to six words, as long as three others are the same, or two when nothing else differs.
 * - Where a link goes counts as part of a failed text, however the link is written.
 * - If it shares six words in a row with one, or rings or texts a number that it does, or goes to the same place as a failed text that is only a link, it waits for a later pass, or for a named reviewer who has read Astra's finding and says
 *   that the fault isn't in those words. docs/astra/shared/<name>.json: { "by": "Claude reviewer C", "at": "...",
 *   "clear": [{ "claim": "CLM-1234", "block": "<blockCode>", "failed": "F01 CLM-1235 2026-12-28T22:10:00Z" }] }
 *
 * WHO READS IT. Two named reviewers each mark every claim, in docs/astra/readers/<name>.json: { "by": "Claude reviewer D", "at": "...",
 * "marks": { "CLM-1234": ["<blockCode>", "ordinary"] } }. The other marks are "Ben" and "ordinary number", which means ordinary, and
 * the digits in it aren't a number to ring or message. A claim needs that one when three digits stand in it with no letter between
 * them. Astra may approve a line only when both have marked these exact words ordinary, and neither of them ever wrote a job,
 * this one or another. So choose people who only read. One "Ben" is enough to send it to Ben, and it still needs Astra's pass. A "Ben" stands, whatever happens to the words, until the
 * same reader later marks the exact words now in the register ordinary. BEN_READS is a net under them. It can only add to Ben's lines, never clear one, and "reader": "Ben" in
 * the register does the same.
 *
 * WHEN BEN READS PART OF A CLAIM. A lesson can be one claim of a thousand words with three safety sentences in it. Ben may read
 * those alone. The claim then says approvedBy "Astra", with "benRead": { "on": "2027-01-06", "lines": ["The exact sentence."] }.
 * `node scripts/astra-approval.mjs --parts CLM-1234` prints all its sentences, and says which of them BEN_READS stops.
 * Every sentence of the claim, stopped or not, must be in "lines", or both named readers must have said that it gives no advice about
 * the subject, by listing it after "ordinary" or
 * "ordinary number": "CLM-1234": ["<blockCode>", "ordinary", ["The exact sentence."]]. What is left must then pass BEN_READS as one text.
 * - A reader reads the whole claim, and each sentence with those around it. It only mentions the subject if neither it nor the words
 *   around it say what to do, whom to tell, what is safe or how to get help. If they do, leave it out of your list and tell whoever prepares Ben's lines, or mark the claim "Ben". The
 *   advice then goes in "lines" with the sentence, even if BEN_READS didn't stop the advice. "lines" may hold any sentence of the claim.
 * - No sentence goes by in silence, because what to do is often said in ordinary words, some way from the word that stops the claim.
 * - Ben never reads part of a sentence. A list goes whole, with the sentence that leads into it, and a new line ends nothing.
 * - Readers can't clear a stopped sentence with a number to ring or message, even one written in words. Those are Ben's.
 * - A reader's newest mark for a claim is the one that counts, so a list must be whole each time.
 * - This is only for a claim that its words stop. One stopped by its page, its id or "reader" is Ben's whole, and so is one marked "Ben".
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
export const SONNET = "Claude Sonnet 5.6";
/** Who can answer a job, and the model each record and answer must name. */
const CHECKERS = { Astra: /^gpt-[\d.]+[- ]astra\b/i, [SONNET]: /^claude-sonnet-5-6\b/ };
const ORIGINAL = {
  sent: /^docs\/astra\/originals\/[\w-][\w.-]*\.sent\.md$/,
  answer: /^docs\/astra\/originals\/[\w-][\w.-]*\.answer\.md$/,
  log: /^docs\/astra\/originals\/[\w-][\w.-]*\.log\.json$/,
};
const RULE_DAY = "2026-12-22";
const SONNET_DAY = "2026-12-29";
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
export const claimBlock = (claim) => [`### ${claim.id}`, `Pages: ${quoted(claim.surfaces ?? null)}`, `Scope: ${quoted(claim.scope ?? null)}`,
  ...claimText(claim).map((words, i) => `Words ${i + 1}: ${quoted(words ?? null)}`)].join("\n");
/** A short name for one exact block, used where a reviewer's mark must stay tied to it. */
export const blockCode = (claim) => sha256(claimBlock(claim)).slice(0, 16);
const START = "\n## The claims\n";
/** A whole job. `above` is everything Astra needs to judge the claims. */
export function astraJob(run, title, above, claims) {
  if (new Set(claims.map(({ id }) => id)).size !== claims.length || !claims.length) throw new Error("A job holds each claim once");
  if (claims.some((claim) => claim.courseCopyFile)) throw new Error("A claim whose words are in another file can't be sent like this");
  const role = /\((?:safety|teaching)\)$/.test(title);
  if (!role && claims.some((claim) => claim.audienceReviews)) throw new Error('Course and Academy claims go in jobs whose titles end "(safety)" or "(teaching)"');
  const part = claims.map((claim) => `${claimBlock(claim)}\n`).join("");
  const text = `# Run ${run}: ${title}\nCode: ${sha256(part).slice(0, 12)}\n${above}\n${START}${part}`;
  const { problem } = sentJob(text);
  if (problem) throw new Error(`The job ${problem}`);
  return text;
}
/** Reads a job back. Its claims part may hold only blocks as claimBlock writes them. */
function sentJob(text) {
  const [, run, title, code] = /^# Run ([A-Z]+\d+): (.+)\nCode: ([\da-f]{12})\n/.exec(text) ?? [];
  if (!run) return { problem: 'must start "# Run F01: what it is", then its code', items: [] };
  if (text.includes("\r")) return { problem: "has Windows line endings", items: [] };
  const [above, part, more] = text.split(START);
  if (part === undefined || more !== undefined) return { problem: 'must have "## The claims" once', items: [] };
  if (/^\s*#+\s*(?:CLM-|The claims\s*$)|^Words \d+:/im.test(above)) return { problem: 'has something that looks like a claim above "## The claims"', items: [] };
  if (sha256(part).slice(0, 12) !== code) return { problem: "has claims that don't fit its code", items: [] };
  const items = [];
  let rest = part;
  while (rest) {
    const found = /^(### (CLM-\d+(?:-\d+)?)\nPages: \[.*\]\nScope: ".*"(?:\nWords \d+: .+)+)\n/.exec(rest);
    const problem = `can't be read at claim ${items.length + 1}`;
    if (!found) return { problem, items: [] };
    let words;
    try { words = [...found[1].matchAll(/^Words \d+: (.+)$/gm)].map(([, one]) => JSON.parse(one)); } catch { return { problem, items: [] }; }
    items.push({ id: found[2], block: found[1], words });
    rest = rest.slice(found[0].length);
  }
  if (!items.length || new Set(items.map(({ id }) => id)).size !== items.length) return { problem: "must hold each claim once", items: [] };
  return { run, code, items, role: /\(safety\)$/.test(title) ? "safety" : /\(teaching\)$/.test(title) ? "teaching" : null };
}
const lastNumber = (id) => /\d+$/.exec(id)[0];
/** "CLM-1235 - blocker - ...": one id, a dash, and words. */
const OPENS = /^\s*(CLM-\d+(?:-\d+)?):? [-\u2013\u2014] ?[A-Za-z]/;
/** Words that can join an id to the end of a range or list. Every other way of putting it is for the ALSO line and the two reviewers. */
const JOINS = /^(?:[^\p{L}\p{N}\u00a3$\u20ac]|\b(?:to|and|or|on|up|all|the|way|as|far|right|through|thru|until|till|til|including|inclusive|claims?)\b)*$/iu;
const RING = new Set(["999", "112", "101", "111", "159", "105"]);
/** Whether a paragraph shortens an id or gives a range: "CLM-384-001 to 003", "CLM-1230, 31", "CLM-1230 to CLM-1240". Then nobody can be sure which claims it means. */
function shortens(text, items) {
  const job = new Set(items.map(({ id }) => id));
  return [...text.matchAll(/CLM\W?(\d+)(?:\W(\d+))?/gi)].some(({ 0: all, 1: first, 2: second, index }) => {
    // "CLM-400-051" can be a claim of another job. "CLM-1230-40" and "CLM-1230-1240" can't.
    if (second && !job.has(`CLM-${first}-${second}`) && (job.has(`CLM-${first}`) || second.length !== 3)) return true;
    const [, gap, next] = /^(.{0,40}?)(CLM|(?<!\d)\d+)/is.exec(text.slice(index + all.length)) ?? [];
    if (next === undefined || !JOINS.test(gap)) return false;
    return next.toUpperCase() === "CLM" ? /\b(?:to|through|thru|until|till|til)\b|[-~\u2026\u2192]|\.\./i.test(gap) : !RING.has(next);
  });
}
/** What the program that asked writes above an answer. */
const HEADER = /^Model: (.+)\nVersion checked: .+\nStarted: .+\nFinished: .+\n\n---\n\n/;
/** What the answer says about each claim, in order: { passed, failed: [the words that are wrong] }. Null when it isn't in the layout. */
function verdicts(answer, { run, code, items }) {
  const text = answer.replace(/\r/g, "").replace(HEADER, "").replace(/\*\*/g, "").replace(/^#+ +/gm, "").replace(/[ \t]+$/gm, "").trim();
  const [, by, verdict, findings, record] = /^JOB (\S+ \S+)\n+VERDICT: (CLEAN|FIX FIRST|INCOMPLETE)\n+FINDINGS:?\s+([\s\S]+?)\n+RECORD:?\n+([\s\S]+)$/.exec(text) ?? [];
  if (by !== `${run} ${code}`) return null;
  const rows = record.split(/\n+/);
  if (rows.length !== items.length) return null;
  const out = rows.map((row, i) => {
    const [, id, said, list] = /^(CLM-[\d-]+) (PASSED|NOT CHECKED|FAILED (\d+(?:, \d+)*))$/.exec(row) ?? [];
    const failed = list?.split(", ").map(Number) ?? [];
    return id === items[i].id && failed.every((one) => one >= 1 && one <= items[i].words.length) ? { passed: said === "PASSED", failed } : null;
  });
  if (out.includes(null) || (verdict === "CLEAN") !== out.every(({ passed }) => passed)) return null;
  const paragraphs = /^none\.?$/i.test(findings) ? [] : findings.split(/\n+(?=\s*CLM-\d+(?:-\d+)?:? [-\u2013\u2014] ?[A-Za-z])/);
  const named = new Set();
  for (const one of paragraphs) {
    // One claim of this job opens it, and then what is wrong. A range or a list there is refused.
    const opener = OPENS.exec(one)?.[1];
    if (!items.some(({ id }) => id === opener)) return null;
    // It ends with every other claim that the same fault touches, each in full, so nothing has to be read out of the words.
    const also = /\nALSO: (none|CLM-[\d-]+(?:, CLM-[\d-]+)*)\.?\s*$/.exec(one)?.[1];
    const more = also === "none" ? [] : also?.split(", ");
    if (!more?.every((id) => id !== opener && items.some((item) => item.id === id)) || one.split(/^\s*ALSO\b/m).length !== 2) return null;
    const plain = one.slice(0, one.lastIndexOf("\nALSO:")).normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/[\p{Pd}\u2212]/gu, "-").replace(/[`"'*_\u2018\u2019\u201c\u201d]/g, "");
    if (shortens(plain, items)) return null;
    // The words can only add to that: a claim whose number stands in them, or between two numbers of three digits or more.
    const numbers = new Set(plain.match(/\d+/g));
    const spans = [...plain.replace(/CLM\W?\d+(?:\W\d+)?/gi, " ").matchAll(/(?<!\d)(\d{3,})\s*(?:-|to|through|until)\s*(\d{3,})/gi)].map(([, from, to]) => [+from, +to]);
    for (const [i, { id }] of items.entries()) {
      const last = lastNumber(id);
      if (id === opener || more.includes(id) || numbers.has(last) || spans.some(([from, to]) => +last >= from && +last <= to)) named.add(i);
    }
  }
  // Every claim that failed has its finding, so a reader can tell what is wrong.
  if (out.some(({ failed }, i) => failed.length && !named.has(i))) return null;
  return out.map((one, i) => (named.has(i) ? { ...one, passed: false } : one));
}

/* Who must read it. */

/** To change what Ben reads, change this list. It errs towards Ben. It can't judge meaning, so people must too. */
export const BEN_READS = [
  { why: "emergency wording", words: /\b(?:999|112|101|111|159|116\W{0,3}\d{3}|080[08][\d ]*|nine nine nine|9\W9\W9|emergenc\w*|ambulance|police|childline|samaritans|shout|nspcc|ceop|stop it now|report remove|report fraud|report harmful content|help\W?lines?|crisis|in danger|immediate (?:danger|harm)|happening now|first hour|not breathing|(?:stop(?:s|ped)?|isn.?t|can.?t|can ?not) breath\w*|chok(?:es|ed|ing)|seizures?|collaps(?:es|ed|ing)|difficulty breathing|(?:struggling|trouble) (?:to )?breath\w*|unconscious|poison\w*|a ?[&/]? ?& ?e|a ?[&/] ?e|(?:go|get|take \w+) (?:straight |back )?to (?:the |a )?hospital|silent solution|(?:5|five) twice|(?:press|dial|tap)\b[^.\n]{0,20}\b55|missing (?:child(?:ren)?|person|people|teen\w*)|(?:run|ran|running) away|runaway\w*|(?:child|son|daughter|teen\w*)\b[^.\n]{0,20}\bmissing|report\w*\b[^.\n]{0,40}\bmissing)\b/i },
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


/** Without invisible characters and odd spaces, which would hide a word or make identical lines look different. */
const clean = (text) => String(text ?? "").normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
const ENTITIES = { quot: "\"", apos: "'", lsquo: "\u2018", rsquo: "\u2019", ldquo: "\u201c", rdquo: "\u201d", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", pound: "\u00a3", nbsp: " ", ensp: " ", emsp: " ", thinsp: " ", zwnj: "", zwj: "", shy: "", lt: "<", gt: ">", amp: "&" };
const decoded = (text) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (all, n, hex, name) => name ? ENTITIES[name] ?? all : String.fromCodePoint(n ? +n : parseInt(hex, 16)));
/** As a page shows it: no tags, the number in a <Tel n="999" /> link, and "9&#57;9" reads as 999. */
const rendered = (text) => String(text ?? "").replace(/<Tel n="([\d ]+)" ?\/>/g, "$1").replace(/<\/?(?:br|div|h\d|li|ol|p|ul)\b[^>]*>/gi, " ").replace(/<\/?(?:a|b|em|i|span|strong|u)\b[^>]*>/gi, "")
  .replace(/[\s\S]+/, decoded);
/** Keeps each answer, because every approved claim is compared with every line Astra failed. */
const remember = (make) => { const kept = new Map(); return (text) => { if (!kept.has(text)) kept.set(text, make(text)); return kept.get(text); }; };
const shown = remember((text) => clean(rendered(text)));
/** The words people see, however they are written: no tags, link addresses, codes or marks for bold. Failures and Ben's rules are matched on these. */
const plainly = remember((text) => shown(String(text ?? "").replace(/\{\s*(["'`])\s*\1\s*\}/g, " ").replace(/\[([^[\]]+)\](?:\((?:[^()]|\([^()]*\))*\)|\([^)]*\))/g, "$1").replace(/<(?:https?|sms|tel|mailto):([^<> ]*)>/gi, "$1").replace(/ <[/#][^<> ]*>/g, "")).replace(/<[a-z/!][^>]*>/gi, " ").replace(/&#?\w+;/g, " ").replace(/[*_`~\\]+/g, "").replace(/\s+/g, " ").trim());


/** The letter that names a person, so "Claude writer A" and "Claude reviewer A" are one. */
const who = (name) => String(name).split(" ")[2];
/** Whether a decision says who made it: "Claude reviewer B" and nothing looser, so "Pending review" can't pass for a name. */
export const hasName = (by) => typeof by === "string" && /^Claude reviewer [A-Z]\d{0,2}$/.test(by);
const WRITER = /^Claude (?:writer|reviewer) [A-Z]\d{0,2}$/;

let ordinary;
/** Whether a page is a guide, playbook or platform page that isn't listed as ordinary. A pattern such as /guides/[slug] or /guides/*, or a description such as "Every guide", covers them all. A pattern for lessons covers no guide. */
function unlisted(place) {
  if (/^(?:https?:\/\/[^/]+)?\/(?:guides|library(?!\/(?:academy|courses)(?:\/(?:[\w*-]+|\[[\w-]+\]))+\/?$)|playbooks|platforms|apps)\/.*[^\w/#?&=.-]/i.test(place)) return true;
  const [, kind, name] = /(?:^\/?|^(?:https?:\/\/)?[\w.-]+\.\w+\/|\/library\/|^content\/(?=.*\.mdx))(guides|playbooks|platforms|apps)\/([\w-]+)/i.exec(place) ?? [];
  ordinary ??= new Set(JSON.parse(readFileSync(join(HERE, "../docs/astra-ordinary-pages.json"), "utf8")).pages);
  return Boolean(kind) && !ordinary.has(`${kind === "apps" ? "platforms" : kind}/${name}`);
}

/** One of a claim's texts. In a scene or a piece of copy, a new line is a new line, not the letter n after a stroke. */
const asText = (one) => (typeof one === "string" ? one : (JSON.stringify(one) ?? "").replace(/(?<!\\)((?:\\\\)*)\\[nrt]/g, "$1\n"));
const says = (claim) => claimText(claim).map(asText);
/** A claim's words in every way that a rule should read them. */
function asRead(own) {
  // Sentences can stand one after the other on a page, so the rules read all of a claim's words as one text too.
  const words = [...own, own.map(plainly).join(" "), own.join(" ").replace(/<[^>]*>/g, "")];
  // As written, as people read it, and once more as letters and digits alone, so that no mark can part a phrase.
  return words.flatMap((one) => [shown(one), plainly(one)]).map((one) => one.replace(/[\p{Pd}\u2212]/gu, "-"))
    // "99 9", "(0) 800" and "9-9-9", but never 9.99, 11.2 or 1-12.
    .flatMap((one) => [one, one.replace(/(?<=\d)[\s()]+(?=\d)/g, "").replace(/(?<=(?<!\d)\d)-(?=\d(?!\d))/g, "")])
    .flatMap((one) => [one, one.replace(/(?<=\p{L})-(?=\p{L})/gu, " "), one.replace(/[^\p{L}\p{N}]+/gu, " ")])
    // Digits against a letter, and a word parted by a hyphen: "Call999", "black-mail".
    .flatMap((one) => [one, one.replace(/(?<=\p{L})(?=\d)|(?<=\d)(?=\p{L})/gu, " "), one.replace(/(?<=\p{L})-(?=\p{L})/gu, "")]).join("\n");
}
/** Why Ben must read this claim, or null when only the two readers can say. */
export function benReads(claim, own = says(claim)) {
  if (!claim.surfaces?.length) return "it doesn't say where it appears";
  if (claim.reader !== undefined) return "it is marked for Ben to read";
  const text = asRead(own);
  const places = [...claim.surfaces, ...(claim.sources ?? [])];
  const rule = BEN_READS.find((one) => one.words?.test(one.raw ? `${text}\n${decoded(own.join("\n"))}` : text) || one.ids?.has(claim.id)
    || (one.pages && (places.some(unlisted) || claim.surfaces.some((place) => /^(?!\/|https?:).*\b(?:guide|playbook|platform)s?\b/i.test(place))))
    || (one.places && places.some((place) => one.places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}
/**
 * What only Astra may check besides Ben's lines. To change it, change this list. It errs towards Astra: a word that could belong to one of
 * these subjects is enough, whatever the line means by it.
 */
export const ASTRA_KEEPS = [
  { why: "about safety", words: /\b(?:safe\w*|danger\w*|risk\w*|harm\w*|protect\w*|warn\w*|hurt\w*|injur\w*|afraid|scared|frighten\w*|control(?:s|led|ling)? (?:you|them|someone)|worr\w*|upset\w*|distress\w*|secret\w*|trust\w*|block\w*|report\w*|pressur\w*|manipulat\w*|urgent\w*|hate\w*|adult content|chat(?:s|ting)?|messag\w*|dms?|friend requests?|friends of friends|contacts?|followers?|selfies?|supervis\w*|parental|filter\w*|microphones?|cameras?|live ?stream\w*|age(?:s|d)?|don.?t (?:tell|reply|answer|let)|tell (?:\w+ ){0,2}(?:adults?|grown.?ups?|parents?|teachers?|person|someone|somebody)|other adults?|in trouble|fear\w*|knows? (?:the|that|this) person|strangers?|offline|alone|nobody|voice|multiplayer|communication|restrict\w*|web content|helmets?|vap(?:e|es|ing)|drugs?|alcohol|smok\w*|lonel\w*|never|explicit|inappropriate|battery|charger\w*|meet(?:s|ing|ings|up|ups)?|in person|go(?:es|ing)? (?:out|with|to (?:his|her|their))|visit\w*|girls?|boyfriends?|girlfriends?|body|naked|kiss\w*|touch\w*)\b/i, places: /family-worries|\/library\/x\/(?:ai-companion-boundaries|something-happened|ask-trusted-person|help-handshake)/i },
  { why: "about scams or money taken", words: /\b(?:scam\w*|fraud\w*|bank\w*|phish\w*|hack\w*|impersonat\w*|impost\w*|pretend(?:s|ing)? to be|stolen|steal\w*|malware|virus\w*|code ?words?|family word|cards?|crypto\w*|invest\w*|remote access|gambl\w*|loot ?box\w*|hang(?:ing|s)? up|call(?:s|ed|ing)? (?:\w+ )?back|callbacks?|callers?|hi,? (?:mum|dad)|new number|sensitive|trick\w*|fak(?:e|es|ed|ing)|deepfakes?|disconnect\w*|(?:see|share|sharing|control|controls) (?:your|their|a|the) screen)\b/i, places: /\/(?:library\/check|code-word|check)(?:\/|$)|\/library\/x\/(?:link-and-qr|check-anything|request-check|contact-move|real-cost-lab)|hi-mum|\/trust\/evidence\/(?:call-back|code-word|dont-trust)/i },
  { why: "about buying or prices", words: /[\u00a3$\u20ac]|\[price\]|\b(?:pric\w*|pay\w*|paid|unpaid|free|refund\w*|cancel\w*|subscri\w*|renew\w*|checkout|buy\w*|bought|purchas\w*|bill(?:s|ed|ing)?|charge[sd]?|charging|gift\w*|member\w*|trial\w*|receipts?|vat|money|costs?|spend\w*|spent|stripe|sales?|sell\w*|sold|offers?|discount\w*|founding|currency|pounds?|pence|in-app|yearly|monthly|annual\w*|upgrade\w*|expir\w*|automatic\w*|start(?:s|ed)? again|your plan|credits|tax\w*|fees?|plan ends|access (?:continues|ends|runs)|half off)\b/i, places: /\/(?:pricing|checkout|gift|join|founding|what-you-get|plus|billing|refunds?|redeem|apple)(?:\/|$|[?#])|^(?:app store|google play|play store)\b|store listing|\b(?:refund|receipt|renewal|gift|billing|payment|membership|cancell?ation|purchase|subscription|checkout)\b|store (?:description|screenshot|listing)|(?:^|\/)lib\/(?:billing|apple-iap|gifts?|emails?)\b/i },
  { why: "about sign-in or security", words: /\b(?:sign\w*[ -]?(?:in|out|up)s?|log\w*[ -]?(?:in|out)s?|passw\w*|passcodes?|passkeys?|pins?|two[ -](?:step|factor)|2[ -]?(?:step|factor|fa|sv)|verif\w*|authenticat\w*|accounts?|secur\w*|biometric\w*|face id|touch id|fingerprint\w*|recovery|email address|mailto|magic links?|inbox\w*|(?:un)?lock(?:s|ed|ing)?|codes?|keys?|back(?:ed|ing)? ?ups?|restor\w*)\b/i, places: /lock\.html|\/library\/x\/(?:recovery-map|account-guidance|backup-restore-drill)|(?:^|\/)lib\/auth\/|\/(?:sign-in|account|auth|emails)(?:\/|$|[?#])/i },
  { why: "about privacy or personal data", words: /\b(?:priva\w*|personal|data|cookies?|storage|stor(?:e|es|ed|ing)|sav(?:e|es|ed|ing)|delet\w*|eras\w*|track\w*|monitor\w*|consent\w*|permission\w*|location\w*|encrypt\w*|anonym\w*|collect\w*|upload\w*|servers?|this (?:browser|device|phone|computer|app)|who can (?:see|find|contact|message)|birth\w*|(?:real|first|full|last|school) names?|names on|nicknames?|usernames?|photos?|pictures? of|find my|find hub|where (?:you|they|he|she) (?:are|is|live)|hidden information|postcodes?|surnames?|address\w*|phone numbers?|profiles?|histor(?:y|ies)|visib\w*|(?:anyone|everyone|someone|others?|people|they|who) (?:can|could|will|may|might)|(?:we|us|our|keepwise)\b[^.\n]{0,80}\b(?:keeps?|kept|sends?|sent|shar(?:e|es|ed|ing)|records?|sees?|reads?|knows?)|(?:keeps?|kept|sends?|sent|shar(?:e|es|ed|ing)|records?|seen|read)\b[^.\n]{0,80}\b(?:we|us|our|keepwise))\b/i, places: /\/(?:sharing|shared|cookies)(?:\/|$|[?#])|\/library\/x\/(?:prompt-privacy|privacy-review|privacy-export|photo-cleaner|clean-up-whats-public|who-can-see-this)|(?:^|\/)lib\/privacy/i },
  { why: "about the law or a promise", words: /\b(?:laws?|lawful\w*|legal\w*|illegal\w*|rights?|terms|contract\w*|guarante\w*|promis\w*|acts?|regulat\w*|ofcom|ico|gdpr|liab\w*|complain\w*|courts?|offences?|crim\w*|copyright|licen[cs]\w*|minimum ages?|must|have to|required?|requires?|(?:aged?|under|over|be|turn(?:s|ed)?) (?:ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen)|(?:under|over|aged?) \d\w*|\d+ (?:and|or) (?:over|under|older|above)|\d+(?=\+)|ban(?:s|ned|ning)?|government|accredit\w*|certif\w*|endors\w*|official partner)\b/i },
  { why: "about health", words: /\b(?:health\w*|medic\w*|sleep\w*|anxi\w*|depress\w*|diagnos\w*|therap\w*|doctors?|gps?|nhs|eating|diet\w*|autis\w*|adhd|disab\w*|glucose|allerg\w*|epilep\w*|addict\w*|mental\w*|wellbeing|well-being|self-esteem|flash(?:es|ing))\b/i },
];
/**
 * The only claims that can be ordinary: what research and our sources say, dates of checks, and the teaching side of course and Academy lines, whose
 * safety side Astra always checks too. To add a page, be sure that nothing on it tells a family what to do about safety, money, accounts or privacy.
 */
export const ORDINARY = {
  kinds: new Set(["boundary", "sources"]),
  /** Lines with an age-group review, which need Astra's pass for safety as well. */
  taught: { pages: /^\/(?:course|library\/academy)(?:\/|$)/, sources: /^(?:components\/course|components\/academy|lib\/course|lib\/academy|content\/course|content\/academy)(?:\/|$)/ },
  other: { pages: /^\/(?:research|trust\/freshness)(?:\/|$)/, sources: /^(?:content\/research|app\/research|components\/research|app\/trust\/freshness)(?:\/|$)/ },
};
/** Why this claim can't be an ordinary one, whatever it says, or null. */
function notListed(claim) {
  const list = claim.audienceReviews ? ORDINARY.taught : ORDINARY.other;
  if (!ORDINARY.kinds.has(claim.kind)) return `its kind, ${claim.kind ?? "which it doesn't give"}, isn't on the list of ordinary ones`;
  if (!claim.surfaces.every((page) => list.pages.test(page))) return "it is on a page that isn't on the list of ordinary ones";
  if (!claim.sources?.length || !claim.sources.every((source) => list.sources.test(source))) return "it has a source that isn't on the list of ordinary ones";
  return null;
}
/** Why only Astra can check this claim, or null when Sonnet can. */
export function critical(claim) {
  // Its scope can name a subject that its words don't (roll-104 J01-1).
  const ben = benReads(claim) ?? benReads(claim, [...says(claim), String(claim.scope ?? "")]);
  if (ben) return ben;
  if (claim.courseCopyFile) return "its words are in another file";
  const listed = notListed(claim);
  if (listed) return listed;
  const text = `${asRead([...says(claim), String(claim.scope ?? "")])}\n${decoded(says(claim).join("\n"))}`;
  const places = [...claim.surfaces, ...claim.sources];
  const rule = ASTRA_KEEPS.find((one) => one.words.test(text) || (one.places && places.some((place) => one.places.test(place))));
  return rule ? `it is ${rule.why}` : null;
}
/** Every string inside a scene or a piece of copy, without its field names. */
const strings = (value) => (typeof value === "string" || typeof value === "number" ? [String(value)] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : []);
/** A line of a list: "- x", "* x", "1. x", "**2)** x", "> - x", "<li>x". */
const ITEM = /^\s*(?:>\s*)*(?:<li\b|(?:<\w[^>]*>|[*_]{1,3}(?=\w))*(?:[-*+\u2022\u2013\u2014\u2713\u2714]|\d{1,3}[.)]|[a-z][.)])(?:<\/\w+>|[*_]{1,3})*\s)/i;
/** Whether the words so far end a sentence: a full stop, then any closing marks. "Wait..." and "e.g." don't, and nor does a step's own number. */
const ENDS = /(?<!\.\.|\b(?:e\.g|i\.e|etc|vs|approx))[.!?](?:["'*_~`)\]\u2019\u201d]|<\/\w+>|\s*<br\s*\/?>)*\s*$/i;
/** Whether what comes next goes on with it: a small letter, whatever marks stand before it. */
const GOES_ON = /^\s*(?:<[^>]*>|[*_~`"'([\u2018\u201c])*\p{Ll}/u;
const finished = (text) => ENDS.test(text) && !/(?:^|\n)\s*\d{1,3}\.\s*$/.test(text);
/**
 * One text cut into sentences. A new line or a gap between paragraphs is no end by itself, because a page can show both lines as one
 * sentence. A list stays whole, every step and every sentence of it, with the sentence that leads into it.
 */
function cut(text) {
  const out = [""];
  let list = false;
  let blank = false;
  for (const line of text.split(/(?<=\n|<br\s*\/?>(?!\n))/i)) {
    if (!line.trim()) { blank = true; out[out.length - 1] += line; continue; }
    const so = out.at(-1);
    if (ITEM.test(line)) list = true;
    else if (list && blank && !/^\s/.test(line) && !GOES_ON.test(line) && !/[,;:\u2013\u2014-]\s*$/.test(so)) { list = false; out.push(""); }
    else if (!list && finished(so) && !GOES_ON.test(line)) out.push("");
    blank = false;
    if (list) { out[out.length - 1] += line; continue; }
    // Within a line, a sentence ends at a stop that has a space after it.
    for (const part of line.split(/(?<=[.!?](?:["'*_~`)\]\u2019\u201d]|<\/\w+>)*[^\S\n]+)(?=\S)/)) {
      if (out.at(-1).trim() && /[^\S\n]$/.test(out.at(-1)) && finished(out.at(-1)) && !GOES_ON.test(part)) out.push("");
      out[out.length - 1] += part;
    }
  }
  return out;
}
/** The sentences of a claim, in order, exactly as they are written. */
export const sentences = (claim) => claimText(claim).flatMap(strings).flatMap(cut).map((one) => one.trim()).filter(Boolean);
/** The sentences that need Ben, with any that holds a digit beside one, or null when Ben must read the claim whole, because it isn't its words that stop it. */
export function benParts(claim) {
  if (benReads(claim, [])) return null;
  const all = sentences(claim);
  const alone = all.map((one) => Boolean(benReads(claim, [one])));
  return all.filter((one, i) => alone[i] || (/\d/.test(plainly(one)) && (alone[i - 1] || alone[i + 1])) || [i - 1, i].some((at) => at >= 0 && at + 1 < all.length && !alone[at] && !alone[at + 1] && benReads(claim, [`${all[at]} ${all[at + 1]}`])));
}
/** Three digits or more, with no letter between them, may be a number to ring. No guess is made: each reader says. */
const holdsNumber = (claim) => says(claim).some((one) => /[?&](?:phone|tel|number)=|\b(?:wa|t|m)\.me\//i.test(one)) || /\d(?:[^\p{L}\d]*\d){2}/u.test(`${says(claim).map(plainly).join(" ")}\n${says(claim).join(" ")}`);

const MARKED = ["ordinary", "ordinary number", "Astra", "Astra number", "Ben"];
/** Why two readers haven't yet said that Ben needn't read these exact words, or null. */
function readerProblem(claim, marks, writers) {
  const mine = (marks.get(claim.id) ?? []).filter((one) => one.block === blockCode(claim) && !writers.has(who(one.by)));
  const enough = new Set(mine.filter(({ mark }) => mark.endsWith(" number") || (mark !== "Ben" && !holdsNumber(claim))).map(({ by }) => by));
  if (enough.size >= 2) return null;
  return `two named readers, neither of them the writer of any job, must each mark these exact words ${holdsNumber(claim) ? '"ordinary number", because they hold three digits or more' : '"ordinary"'}, and ${enough.size ? "one has" : "neither has"}`;
}

const NUMBERS = /\d(?:[^\p{L}\d]*\d){2}|<Tel\b|(?:tel|sms):|\b(?:triple|double) \w+|\b(?:oh?|zero|one|two|three|four|five|six|seven|eight|nine|\d)(?:[ ,-]+(?:oh?|zero|one|two|three|four|five|six|seven|eight|nine|\d)){2}\b|(?:5|five)[ ,-]+(?:5|five|twice)|\b55\b/iu;
/** What is wrong with a claim that Ben read in part, as problems. */
function partProblems(claim, marks, writers, today) {
  const { on, lines, ...more } = claim.benRead ?? {};
  const problems = [];
  if (claim.benRead !== undefined) {
    if (Object.keys(more).length || !Array.isArray(lines) || !lines.length || new Set(lines).size !== lines.length || !lines.every((one) => sentences(claim).includes(one))) problems.push('"benRead" must hold only "on" and "lines", and each line must be one whole sentence of this claim, once');
    if (!realDay(on) || on > today || on < RULE_DAY || on > claim.approvedOn) problems.push(`"benRead" needs the real day Ben read them, from ${RULE_DAY} to the day of the approval`);
    if (problems.length) return problems;
  }
  const parts = benParts(claim);
  if (!parts || (!parts.length && benReads(claim))) return [`Ben must read this one: ${benReads(claim)}`];
  const mine = (marks.get(claim.id) ?? []).filter((one, _, all) => one.block === blockCode(claim) && !writers.has(who(one.by)) && !all.some((later) => later.by === one.by && later.at > one.at));
  // Nobody but Ben can clear a sentence with a number to ring or message in it.
  const listed = (one) => new Set(mine.filter(({ mentions }) => mentions.includes(one)).map(({ by }) => by)).size >= 2;
  const all = sentences(claim);
  const holdsRing = (one) => NUMBERS.test(plainly(one)) || NUMBERS.test(one);
  // "Ring 99" and "9 now" hold it only together.
  const ring = (one) => all.some((own, i) => own === one && (holdsRing(one) || [i - 1, i].some((at) => at >= 0 && at + 1 < all.length && !holdsRing(all[at]) && !holdsRing(all[at + 1]) && holdsRing(`${all[at]} ${all[at + 1]}`))));
  const settled = (one) => (lines ?? []).includes(one) || (listed(one) && !(parts.includes(one) && ring(one)));
  // Ben never reads half a sentence: one that breaks off goes on in the next text.
  for (const [i, one] of all.entries()) {
    const next = all[i + 1];
    if (lines?.includes(one) && next !== undefined && !lines.includes(next) && (/(?:[,;:\u2013\u2014-]|\u2026|\.\.\.)["'*_)\u2019\u201d]*$/.test(one) || GOES_ON.test(next))) return [`Ben must read the whole of a sentence: ${JSON.stringify(one)} goes on in ${JSON.stringify(next)}`];
  }
  // What to do can stand anywhere in ordinary words, so nobody passes over a sentence in silence: Ben reads it, or both readers list it.
  const open = [...new Set(all.filter((one) => !settled(one)))];
  if (open.length) return [`Ben must read this one: ${benReads(claim)}. Or Ben reads these sentences, or two named readers list them, because they only mention the subject or have nothing to do with it: ${JSON.stringify(open)}`];
  return [];
}

/* The same words in another claim. */

const GAP = "\u0000";
const GAPS = /\u2026|\.{3}|\[[^[\]]*\]|\$?\{[^{}]*\}/g;
/** Words, numbers and money signs. A gap that a page fills in is kept as a gap. */
const gapped = remember((text) => plainly(text).replace(GAPS, ` ${GAP} `).toLowerCase().replace(/(?<=\d),(?=\d{3}(?!\d))/g, "").replace(/(?<=\p{L})['\u2018\u2019](?=\p{L})/gu, "")
  .match(/\d+(?:\.\d+)*|\p{L}+|[\u00a3$\u20ac%]|\u0000/gu) ?? []);
/** The same text twice when it has brackets: once with a gap there, and once with the words inside them. */
const tokens = remember((text) => (/\[/.test(plainly(text)) ? [gapped(text), gapped(plainly(text).replace(/[[\]]/g, " "))] : [gapped(text)]));
const FILLS = 6;
/**
 * Whether `short` stands in `long` from `at`, or is the whole of it. A gap on either side stands for up to six words, and at least
 * `least` words must be the same on both sides, so that a gap alone never makes two texts alike.
 */
function fits(short, long, at, { whole, least }) {
  // The first two words already differ and neither is a gap, as nearly always, so nothing below could match.
  if (short[0] !== long[at] && short[0] !== GAP && long[at] !== GAP) return short.length === 0 && least <= 0 && (!whole || at === long.length);
  // A place is one number: how far into each, and how many words were the same. `same` never goes above `least`, which is 3 at most.
  const wide = long.length + 1;
  const seen = new Set([at * 4]);
  const next = [at * 4];
  const go = (i, j, same) => {
    if (i > short.length || j > long.length) return;
    const key = (i * wide + j) * 4 + same;
    if (!seen.has(key)) { seen.add(key); next.push(key); }
  };
  while (next.length) {
    const key = next.pop();
    const same = key % 4;
    const j = ((key - same) / 4) % wide;
    const i = ((key - same) / 4 - j) / wide;
    if (i === short.length && same >= least && (!whole || j === long.length)) return true;
    if (i < short.length && short[i] === long[j]) go(i + 1, j + 1, Math.min(least, same + (short[i] === GAP ? 0 : 1)));
    if (short[i] === GAP) for (let n = 0; n <= FILLS; n += 1) go(i + 1, j + n, same);
    if (long[j] === GAP) for (let n = 0; n <= FILLS; n += 1) go(i + n, j + 1, same);
  }
  return false;
}
/** Words and whole numbers, with nothing between them, so that "116 000" is 116000 and "e-mail" is email. A decimal keeps its point. */
const joined = (text) => (plainly(text).toLowerCase().replace(GAPS, ` ${GAP} `).match(/\d+(?:[.,]\d+)*|\p{L}+|\u0000/gu) ?? []).map((one) => one.replace(/,/g, "")).map((one) => (/^\d+\.\d{1,2}$/.test(one) ? one : one.replace(/\./g, "")));
const PHONE = /^(?:tel|sms|facetime|whatsapp):/i;
const MARKS = { colon: ":", lpar: "(", rpar: ")", plus: "+", sol: "/", period: ".", num: "#", quest: "?", equals: "=", hyphen: "-", dash: "-", Tab: " ", NewLine: "\n" };
/** An address as a browser reads it: codes such as &colon; and \( written out, and nothing invisible left. */
const unmarked = (text) => decoded(String(text).replace(/&(\w+);/g, (all, name) => MARKS[name] ?? all)).normalize("NFKC").replace(/\p{Cf}/gu, "").replace(/\\(?=[^\p{L}\p{N}\s])/gu, "");
/**
 * No claim may hold a link into a messaging app, or any address but a phone number, a text, an email or an https page. The same person can be
 * reached by too many spellings of such a link to compare them (roll-98, 103 and 104), and no page needs one. If one ever does, a person
 * decides that here first. Each address is read by the URL parser, as a browser reads it, and judged by its real scheme, host and path
 * (roll-106 J01-1, J01-2). The words themselves are searched as well, for one that stands inside another address.
 */
const APPS = /(?<![\w-])(?:(?:tg|telegram|whatsapp|signal|sgnl|viber|skype|line|discord|facetime|facetime-audio|imessage|fb-messenger|callto|intent|javascript|data|vbscript|file):(?=[^\s:])|(?:t|telegram|wa|m|ig|signal|line|kik|viber)\.me(?![\w.-])|telegram\.dog(?![\w.-])|(?:signal\.group|discord\.gg|(?:api|web|chat|call)\.whatsapp\.com|whatsapp\.com\/(?:send|channel)|messenger\.com\/t|teams\.(?:microsoft|live|cloud\.microsoft)(?:\.(?:com|us))?\/l\/chat|discord\.com\/invite|join\.skype\.com|snapchat\.com\/add)(?![\w-]))/i;
const ALLOWED = ["tel:", "sms:", "mailto:", "https:"];
/** Hosts that open a chat, with everything under them, and hosts where only these paths do. */
const CHAT_HOSTS = ["t.me", "telegram.me", "telegram.dog", "wa.me", "m.me", "ig.me", "signal.me", "line.me", "kik.me", "viber.me", "signal.group", "discord.gg", "api.whatsapp.com",
  "web.whatsapp.com", "chat.whatsapp.com", "call.whatsapp.com", "messenger.com", "join.skype.com", "teams.microsoft.com", "teams.live.com", "teams.cloud.microsoft", "teams.microsoft.us"];
const CHAT_PATHS = [["whatsapp.com", /^\/(?:send|channel|call)\b/], ["discord.com", /^\/(?:invite|channels)\b/], ["snapchat.com", /^\/add\b/], ["instagram.com", /^\/(?:direct|m)\b/], ["facebook.com", /^\/(?:messages|msg)\b/]];
const uncoded = (text) => { let open = text; for (let was = ""; was !== open;) { was = open; open = open.replace(/%[\da-f]{2}/gi, (code) => { const n = parseInt(code.slice(1), 16); return n < 32 ? "" : n < 127 ? String.fromCharCode(n) : code; }); } return open; };
/** Whether this parsed address opens a chat. */
function opensChat({ hostname, pathname }) {
  const host = uncoded(hostname).replace(/\.+$/, "");
  const path = uncoded(pathname).toLowerCase().replace(/[/\\]+/g, "/");
  const on = (home) => host === home || host.endsWith(`.${home}`);
  return CHAT_HOSTS.some(on) || CHAT_PATHS.some(([home, chat]) => on(home) && chat.test(path));
}
/**
 * Every name that could be a site, wherever it stands: alone, such as t.me/help, or wrapped in another address, such as a redirect link with a
 * chat in it (roll-108 J01-1). What follows a name is only looked at, so a name inside it is found too. These are judged only for opening a
 * chat, because words can look like a name.
 */
const NAMES = /(?<![\p{L}\p{N}.-])((?:[\p{L}\p{N}-]+\.)+\p{L}{2,}\.?(?::\d*)?)(?=((?:[/\\?#][^\s"'`<>)\]]*)?))/giu;
/** The first chat address anywhere in this text, however often it was coded, or undefined. */
function chatIn(text) {
  for (const [, name, rest] of uncoded(text).replace(/[\u3002\uff61]/g, ".").matchAll(NAMES)) { let url; try { url = new URL(`https://${name}${rest}`); } catch { continue; } if (opensChat(url)) return name; }
  return undefined;
}
/** What is wrong with one address, or null. One with no scheme is a page of ours, and one with a name to be filled in is read with a word there. */
function wrongAddress(address) {
  const text = String(address).replace(/\$?\{[^{}]*\}/g, "x");
  let url;
  try { url = new URL(text, "https://keepwise.uk"); } catch { return text; }
  if (!ALLOWED.includes(url.protocol)) return url.protocol;
  return url.protocol === "https:" && (url.username || url.password || url.port || opensChat(url)) ? url.href : chatIn(text) ?? null;
}
const ADDRESS_KEY = /^(?:href|url|uri|to|link|src|action|dest(?:ination)?|address)$/i;
/** Every address stored as a value of its own in structured copy: whatever stands under such a name, and any text that is only an address. */
const storedAddresses = (value, key = "") => (typeof value === "string"
  ? (ADDRESS_KEY.test(key) && (/^(?:href|url|uri|src)$/i.test(key) || !/\s/.test(value.trim())) || /^\s*[a-z][a-z\d+.-]*:\S/i.test(unmarked(value)) ? [value, unmarked(value)] : [])
  : value && typeof value === "object" ? Object.entries(value).flatMap(([name, one]) => storedAddresses(one, Array.isArray(value) ? key : name)) : []);
const WRITTEN = [
  /\b(?:href|url|src|action|to)\s*=\s*\{?\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|([^\s"'`}>]+))/gi,
  /\]\(\s*(?:<([^<>\n]*)>|((?:\\.|[^\s()<\\]|\((?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*\))+))/g,
  /\]:\s*(?:<([^<>\n]*)>|([^\s<"]\S*))/g,
  /<([a-z][a-z\d+.-]*:[^<>\s]*)>/gi,
  /(?<![\p{L}\p{N}])([a-z][a-z\d+.-]*:[/\\]{2}[^\s"'`<>)\]]+)/giu,
];
function foreign(claim) {
  for (const address of claimText(claim).flatMap((one) => storedAddresses(one))) { const bad = wrongAddress(address); if (bad) return bad; }
  for (const one of says(claim)) {
    const text = unmarked(one);
    for (const way of new Set([one, text, uncoded(text)])) {
      for (const form of WRITTEN) for (const [, ...found] of way.matchAll(form)) { const bad = wrongAddress(found.find((part) => part !== undefined) ?? ""); if (bad) return bad; }
      const app = chatIn(way) ?? APPS.exec(way)?.[0];
      if (app) return app;
    }
  }
  return null;
}
const CHATS = /^(?:https?:)?(?:\/\/)?(?:www\.)?(wa|t|m|signal)\.me\/+/i;
const DEST = (dest) => { let one = unmarked(dest); try { one = decodeURIComponent(one); } catch { /* It stays as it is written. */ }
  one = one.trim().replace(/^callto:/i, "tel:").replace(/^(?:smsto|mmsto|mms):/i, "sms:").replace(/^facetime-audio:/i, "facetime:");
  // One WhatsApp number can be written in three ways.
  one = one.replace(/^(?:whatsapp:|(?:https?:)?(?:\/\/)?(?:api|web|www)\.whatsapp\.com\b)[^?]*\?(?:[^#]*&)?phone=([^&#]*).*$/is, "whatsapp:+$1")
    .replace(/^tg:(?:\/\/)?resolve\/?\?(?:[^#]*&)?domain=([^&#]*).*$/is, "https://t.me/$1").replace(/^tg:(?:\/\/)?(?:resolve\/?\?(?:[^#]*&)?phone|join\/?\?(?:[^#]*&)?invite)=([^&#]*).*$/is, "https://t.me/+$1").replace(/(\.me\/)joinchat\//i, "$1+").replace(/^((?:https?:)?(?:\/\/)?(?:www\.)?)telegram\.me\//i, "$1t.me/").replace(/^(?:https?:)?(?:\/\/)?chat\.whatsapp\.com\//i, "chat:group/").replace(CHATS, (_, app) => (app.toLowerCase() === "wa" ? "whatsapp:+" : `chat:${app}/`));
  if (/^chat:/i.test(one)) one = one.replace(/^chat:signal\b/i.test(one) ? /\?.*$/s : /[?#].*$/s, "");
  if (PHONE.test(one)) one = one.replace(/[?;&,].*$/s, "").replace(/^(\w+:)\D*(?:\+|00)[\s()-]*44[\s()-]*0?/, "$10");
  return ` linkto${one.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")}endlink `; };
/**
 * Every address in a text that rings or messages someone, wherever it stands and whatever is or isn't written round it, so that no
 * way of writing a link can hide one (roll-98 J01-1). An address ends at a space, a quote, a tag or a bracket that it didn't open.
 * "Tel: 0800 1111" is words, not an address, unless a quote or a bracket opens it. A number with spaces in it is read whole, and also up to
 * the first space when that much could be a number of its own.
 */
function rings(text) {
  const all = unmarked(text ?? "");
  const out = new Set();
  for (const { 0: start, index } of all.matchAll(/(?<![\p{L}\p{N}])(?:(?:tel|callto|sms|smsto|mms|mmsto|facetime|facetime-audio|whatsapp|tg)(?::(?=\S)|(?<=["'`<(=]\s*[\w-]+)\s*:\s*)|(?:wa|t|m|signal|telegram)\.me\/|(?:api|web|www|chat)\.whatsapp\.com\/)/giu)) {
    let depth = 0;
    let to = start.trimEnd();
    for (let at = index + start.length; at < all.length; at += 1) {
      const one = all[at];
      if (/\s/.test(one)) {
        const [so = ""] = /\d+/.exec(to.replace(/^[^:]*:/, "").replace(/\D/g, "")) ?? [];
        const more = /^\s+[+(]?\d/.test(all.slice(at, at + 40));
        if (so && more && !(/^(?:0|44)/.test(so) && so.length < 9) && so !== "116") out.add(DEST(to));
        if (!more) break;
      } else if (!/[\p{L}\p{N}+\-().%#*_/~@!$&,;=?:]/u.test(one)) break;
      if (one === "(") depth += 1;
      if (one === ")" && (depth -= 1) < 0) break;
      to += one;
    }
    if (/\d/.test(to) || /(?:\.me|\.com)\/\S|domain=|invite=/i.test(to)) out.add(DEST(to));
  }
  return [...out];
}
/**
 * A claim's or an answer's texts with each Markdown link that names its address elsewhere, as in "[Call them][help]" and
 * "[help]: tel:1111", written as one that holds it. The two can stand in different texts.
 */
function resolved(texts) {
  const key = (label) => label.replace(/\s+/g, " ").trim().toLowerCase();
  const homes = new Map();
  const used = new Set();
  const NAMED = /\[((?:\\.|[^[\]\\])+)\]:\s*(<[^<>\n]*>|[^\s<"]\S*)(?:[ \t]+(?:"[^"\n]*"|'[^'\n]*'))?/g;
  for (const text of texts) for (const [, label, to] of text.matchAll(NAMED)) if (!homes.has(key(label))) homes.set(key(label), to.replace(/^<|>$/g, ""));
  if (!homes.size) return texts;
  return texts.map((text) => text.replace(/\[((?:\\.|[^[\]\\]|\[[^[\]]*\])+)\](?:\s?\[((?:\\.|[^[\]\\])*)\]|(?![(:]))/g, (whole, words, label) => { const to = homes.get(key(label || words)); if (to === undefined) return whole; used.add(key(label || words)); return `[${words}](<${to}>)`; }))
    // The line that names the address isn't part of what the link says.
    .map((text) => text.replace(NAMED, (whole, label, to) => (used.has(key(label)) && homes.get(key(label)) === to.replace(/^<|>$/g, "") ? "" : whole)));
}
/** A text with where each link goes written after its words, however the link is made, so that a wrong number or address can't go unseen. */
const linked = remember((text) => String(text ?? "")
  .replace(/<Tel\b[^>]*?\bn=\{?["'`]([^"'`]+)["'`][^>]*>/g, (_, n) => ` ${n} ${DEST(`tel:${n}`)}`)
  .replace(/<([a-z][\w.]*)\b[^>]*?\bhref\s*=\s*\{?\s*(?:"([^"]+)"|'([^']+)'|`([^`]+)`|([^"'`}>\s]+))[^>]*>([\s\S]*?)<\/\1>/gi, (_, tag, a, b, c, d, words) => ` ${words} ${DEST(a ?? b ?? c ?? d)}`)
  .replace(/\[((?:[^[\]]|\[[^[\]]*\])*)\]\(\s*(?:<([^<>\n]+)>|((?:\\.|[^\s()<\\]|\((?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*\))+))[^)]*\)/g, (_, words, held, dest) => ` ${words} ${DEST(held ?? dest)}`)
  .replace(/<([a-z][a-z+.-]*:[^<>\s]+)>/gi, (_, dest) => DEST(dest))
  // An address that is a field of its own, as in { "label": "Call", "href": "tel:1111" }.
  .replace(/"((?:tel|sms|mailto|https?):[^"\\\s]+)"/gi, (_, dest) => DEST(dest)));
const goesTo = (text) => linked(text).match(/ linkto\S+endlink /g) ?? [];
/**
 * Links that another claim may not share with a failed text unless a named reviewer has looked: every number it rings or texts, and
 * where it goes when it is only one link with at most two words.
 */
const watched = (text) => {
  const to = goesTo(text);
  const alone = to.length === 1 && joined(linked(text).replace(to[0], " ")).length <= 2;
  return [...new Set([...to.filter((one) => alone || /^ linkto(?:tel|sms|facetime|whatsapp|chat)/.test(one)), ...rings(text)])];
};
/** A failed text to look for like that, or null when it is too short to tell or has a gap inside it. */
function squeezed(text) {
  const own = joined(text);
  while (own[0] === GAP) own.shift();
  while (own.at(-1) === GAP) own.pop();
  return !own.includes(GAP) && (own.length > 2 || /\d{3}/.test(own.join(""))) ? own.join("") : null;
}
/** Whether it stands in a claim's words from the start of one word or number to the end of another. */
function standsIn(tight, { text, edges }) {
  for (let at = text.indexOf(tight); at >= 0; at = text.indexOf(tight, at + 1)) if (edges.has(at) && edges.has(at + tight.length)) return true;
  return false;
}
function edged(words) {
  const edges = new Set([0]);
  let text = "";
  for (const one of words) { text += one; edges.add(text.length); }
  return { text, edges };
}
/** A list's different words and how many gaps it has, worked out once for each list. */
const lists = new WeakMap();
const counted = (all) => { if (!lists.has(all)) lists.set(all, { words: new Set(all), gaps: all.filter((one) => one === GAP).length, real: all.filter((one) => one !== GAP).length }); return lists.get(all); };
/** Whether a claim's words hold the whole of a text: as one of its texts or sentences, or anywhere for three words or more. */
function holds(texts, all, failed) {
  const { real, gaps } = counted(failed);
  if (!real) return false;
  // A gap stands for up to FILLS words, so two whole texts whose lengths are further apart than their gaps allow can't be the same.
  const near = (one) => { const it = counted(one); return it.real <= real + FILLS * gaps && real <= it.real + FILLS * it.gaps; };
  if (texts.some((one) => near(one) && fits(failed, one, 0, { whole: true, least: Math.min(2, real) }))) return true;
  if (real < 3) return false;
  // Rules most claims out quickly: a word that the claim lacks can only stand where the claim has a gap.
  const { words, gaps: blanks } = counted(all);
  let missing = 0;
  for (const one of failed) if (one !== GAP && !words.has(one) && ((missing += 1) > FILLS * blanks || real - missing < 3)) return false;
  return all.some((one, at) => (one === failed[0] || one === GAP || failed[0] === GAP) && fits(failed, all, at, { least: 3 }));
}
const RUN = 6;
const runs = (words) => words.flatMap((_, i) => { const run = words.slice(i, i + RUN); return run.length === RUN && !run.includes(GAP) ? [run.join(" ")] : []; });

/* The saved files. */

/** A time such as "2026-12-23T09:10:00Z", or NaN. */
const moment = (time) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?Z$/.test(time ?? "") && realDay(time.slice(0, 10)) ? Date.parse(time) : NaN;
const FILE_FIELDS = { file: 1, sha256: 1 };
/** Every field each saved file may hold, at every level. "*" stands for any name. */
const RECORD = { checker: 1, model: 1, answeredAt: 1, answeredBy: 1, authors: [1], sent: FILE_FIELDS, answer: FILE_FIELDS, log: FILE_FIELDS, compared: { writer: 1, readers: [{ by: 1, at: 1, doubts: [1] }] } };
const LOG = { runs: [{ run: 1, sent: 1, answer: 1, answeredAt: 1 }] };
const READER = { by: 1, at: 1, marks: { "*": [2] } }; // 2 is one word, or a list of sentences.
const SHARED = { by: 1, at: 1, clear: [{ claim: 1, block: 1, failed: 1 }] };
/** Where a value holds a field that its shape doesn't name, or something other than one word, number or list where one belongs. */
function strange(value, shape, at = "") {
  if (value === undefined || (value === null && shape === 1 && !at.endsWith("]"))) return [];
  if (shape === 2) return Array.isArray(value) ? strange(value, [1], at) : strange(value, 1, at);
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
  const model = Object.hasOwn(CHECKERS, record.checker) ? CHECKERS[record.checker] : null;
  const bySonnet = record.checker === SONNET;
  need(model && typeof record.model === "string" && model.test(record.model), `must have checker "Astra" and name the Astra model that answered, or "${SONNET}" and "claude-sonnet-5-6"`);
  const authors = Array.isArray(record.authors) ? record.authors : [];
  if (bySonnet) need(hasName(record.answeredBy) && authors.length > 0 && authors.every((one) => WRITER.test(one)), 'must say who answered in "answeredBy", such as "Claude reviewer S1", and who wrote the lines in "authors", such as ["Claude writer Y"]');
  else need(record.answeredBy === undefined && record.authors === undefined, `has "answeredBy" or "authors", which are only for ${SONNET}`);
  const at = moment(record.answeredAt);
  need(!Number.isNaN(at), 'needs answeredAt, such as "2026-12-23T09:10:00Z"');
  const { writer, readers } = record.compared ?? {};
  const two = Array.isArray(readers) ? readers : [];
  const people = [writer, ...two.map((one) => one?.by)];
  need(two.length >= 2 && WRITER.test(writer) && two.every((one) => hasName(one?.by)) && new Set(people.map(who)).size === people.length, 'must name two people who each compared the saved files with the log, such as "Claude reviewer B", and neither can be their writer, such as "Claude writer A"');
  need(two.length > 0 && two.every((one) => moment(one?.at) >= at), 'needs the time each of them compared it, such as "2026-12-23T10:00:00Z", at or after the answer');
  const doubts = two.length >= 2 && two.every((one) => Array.isArray(one?.doubts)) ? two.flatMap((one) => one.doubts) : null;
  const original = (label) => {
    const { file, sha256: code } = record[label] ?? {};
    if (typeof file !== "string" || !ORIGINAL[label].test(file) || !existsSync(join(root, file))) { need(false, `must name the original "${label}" file in ${DIR}/originals/`); return ""; }
    const bytes = readFileSync(join(root, file));
    need(sha256(bytes) === code, `gives a different fingerprint from ${file}`);
    return bytes.toString("utf8");
  };
  const job = sentJob(original("sent"));
  need(!job.problem, `names a job that ${job.problem}`);
  const reply = original("answer");
  const named = HEADER.exec(reply.replace(/\r/g, ""))?.[1];
  // Whatever the record says, the answer itself says which model gave it.
  need(!model || (named === undefined ? !bySonnet && at < Date.parse(SONNET_DAY) : model.test(named)), "has an answer that doesn't name its model at the top");
  const said = job.problem ? null : verdicts(reply, job);
  const rows = json(original("log"), `${path}'s log`, LOG, problems)?.runs ?? [];
  // An answer that came back has a fingerprint. Without it, a failing answer would look like a run that never finished.
  need(rows.every((row) => ((row.answer ?? row.answeredAt ?? null) === null) || (/^[\da-f]{64}$/.test(row.answer) && !Number.isNaN(moment(row.answeredAt)))), "names a log with an answer that has no fingerprint or time");
  need(rows.filter((row) => row.answer === record.answer?.sha256 && row.sent === record.sent?.sha256 && row.run === job.run && row.answeredAt === record.answeredAt).length === 1, "must fit one entry of its log: the run, both fingerprints and the time");
  need(Array.isArray(doubts) && doubts.every((one) => job.items.some(({ id }) => id === one)), 'must say in "doubts" which claims the answer\'s words cast doubt on, in the opinion of each reviewer who compared it, or [] for none');
  const items = job.items.map((item, i) => {
    const { passed, failed } = said?.[i] ?? { passed: false, failed: item.words.map((_, n) => n + 1) };
    return { ...item, name: `${job.run} ${item.id} ${record.answeredAt}`, writer: who(writer), checker: record.checker, passed: passed && Array.isArray(doubts) && !doubts.includes(item.id), failed, unread: !said, at, role: job.role };
  });
  return { path, record, run: job.run, code: job.code, items, at, problems, rows, wrote: [writer, ...authors].map(who), answeredBy: bySonnet ? who(record.answeredBy) : null };
}
/** Saved files and finished runs that no record covers, and logs or records that repeat or disagree. */
function gaps(root, all) {
  const dir = join(root, DIR, "originals");
  const seen = all.filter(({ record }) => record);
  const used = new Set(seen.flatMap(({ record }) => [record.sent?.file, record.answer?.file, record.log?.file]));
  const problems = (existsSync(dir) ? readdirSync(dir) : []).map((name) => `${DIR}/originals/${name}`).filter((file) => !used.has(file)).map((file) => `${file} is not named by any record`);
  for (const one of seen) for (const two of seen.slice(seen.indexOf(one) + 1)) {
    const [mine, theirs] = [one, two].map(({ record }) => record);
    // An answer's first line gives its job's run and code, and the code is made from the claims. So two jobs may share a run only when their
    // claims differ, and never with one time, because a failure is named by its run, claim and time.
    if (one.run === two.run && mine.sent?.sha256 !== theirs.sent?.sha256 && (one.code === two.code || one.at === two.at)) problems.push(`${two.path} gives another job the same run as ${one.path}`);
    if (mine.sent?.sha256 === theirs.sent?.sha256 && mine.answeredAt === theirs.answeredAt) problems.push(`${two.path} records the same answer as ${one.path}`);
  }
  for (const { path, rows } of seen) for (const row of rows.filter(({ answer }) => answer)) {
    if (!seen.some(({ run, record }) => run === row.run && record.sent?.sha256 === row.sent && record.answer?.sha256 === row.answer && record.answeredAt === row.answeredAt)) problems.push(`${path}'s log has a finished run, ${row.run}, that no record covers`);
  }
  return [...new Set(problems)];
}
/**
 * What another claim may not hold because of this answer. A claim that didn't pass, with no text named as wrong, is in doubt
 * whole. Failed texts that stand one after the other are also taken together, because a page can show them as one (roll-64 J01-1, J01-2).
 */
function suspect({ words, passed, failed }) {
  if (passed) return [];
  const wrong = failed.length ? failed.map((n) => n - 1).sort((a, b) => a - b) : words.map((_, i) => i);
  const out = new Set();
  const plain = words.map(asText);
  // As they are written, and with each link holding its own address.
  for (const all of [plain, resolved(plain)]) for (const from of wrong) for (let to = from; wrong.includes(to) && to < from + 6; to += 1) out.add(all.slice(from, to + 1).join(" "));
  return [...out].filter((one) => one.trim());
}
/** Everything in docs/astra/, read once and kept in `files`. */
function saved(root, files, now) {
  if (files.has(DIR)) return files.get(DIR);
  const problems = [];
  // The newest answer or mark counts, so one dated in the future, even later today, could set aside a real one.
  const ahead = (at) => at > now;
  const list = (dir) => (existsSync(join(root, dir)) ? readdirSync(join(root, dir)) : []).filter((name) => !(dir === DIR && ["originals", "readers", "shared"].includes(name))).map((name) => `${dir}/${name}`);
  const all = list(DIR).map((path) => read(root, path));
  problems.push(...all.flatMap((one) => one.problems), ...gaps(root, all));
  const decided = (dir, shape) => list(`${DIR}/${dir}`).flatMap((path) => {
    const value = json(readFileSync(join(root, path), "utf8"), path, shape, problems);
    if (value && shape === READER && !Object.keys(value.marks ?? {}).length) problems.push(`${path} holds no marks`);
    if (value && ahead(moment(value.at))) problems.push(`${path} is dated in the future`);
    if (value && hasName(value.by) && !Number.isNaN(moment(value.at))) return [{ ...value, path }];
    if (value) problems.push(`${path} must name who decided, such as "Claude reviewer B", and when`);
    return [];
  });
  const marks = new Map();
  // Every exact claim that was ever sent, by its code. A mark tied to another claim's code was copied to the wrong place.
  const sentAs = new Map(all.flatMap((one) => one.items).map(({ id, block }) => [sha256(block).slice(0, 16), id]));
  for (const { by, at, path, marks: own } of decided("readers", READER)) for (const [id, mark] of Object.entries(own ?? {})) {
    const [, , mentions = []] = mark;
    if (![2, 3].includes(mark.length) || !Array.isArray(mentions) || !mentions.every((one) => typeof one === "string") || (mark.length === 3 && (mark[1] === "Ben" || !mentions.length)) || !/^[\da-f]{16}$/.test(mark[0]) || !MARKED.includes(mark[1])) problems.push(`${path} has a mark for ${id} that can't be read`);
    if (sentAs.has(mark[0]) && sentAs.get(mark[0]) !== id) problems.push(`${path} marks ${id} with the code of ${sentAs.get(mark[0])}`);
    marks.set(id, [...(marks.get(id) ?? []), { by, at: moment(at), block: mark[0], mark: mark[1], mentions }]);
  }
  const clear = new Set(decided("shared", SHARED).flatMap((one) => one.clear ?? []).map((one) => `${one.claim} ${one.block} ${one.failed}`));
  const items = all.flatMap((one) => one.items);
  problems.push(...items.filter(({ at }) => ahead(at)).map(({ name }) => `${name} is dated in the future`));
  problems.push(...all.filter(({ record, rows }) => [...[record?.compared?.readers].flat().map((one) => one?.at), ...rows.map((row) => row.answeredAt)].some((at) => ahead(moment(at)))).map(({ path }) => `${path} has a comparison or a log entry dated in the future`));
  const faults = items.flatMap((item) => suspect(item).map((text) => ({ item, text, raw: clean(text), wordless: !gapped(text).some((one) => one !== GAP), squeezed: squeezed(text), to: goesTo(text).length && joined(linked(text).replace(/ linkto\S+endlink /g, " ")).some((one) => one !== GAP) ? joined(linked(text)).filter((one) => one !== GAP).join("") : null, links: watched(text), forms: tokens(text) }))).map((one) => ({ ...one, runs: one.forms.flatMap(runs) }));
  // Nobody who wrote any job is ever a reader. Comparing whose words are whose let a writer in as soon as somebody changed a few (roll-82 J01-3).
  const writers = new Set(all.flatMap(({ wrote = [] }) => wrote));
  for (const { path, answeredBy, record } of all) if (answeredBy) {
    if (writers.has(answeredBy)) problems.push(`${path} was answered by somebody who wrote a job or its lines`);
    const compared = [record.compared?.readers].flat().map((one) => who(one?.by));
    if (compared.includes(answeredBy)) problems.push(`${path} was answered by one of the people who compared it`);
    if (compared.some((one) => record.authors?.map?.(who).includes(one))) problems.push(`${path} was compared by somebody who wrote its lines`);
  }
  // Nor is anyone who answered for Sonnet: the two readers are a second look, not the same one.
  for (const { answeredBy } of all) if (answeredBy) writers.add(answeredBy);
  // Which failed texts hold each run of words, so that a claim is set beside those alone and not beside every run of every text.
  const byRun = new Map();
  for (const fault of faults) for (const run of fault.runs) { if (!byRun.has(run)) byRun.set(run, new Set()); byRun.get(run).add(fault); }
  files.set(DIR, { problems, marks, clear, items, faults, byRun, writers });
  return files.get(DIR);
}

/** Problems with an approved claim, whoever approved it. */
export function astraProblems(claim, { root, today, now = Date.now(), files = new Map(), before = approvedBefore() }) {
  const { problems: broken, marks, clear, items, faults, byRun, writers } = saved(root, files, now);
  const problems = [...broken];
  const app = foreign(claim);
  if (app) problems.push(`it holds a link this check doesn't take ("${app}"). Only phone numbers, texts, emails and https pages can be linked, and no messaging app`);
  const byAstra = claim.approvedBy === "Astra";
  const bySonnet = claim.approvedBy === SONNET;
  /** Approved without Ben, by either of them. */
  const handed = byAstra || bySonnet;
  const said = marks.get(claim.id) ?? [];
  // Only "ordinary" withdraws a "Ben". A later "Astra" asks for more care, never less (roll-103 J01-3).
  const sentToBen = said.find((one) => one.mark === "Ben" && !said.some((later) => later.by === one.by && later.at > one.at && later.mark.startsWith("ordinary") && later.block === blockCode(claim)));
  const block = claimBlock(claim);
  // A reader's "Astra" stands like a "Ben": until the same reader marks the exact words now in the register ordinary.
  const kept = said.find((one) => one.mark.startsWith("Astra") && !said.some((later) => later.by === one.by && later.at > one.at && later.mark.startsWith("ordinary") && later.block === blockCode(claim)));
  const failedAs = items.find((one) => one.id === claim.id && !one.passed && one.checker === "Astra");
  const needsAstra = critical(claim) ?? (failedAs ? `Astra failed it in ${failedAs.name}` : null) ?? (sentToBen ? `${sentToBen.by} marked it for Ben` : kept ? `${kept.by} marked it for Astra` : null);
  /**
   * Whether an answer counts here. A failure always does. Sonnet's pass doesn't for a critical line, a safety job or a claim that names
   * Astra, and Astra's doesn't for a claim that names Sonnet, but for its safety job.
   */
  const counts = ({ passed, checker, role }) => !passed || (checker === SONNET ? !byAstra && !needsAstra && role !== "safety" : !bySonnet || role === "safety");
  const both = Boolean(claim.audienceReviews);
  const about = items.filter((one) => one.id === claim.id && counts(one));
  const why = benReads(claim) ?? (sentToBen ? `${sentToBen.by} marked it for Ben` : null);
  if (bySonnet && needsAstra) problems.push(`only Astra can check this one: ${needsAstra}`);
  if (claim.benRead !== undefined && !byAstra) problems.push('"benRead" is only for a claim that Astra approves and Ben read in part');
  if (handed) {
    if (sentToBen) problems.push(`Ben must read this one: ${sentToBen.by} marked it for Ben`);
    else {
      if (why || claim.benRead !== undefined) problems.push(...partProblems(claim, marks, writers, today));
      const reader = readerProblem(claim, marks, writers);
      if (reader) problems.push(reader);
    }
    if (!realDay(claim.approvedOn) || claim.approvedOn > today || claim.approvedOn < (bySonnet ? SONNET_DAY : RULE_DAY)) problems.push(`approvedOn must be a real day from ${bySonnet ? SONNET_DAY : RULE_DAY} to today`);
  }
  const then = !handed && claim.approvedOn < ASTRA_FIRST && Object.hasOwn(before, claim.id) ? before[claim.id] : null;
  const old = then && then.words === fingerprint(claim) && then.scope === claim.scope && claim.surfaces?.every((surface) => then.surfaces.includes(surface));
  // Two jobs read each course and Academy line, one for safety and one for teaching. Both must pass it, whoever approves it.
  const newest = (list) => list.reduce((last, one) => (!last || one.at > last.at || (one.at === last.at && !one.passed) ? one : last), null);
  let passedAt = Infinity;
  const passedFor = {};
  const passedBy = {};
  for (const role of both ? ["safety", "teaching"] : [null]) {
    const last = newest(about.filter((one) => !both || one.role === role || (one.role === null && !one.passed)));
    const forRole = role ? ` for ${role}` : "";
    const good = Boolean(last?.passed) && last.block === block && (!role || last.role === role) && !claim.courseCopyFile;
    passedFor[role] = good ? last.at : -Infinity;
    passedBy[role] = good ? last.checker : null;
    passedAt = Math.min(passedAt, passedFor[role]);
    if (good) {
      if (handed && !Number.isNaN(last.at) && claim.approvedOn < new Date(last.at).toISOString().slice(0, 10)) problems.push(`the approval is dated before ${last.checker}'s answer in ${last.name}`);
    } else if (last && !last.passed) problems.push(`${last.checker} ${last.unread ? "gave an answer that can't be read about" : last.failed.length ? "failed" : "didn't pass"} ${last.name}${forRole}, and no later answer passes it`);
    else if (handed || (!old && (both || why))) problems.push(last?.passed ? `${last.checker} passed other words, pages or scope in ${last.name}${forRole}` : `${bySonnet && role !== "safety" ? SONNET : "Astra"} hasn't checked it${forRole}`);
  }
  const parts = says(claim).flatMap((one) => one.split(/<\/?(?:br|div|h\d|li|ol|p|td|tr|ul)\b[^>]*>/i)).flatMap((one) => plainly(one).split(/(?<=[.!?]["'\u2019\u201d)]?)\s+/));
  const whole = [...says(claim), ...parts].flatMap(tokens);
  const all = [0, 1].map((n) => says(claim).flatMap((one) => tokens(one)[n] ?? tokens(one)[0]));
  const mine = new Set([...whole, ...all].flatMap(runs));
  const sharing = new Set([...mine].flatMap((run) => [...(byRun.get(run) ?? [])]));
  // With nothing taken out. A failed text that has no words, such as <tel:1111>, is looked for anywhere (roll-64 J01-3).
  const own = new Set(says(claim).map(clean));
  const written = [...own].join(" ");
  const run = edged(says(claim).flatMap(joined));
  // The same words going to the same wrong place, wherever they stand (roll-82 J01-1).
  const homes = [...new Set([...says(claim), ...resolved(says(claim))])];
  const runTo = edged(homes.flatMap((one) => joined(linked(one))));
  const places = new Set(homes.flatMap((one) => [...goesTo(one), ...rings(one)]));
  for (const fault of faults) {
    const { item, text, raw, wordless, squeezed: tight, to, links, forms } = fault;
    // Its own failure in a safety job is cleared by its own later pass for safety.
    // What Astra failed, only Astra's pass clears, and for the same role where it has one.
    const theirPass = passedBy[Object.hasOwn(passedBy, item.role) ? item.role : both ? "safety" : null];
    if ((item.checker !== "Astra" || theirPass === "Astra") && (passedAt > item.at || (item.id === claim.id && passedFor[item.role] > item.at))) continue;
    if (own.has(raw) || ((wordless || to) && raw && written.includes(raw)) || (to && standsIn(to, runTo)) || (tight && standsIn(tight, run)) || forms.some((words) => all.some((one) => holds(whole, one, words)))) problems.push(`it holds words that ${item.checker === SONNET ? "Astra or Sonnet" : "Astra"} failed in ${item.name}, and no later answer passes it: "${text}"`);
    else if ((sharing.has(fault) || links.some((one) => places.has(one))) && !clear.has(`${claim.id} ${blockCode(claim)} ${item.name}`)) problems.push(`it shares ${links.some((one) => places.has(one)) ? "a link" : "six words"} with a text that Astra failed in ${item.name}. It needs a later pass, or a named reviewer in ${DIR}/shared/: "${text}"`);
  }
  return [...new Set(problems)];
}

/** Files in docs/astra/ that this branch changed or removed, and the list of earlier approvals. New files are fine. */
export const changedHistory = (root, base) => execFileSync("git", ["diff", "--no-renames", "--diff-filter=a", "--name-only", base, "HEAD", "--", DIR, "docs/astra-before.json"], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);

/**
 * Marks that this branch adds, and that don't fit a claim as it stands in the register now. Later the words may change, and the
 * mark stays as history, so this is asked only when a file is new.
 */
export function strayMarks(root, base) {
  const claims = new Map(JSON.parse(readFileSync(join(root, "content/claims/register.json"), "utf8")).claims.map((claim) => [claim.id, claim]));
  const added = execFileSync("git", ["diff", "--no-renames", "--diff-filter=A", "--name-only", base, "HEAD", "--", `${DIR}/readers`], { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  return added.flatMap((path) => Object.entries(JSON.parse(readFileSync(join(root, path), "utf8")).marks ?? {})
    .filter(([id, mark]) => !claims.has(id) || mark?.[0] !== blockCode(claims.get(id))).map(([id]) => `${path}: ${id}`));
}

/**
 * Times in new files that are later than the commit that added them. A mistaken time later today passes the main check once that
 * hour comes, so it is stopped here, where it never stops being wrong (roll-82 J01-4).
 */
export function lateTimes(root, base) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const times = (value) => (value && typeof value === "object" ? Object.entries(value).flatMap(([key, one]) => (["at", "answeredAt"].includes(key) ? [one] : times(one))) : []);
  return git("diff", "--no-renames", "--diff-filter=A", "--name-only", base, "HEAD", "--", DIR).filter((path) => path.endsWith(".json")).flatMap((path) => {
    const added = Number(git("log", "--no-renames", "--diff-filter=A", "--format=%ct", `${base}..HEAD`, "--", path).at(-1)) * 1000;
    let value;
    try { value = JSON.parse(readFileSync(join(root, path), "utf8")); } catch { return [`${path}: not JSON`]; }
    return times(value).filter((at) => !(Math.floor(moment(at) / 1000) * 1000 <= added)).map((at) => `${path}: ${at}`);
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2] === "--who") {
  // Who checks each claim: every one that isn't withdrawn, or the ones named.
  const { claims } = JSON.parse(readFileSync(join(HERE, "../content/claims/register.json"), "utf8"));
  const ids = new Set(process.argv.slice(3));
  for (const claim of claims.filter((one) => (ids.size ? ids.has(one.id) : one.status !== "withdrawn"))) {
    const why = critical(claim);
    console.log([claim.id, why ? "Astra" : claim.audienceReviews ? "Astra for safety, Sonnet for teaching" : "Sonnet", why ?? "ordinary"].join("\t"));
  }
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2] === "--parts") {
  const { claims } = JSON.parse(readFileSync(join(HERE, "../content/claims/register.json"), "utf8"));
  for (const id of process.argv.slice(3)) {
    const claim = claims.find((one) => one.id === id);
    if (!claim) throw new Error(`${id} is not in the register`);
    const parts = benParts(claim);
    console.log(JSON.stringify({ id, block: blockCode(claim), whole: parts === null,
      sentences: sentences(claim).map((sentence) => ({ stopped: parts?.includes(sentence) ?? true, sentence })) }, null, 2));
  }
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const base = process.argv[process.argv.indexOf("--base") + 1];
  if (!process.argv.includes("--base") || !base) throw new Error("Name the commit to compare with: --base HEAD^1");
  const changed = changedHistory(join(dirname(fileURLToPath(import.meta.url)), ".."), base);
  if (changed.length) {
    console.error(`Astra's records can't be edited or removed. Add a new one instead:\n${changed.map((file) => `  ✖ ${file}`).join("\n")}`);
    process.exitCode = 1;
  } else console.log("✓ No Astra record was edited or removed.");
  const late = lateTimes(join(dirname(fileURLToPath(import.meta.url)), ".."), base);
  if (late.length) {
    console.error(`These times are later than the commit that added them, or can't be read:\n${late.map((one) => `  ✖ ${one}`).join("\n")}`);
    process.exitCode = 1;
  }
  const stray = strayMarks(join(dirname(fileURLToPath(import.meta.url)), ".."), base);
  if (stray.length) {
    console.error(`These new marks name a claim that isn't in the register, or carry a code that isn't its own now. Add that reader's new mark, and never drop a \"Ben\":\n${stray.map((one) => `  ✖ ${one}`).join("\n")}`);
    process.exitCode = 1;
  }
}
