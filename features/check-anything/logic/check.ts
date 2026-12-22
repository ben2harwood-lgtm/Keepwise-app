import type { ScamAnalysisResult } from "../../../contracts/scam-analysis";
import { createRequestAnalyser } from "../../request-check/logic/analyse";
import type { RequestCheckRelease } from "../../request-check/ui/release";
import { presentMatches } from "../../request-check/ui/present-result";
import { isFirstPartyShortener } from "./brands";
import { checkLinksInText, type LinkResult } from "./links";
import { hasRiskContext, readStructure, SAFE_CALLBACK } from "./reader";
import { disguiseCount, mixedScriptWords, readAsWritten } from "./normalise";
import { meetingShare, negated, sentenceAround } from "./signals";
import { featuresFor } from "../model/features";
import { scoreFeatures, type ScamModel } from "../model/score";
import { broadPictureThreat, EVERYDAY_CODE, findSignals, SELF_SUBJECT, type Signal } from "./signals";

/**
 * "Check anything" for message text and links. Runs entirely in the caller's memory: no storage, no network,
 * no logging. Every outcome ends in the same independent check, because no result can say who sent a message.
 *
 * Verdicts, calm by design:
 *  - "check-first": the text asks for a code, money, changed bank details, remote access or details through a
 *    link, or a link or cue carries a warning sign. Copy: "Check this before you act".
 *  - "second-look": only softer cues (a shortened link, pressure, a parcel fee). Copy: "Worth a second look".
 *  - "nothing-matched": none of our checks matched. Copy never says genuine or safe.
 *  - "could-not-check": the text could not be checked (empty, too long, not English) and had no links.
 */
export type Verdict = "check-first" | "second-look" | "nothing-matched" | "could-not-check";

export interface RequestFinding {
  start: number;
  end: number;
  quote: string;
  explanations: string[];
}

export interface CheckOutcome {
  /** The message as it was read (look-alike letters, hidden characters and spacing tricks removed). The offsets below refer to it. */
  read: string;
  verdict: Verdict;
  requests: RequestFinding[];
  actions: string[];
  links: LinkResult[];
  signals: Signal[];
  /** Why the text part could not be checked, when it could not. */
  textIssue: string | null;
  coverage: "complete" | "partial" | "none";
  versions: { rules: string; guidance: string; engine: string };
}

export interface CheckOptions {
  today: string;
  /** "preview" accepts draft rules and guidance; the members' preview is labelled as such on screen. */
  mode: "published" | "preview";
  /** Set when the text was read from a screenshot on this device: low confidence never gives "nothing matched". */
  screenshot?: { confidence: number };
  /** Also run the structured reader (reader.ts): who is asking, for what, and with what pressure. */
  reader?: boolean;
  /** Set when the text is only the first part of a message (a share the app had to shorten). */
  partOfMessage?: boolean;
  /**
   * The trained scoring model. It can only raise a verdict: a high score makes "Check this before you act", a
   * middling one "Worth a second look". It never lowers what the rules found, and it is not used on text the
   * engine couldn't read.
   */
  model?: ScamModel;
}

/** Below this average reading confidence (0 to 100), a screenshot counts as only partly read. */
export const SCREENSHOT_MIN_CONFIDENCE = 60;

export function partlyReadScreenshot(text: string, confidence: number) {
  return confidence < SCREENSHOT_MIN_CONFIDENCE || text.trim().split(/\s+/).length < 4;
}

let counter = 0;

/**
 * Far past what the analyser reads (MAX_INPUT_CHARACTERS), so the text is never cleaned up or scanned for disguises:
 * the analyser turns it away as too long at once, and a huge paste can't freeze the page (Neon review, PR 312 finding 11).
 */
export const HARD_INPUT_CEILING = 32_000;

export function checkText(input: string, release: RequestCheckRelease, options: CheckOptions): CheckOutcome {
  const huge = typeof input === "string" && input.length > HARD_INPUT_CEILING;
  const text = huge ? input : readAsWritten(input);
  const analyse = createRequestAnalyser(release.rules, release.advice, options.mode === "preview" ? "development" : "published");
  const runId = `check-${++counter}`;
  const result: ScamAnalysisResult = analyse(text, { runId, today: options.today, language: "en" });
  // The preview shows draft guidance; the published mode shows only published, reviewed guidance.
  const shown: RequestCheckRelease = options.mode === "preview"
    ? { ...release, advice: { ...release.advice, blocks: release.advice.blocks.map((block) => ({ ...block, status: "published" })) } }
    : release;
  const presented = result.state === "requests-to-check" ? presentMatches(text, result, shown) : null;
  const linkCheck = typeof text === "string" && text.length <= 16_000 ? checkLinksInText(text) : { links: [], truncated: false };
  const links = linkCheck.links;
  const merged = typeof text === "string" && text.length <= 16_000
    ? mergeSignals(findSignals(text), options.reader ? readStructure(text) : [])
    : [];
  const publicOnly = govUkOnly(text, merged, linkCheck.links);
  let signals = weighBareMoneyAsk(text, publicOnly, linkCheck.links);
  // The money ask was the only thing in the message, and it was a plain one.
  const bareMoneyOnly = signals !== publicOnly;

  // The words are judged apart from any web addresses, so a link's Latin letters can't stand in for prose the
  // engine couldn't read (a message in another language with one neutral link is still "couldn't check").
  let proseFailed = false;
  let proseReason: string | undefined;
  if (links.length && result.state !== "could-not-analyse") {
    let prose = text;
    for (const link of links) prose = prose.slice(0, link.start) + " ".repeat(link.end - link.start) + prose.slice(link.end);
    const proseResult = analyse(prose, { runId: `${runId}-prose`, today: options.today, language: "en" });
    proseFailed = proseResult.state === "could-not-analyse" && proseResult.uncertaintyReasons[0] !== "insufficient-context";
    if (proseFailed) proseReason = proseResult.uncertaintyReasons[0];
  }
  const textFailed = proseFailed || result.state === "could-not-analyse" || (result.state === "requests-to-check" && !presented);
  // Text that is only links has no words to check, so the link checks are the whole check.
  const onlyLinks = result.uncertaintyReasons[0] === "insufficient-context" && links.length > 0;
  const incomplete = (textFailed && !onlyLinks) || linkCheck.truncated;
  // "I'll transfer the money tomorrow" is the writer acting, not asking.
  // A WiFi password or door code between family ("tell me your password for the wifi") is not a security code.
  const found = presented?.requests ?? [];
  const requests = found.filter((request) => !negated(text, request.start) && !SELF_SUBJECT.test(text.slice(Math.max(0, request.start - 30), request.start).replace(/[‘’ʼ]/g, "'"))
    && !new RegExp(EVERYDAY_CODE.source, "i").test(text.slice(Math.max(0, request.start - 10), request.end + 25))
    // "Share your screen in the meeting so we can see the slides" is a work call, not remote access.
    && !(/screen/i.test(text.slice(request.start, request.end)) && meetingShare(sentenceAround(text, request.start))));
  // A plain money ask was demoted; only the request-engine findings on that same money ask go with it.
  const demoted = bareMoneyOnly ? signals.find((signal) => signal.id === "asks-for-money") : undefined;
  const liveRequests = demoted ? requests.filter((r) => r.end <= demoted.start || r.start >= demoted.end) : requests;
  const warningFound = liveRequests.length > 0
    || links.some((link) => link.level === "warning")
    || signals.some((signal) => signal.level === "warning");
  // Two different softer cues together (say, an account threat and a reward) are how scams usually read.
  // A plain "please pay / reply / book" is ordinary on its own, so it never counts towards two cues.
  // "If this wasn't you, call the number on the back of your card immediately" is the genuine advice.
  const safeCallback = typeof text === "string" && SAFE_CALLBACK.test(text);
  const officialOnly = links.length > 0 && links.every((link) => link.level === "official" || (link.host && PUBLIC_SUFFIX.test(link.host)));
  const softKinds = new Set(signals
    .filter((signal) => signal.level === "check" && signal.id !== "asks-to-act" && !(signal.id === "asks-for-money" && BILL_NOTICE.test(text)) && !(safeCallback && signal.id === "payment-alert")
      && !(safeCallback && signal.id === "asks-to-click" && /^call\b/i.test(text.slice(signal.start, signal.end))))
    .filter((signal) => !(officialOnly && (signal.id === "pressure" || signal.id === "asks-to-log-in-or-pay-by-link")))
    .map((signal) => signal.id));
  // A bank's own "was this you? call us" notice is a second look (we can't check the number), not a warning on its own.
  if (!links.length && softKinds.has("asks-to-click") && [...softKinds].every((kind) => kind === "account-threat" || kind === "payment-alert" || kind === "asks-to-click")
    && signals.filter((signal) => signal.id === "asks-to-click").every((signal) => /^call\b/i.test(text.slice(signal.start, signal.end)))) softKinds.delete("asks-to-click");
  // The safety floor: a message that asks for anything (pay, click, call back, reply, sign in…), mentions a sum
  // or links to a site we can't vouch for is never "nothing matched". It is at most "worth a second look".
  // Text too long for the analyser is never read, so the floor doesn't scan it either (Codex review, 4e00113).
  const tooLong = result.uncertaintyReasons[0] === "input-too-long" || proseReason === "input-too-long";
  const floor = signals.length || tooLong ? null : askFloor(text);
  if (floor) signals = [...signals, floor];
  const softer = links.some((link) => link.level === "check" || link.level === "unknown") || signals.length > 0;
  // A chat link alone ("reply on wa.me/…") is a note, not a second cue.
  const combined = softKinds.size + (links.some((link) => link.level === "check" && !link.findings.every((finding) => finding === "chat-redirect")) ? 1 : 0) >= 2;

  let verdict: Verdict;
  // A failed or incomplete check never becomes "nothing matched" or "worth a second look": only a warning
  // found independently can override it.
  // A link whose address is cheap to hide (a shortened link that isn't the organisation's own, a throwaway ending) plus an
  // ask to act on it is the usual bait, so it is a warning, not a second look. Plain http, free hosting, another firm's
  // name and a chat link alone are everyday and don't count.
  const baitLink = links.some((link) => link.level === "check" && !isFirstPartyShortener(link.host)
    && link.findings.some((finding) => finding === "shortener" || finding === "cheap-domain-ending"));
  // A bare link (shortened or throwaway ending) with no ask stays a second look: school, clinic and church texts send them.
  const linkAsk = baitLink && (requests.length > 0 || baitAsked(text));
  const warning = warningFound || combined || linkAsk;
  if (warning) verdict = "check-first";
  else if (incomplete) verdict = "could-not-check";
  else if (softer) verdict = "second-look";
  else verdict = "nothing-matched";

  // The scoring model reads the whole message, for scams worded in ways no single rule catches.
  // The model reads words, so it needs words the engine read: not a link-only message (Codex review, 5ac8b95).
  const wordsRead = !textFailed;
  // A deliberate calm rule (a family streaming or WiFi password, a work screen share, the writer's own payment, the
  // genuine bank advice or callback) is a decision, not a gap: the model can't overrule it to a warning. It counts
  // only when every ask, sum and cue in the message is one of those, so an ordinary sentence can't shelter a
  // different request in the same message (Codex review rounds on 5ac8b95 and 1959d85).
  // Worked out only when the model would warn, and never for text the analyser rejected (Codex review, f334f5c).
  const calmRule = () => calmMessage(text, links, [...signals, ...requests].map((item) => item.start),
    found.filter((request) => !requests.includes(request)).map((request) => [request.start, request.end] as const));
  if (options.model && wordsRead && verdict !== "check-first" && typeof text === "string" && text.length <= 16_000) {
    const score = scoreFeatures(options.model, featuresFor(text, { signals, links, requests }));
    // A bare ask (only the floor, or a plain money ask the rules calmed), or nothing found at all, needs the higher bar.
    const bareAsk = bareMoneyOnly || (!links.length && !requests.length && signals.every((signal) => signal.id === "asks-to-act"));
    const nothingFound = !links.length && !requests.length && !signals.length;
    const bar = nothingFound ? options.model.thresholds.none : bareAsk ? options.model.thresholds.strict : options.model.thresholds.warn;
    const raise = score >= bar && !calmRule() ? "warning" : score >= options.model.thresholds.soft ? "check" : null;
    // Two independent leads: a second look that also has a cue of its own (not just a bare ask) and a score between the
    // second-look and warning bars reads like a scam, not like a stray ask.
    const allPublic = links.length > 0 && links.every((link) => link.host && PUBLIC_SUFFIX.test(link.host) && link.level !== "warning");
    const cueKinds = new Set(softKinds);
    if (bareMoneyOnly) cueKinds.delete("asks-for-money");
    if (allPublic) cueKinds.delete("asks-to-log-in-or-pay-by-link");
    const independentCue = cueKinds.size > 0 || links.some((link) => link.level === "check" && !isFirstPartyShortener(link.host)
      && link.findings.some((finding) => finding !== "user-hosted" && finding !== "not-encrypted"));
    const lifted = verdict === "second-look" && independentCue && Number.isFinite(options.model.thresholds.lift)
      && score >= options.model.thresholds.lift && !calmRule();
    if (lifted) {
      signals = [...signals, { id: "reads-like-scam", level: "warning", start: 0, end: 0 }];
      verdict = "check-first";
    } else if (raise) {
      signals = [...signals, { id: "reads-like-scam", level: raise, start: 0, end: 0 }];
      if (raise === "warning") verdict = "check-first";
      else if (verdict === "nothing-matched") verdict = "second-look";
    }
  }

  // Picture threats the shapes in imageThreat() don't name: a message already worth a warning or a second look that
  // names pictures or intimate content beside a threat or an audience gets the picture-threat cue, and a warning.
  if ((verdict === "check-first" || verdict === "second-look") && typeof text === "string" && text.length <= 16_000
    && !signals.some((signal) => signal.id === "image-threat") && broadPictureThreat(text)) {
    signals = [...signals, { id: "image-threat", level: "warning", start: 0, end: 0 }];
    verdict = "check-first";
  }

  // KW155: a screenshot read only in part never gives "nothing matched".
  const partlyRead = options.screenshot !== undefined && !(textFailed && !onlyLinks)
    && partlyReadScreenshot(text, options.screenshot.confidence);
  if (partlyRead && verdict === "nothing-matched") verdict = "could-not-check";
  // Part of a message is never "nothing matched": the rest may hold the ask.
  const cutShort = options.partOfMessage === true && verdict === "nothing-matched";
  if (cutShort) verdict = "could-not-check";

  // Look-alike, hidden or reversed characters are how messages slip past checks, so they are never passed over.
  const disguised = !huge && (disguiseCount(input) >= 3 || /\u202e/.test(input));
  let issue: string | null = null;
  if (disguised && verdict === "second-look") verdict = "check-first";
  else if (disguised && verdict === "nothing-matched") { verdict = mixedScriptWords(input) >= 2 ? "check-first" : "could-not-check"; issue = "disguised-text"; }
  return {
    read: text,
    verdict,
    requests,
    actions: presented?.actions ?? [],
    links,
    signals,
    textIssue: issue ? issue : textFailed && !onlyLinks ? (proseReason ?? result.uncertaintyReasons[0] ?? "analysis-failed")
      : linkCheck.truncated ? "too-many-links" : partlyRead ? "screenshot-partly-read" : cutShort || options.partOfMessage ? "shared-text-cut" : null,
    coverage: incomplete ? (links.length ? "partial" : "none") : partlyRead || (!onlyLinks && result.coverage !== "complete") ? "partial" : "complete",
    versions: { rules: result.ruleVersion, guidance: result.contentVersion, engine: result.engineVersion },
  };
}

/** One signal per id, keeping the stronger level and the phrase-level wording where both found it. */
function mergeSignals(rules: Signal[], structured: Signal[]): Signal[] {
  const byId = new Map<string, Signal>();
  for (const signal of [...rules, ...structured]) {
    const seen = byId.get(signal.id);
    if (!seen) byId.set(signal.id, signal);
    else if (seen.level === "check" && signal.level === "warning") byId.set(signal.id, { ...seen, level: "warning" });
  }
  return [...byId.values()].sort((a, b) => a.start - b.start);
}

/**
 * "Can you transfer £20 for the pizza?" from a friend is a normal ask: with nothing else in the message (no
 * claimed sender, no pressure, no other cue or risky link) a money ask is worth a second look, not a warning.
 */
const BILL_NOTICE = /\b(?:is|are|was|will be|has been|have been) (?:due|taken|collected|paid|debited|charged)\b|\bdirect debit\b|\bminimum payment\b|\busual (?:login|log-in|link|account|app|sign-?in)\b|\bis now open\b/i;
// "Payment of £1,200 required" is a demand too, with no verb (Neon review, PR 312).
const ACTIVE_MONEY_ASK = /^(?:please\s+)?(?:pay|send|transfer|wire|move|deposit|bank transfer)\b|^(?:payment|balance|amount|sum) of\b/i;
const TRANSFER_ASK = /^(?:please\s+)?(?:send|transfer|wire|move|deposit|bank transfer)\b/i;
const FAILED_PAYMENT = /\b(?:direct debit|payment|instalment)\b[^.!?\n]{0,25}\b(?:failed|bounced|declined|unsuccessful|was returned|was rejected|was cancell?ed|did not go through|didn'?t go through|could not be (?:taken|collected|processed)|couldn'?t be (?:taken|collected|processed))\b|\b(?:could not|couldn'?t|unable to|were unable to) (?:take|collect|process)\b[^.!?\n]{0,25}\b(?:direct debit|payment|instalment)\b|\b(?:failed|missed|unpaid|returned|bounced|cancell?ed) (?:direct debit|payment|instalment)\b/i;
const CHANGED_PAYEE = /\b(?:new|changed|updated) (?:bank|account|payee|details|sort code)\b|\bpay(?:ing)? (?:into|to) (?:this|the following|our new)\b/i;
const BUSINESS_PAYMENT = /\b(?:payee|invoice|supplier|account number|sort code|bank details|new account|new details)\b|\b(?:pay|transfer|send)\b[^.!?\n]{0,30}\b(?:here|below|via (?:this|the) link)\b/i;

const LARGE_SUM = /(?:[£$€]\s?(?:[1-9]\d{2,}|\d{1,3},\d{3})|\b(?:[1-9]\d{2,}|\d{1,3},\d{3})\s?(?:pounds|quid)\b|\b(?:hundred|grand|thousand)\b(?! (?:times|years|people|miles))|\b\d+\s?(?:k|grand)\b|\bto (?:this|that|a|a new|another|an?(?: other)?|his|her|their|my (?:friend|mate|cousin|landlord|flatmate)'?s?) (?:new |other |safe |different )?(?:bank )?account\b)/i;
function weighBareMoneyAsk(text: string, signals: Signal[], links: LinkResult[]): Signal[] {
  if (!signals.length) return signals;
  const money = signals.find((signal) => signal.id === "asks-for-money" && signal.level === "warning");
  if (!money) return signals;
  const others = signals.filter((signal) => signal !== money && signal.id !== "asks-to-act");
  const strongOthers = others.filter((signal) => signal.level === "warning");
  // "Your payment of £25 is due on 5 Jan", "£31.60 will be taken by Direct Debit": a notice of a payment already arranged, not an ask.
  // Only a notice: a failed payment or a payee anywhere in the message, an outright send or transfer of any sum, or
  // "pay £1,200 now" beside "council tax is due" is still a demand (Neon reviews of PR 312, finding 5 both rounds).
  const span = text.slice(money.start, money.end);
  const activeDemand = FAILED_PAYMENT.test(text) || BUSINESS_PAYMENT.test(text) || TRANSFER_ASK.test(span)
    || (ACTIVE_MONEY_ASK.test(span) && LARGE_SUM.test(text));
  if (!strongOthers.length && !activeDemand && BILL_NOTICE.test(text) && !CHANGED_PAYEE.test(text) && !links.some((link) => link.level === "warning" || link.level === "check")) {
    return signals.map((signal) => (signal === money ? { ...signal, level: "check" } : signal));
  }
  if (others.length || links.some((link) => link.level === "warning" || link.level === "check") || hasRiskContext(text)) return signals;
  // Payees, invoices and "pay it here" are business payments, where changed details do the damage.
  if (BUSINESS_PAYMENT.test(text)) return signals;
  // "We could not collect your Direct Debit. Please pay £85": a failed payment and an ask is the usual lure.
  if (FAILED_PAYMENT.test(text)) return signals;
  // "Send six hundred over" or "£600" is not the pizza money: large sums stay a warning on their own.
  if (LARGE_SUM.test(text)) return signals;
  return signals.map((signal) => (signal === money ? { ...signal, level: "check" } : signal));
}

/**
 * Only public bodies can register gov.uk, nhs.uk and police.uk addresses. "Renew online at kirklees.gov.uk"
 * is worth a second look, not a warning, when every place the message gives is one of those.
 */
const PUBLIC_SUFFIX = /(?:^|\.)(?:gov\.uk|nhs\.uk|police\.uk|parliament\.uk|mod\.uk|sch\.uk)$/i;
const ERRAND_ASK = /^book\b/i;
function govUkOnly(text: string, signals: Signal[], links: LinkResult[]): Signal[] {
  // "Log in to your account to top up" with no link given points at no place we can judge, so it is a note, not a warning.
  if (!links.length) return signals.map((signal) => (signal.id === "asks-to-log-in-or-pay-by-link" && signal.level === "warning" ? { ...signal, level: "check" } : signal));
  const vouched = (link: LinkResult) => Boolean(link.host && (PUBLIC_SUFFIX.test(link.host) || link.level === "official") && link.level !== "warning" && link.level !== "check");
  // Only addresses we can vouch for calm a log-in or payment ask: an unknown site with nothing odd in its name is
  // still a site we can't judge, so "Log in at uk-portal24.co.uk" stays a warning (Neon review, PR 312 finding 1).
  // "Book online at specsavers.co.uk" is an errand, not a log-in or payment, so a plain unknown site calms that one.
  // Renewing, applying and paying "as usual" are what copycat sites ask for, so an unknown site never calms them
  // (Neon re-confirm, PR 312 finding 4).
  if (!links.every(vouched)) {
    if (!links.every((link) => vouched(link) || (link.host && link.level === "unknown" && !link.findings.length))) return signals;
    return signals.map((signal) => (signal.id === "asks-to-log-in-or-pay-by-link" && ERRAND_ASK.test(text.slice(signal.start, signal.end)) ? { ...signal, level: "check" } : signal));
  }
  // Pressure that only scams use ("stay on the line while you walk to the cashpoint") is never calmed by a real link.
  return signals.map((signal) => (signal.id === "asks-to-log-in-or-pay-by-link" ? { ...signal, level: "check" } : signal));
}

// Asks in everyday words, any sum, and a code someone was sent ("the number they sent your phone"): a request for a
// one-time code is never "nothing matched", however it is worded.
const FLOOR_ASK = /\b(?:pay|send|transfer|click|tap|press|call|(?:ring|phone|text) (?:us|me|back|this|the|on|now)|reply|respond|install|download|log ?in|sign ?in|verify|confirm|update|enter|share|scan|follow|visit|open|book|claim|collect|activate|re-?activate|unlock|approve|accept|forward|(?:can|could|may) (?:i|we) (?:have|get|grab|borrow)|(?:give|tell|read|pass|send) (?:me|us) (?:the|your|that|those) (?:code|pin|digits|number|passcode)|what(?:'s| is| are) your (?:code|pin|digits|passcode))\b|[£$€]\s?\d|\b(?:code|pin|passcode|otp|digits|(?:verification|security|confirmation|access|one-?time) (?:number|code))s? (?:that |which )?(?:they|we|it|you|u|i)?\s?(?:(?:just|have|has|'ve|already|only) ?)*(?:sent|texted|got|received|get)\b/gi;

// An ask to act on a link, in link-lure wording. Bare nouns and everyday verbs ("update", "open", "visit", "call") are left out.
const LINK_BAIT_ASK = /\b(?:click|tap|press|claim|verify|log ?in|sign ?in|unlock|restore|re-?book|re-?schedule|renew|activate|re-?activate|redeem|pay|(?:confirm|update|review) your|scan|follow the link|track (?:your |my |the )?(?:parcel|package|order|delivery)|(?:parcel|delivery|redelivery|customs) fee|redeliver\w*)\b/gi;
// "nothing to pay", "you needn't pay", "no need to click": the message is saying there is nothing to do.
const NO_ASK = /\b(?:nothing|no need|not|never|without|\w+n't)\b[^.!?,;:\n]{0,18}$/i;
function baitAsked(input: string): boolean {
  const text = input.replace(/[\u2018\u2019\u02bc]/g, "'");
  for (const match of text.matchAll(LINK_BAIT_ASK)) {
    if (!NO_ASK.test(text.slice(Math.max(0, match.index - 30), match.index))) return true;
  }
  return false;
}
const CODE_REQUEST = /^(?:(?:can|could|may) |(?:give|tell|read|pass|send) (?:me|us) |what|code|pin|passcode|otp|digits|verification|security|confirmation|access|one-?time)/i;

/** The first ask or sum in the text that isn't the writer's own action or a prohibition, as a soft signal. */
/**
 * "I'm sending the £20 tonight", "I can pay my share, just let me know": every ask or sum sits in a sentence the
 * writer starts about themselves ("I", "we") with no "you" in it, or is one the floor already skips.
 */
/** "Your bank will never ask you to move money": a warning about scams, not one. */
const SCAM_ADVICE = /\b(?:will|would|do(?:es)?|shall) (?:never|not) (?:ask|call|text|email|message|contact)\b|\bnever (?:asks?|calls?|texts?) (?:you )?(?:to|for)\b/i;
/**
 * True when every ask, sum and cue in the message sits somewhere calm: a request the rules set aside, a family
 * WiFi or streaming password, the genuine "call the number on the back of your card", scam advice ("we will never
 * ask for your password", and the "if someone does, hang up and call 159" after it), or the writer's own payment
 * ("I'm sending the £20 tonight"). A risky link, or any one ask elsewhere ("type your bank login"), ends it.
 */
// Typing or giving over a login, code or card details is never calmed by a callback line in the same sentence.
const HANDS_OVER = /\b(?:type|enter|give|tell|send|share|confirm|provide|input|fill in)\b[^.!?\n]{0,40}\b(?:login|log-in|password|passcode|pin|code|card|details|account number|sort code|memorable)\b/i;

// An everyday code (WiFi, door, postcode) calms only the ask that is about it: the ask sits right next to the code, with
// no login, card or account words between them. A later "and your postcode" never calms an earlier bank-login ask
// (Codex review, edbd644).
const RISKY_SPAN = /\b(?:log-?in|sign-?in|password|passcode|pin|card|bank|account|sort code|memorable|security|verification|otp)\b/i;
function everydayNear(text: string, sentence: string, at: number): boolean {
  const base = text.lastIndexOf(sentence, at);
  const local = at - (base < 0 ? 0 : base);
  for (const match of sentence.matchAll(new RegExp(EVERYDAY_CODE.source, "gi"))) {
    const from = match.index ?? 0;
    const to = from + match[0].length;
    const span = from >= local ? sentence.slice(local, from) : sentence.slice(to, local);
    if ((from >= local ? from - local <= 45 : local - to <= 25) && !RISKY_SPAN.test(span)) return true;
  }
  return false;
}

function calmMessage(input: string, links: LinkResult[], found: number[], filtered: (readonly [number, number])[]): boolean {
  if (links.some((link) => link.level === "warning" || link.level === "check")) return false;
  const text = input.replace(/[‘’ʼ]/g, "'");
  const places = [...[...text.matchAll(FLOOR_ASK)].map((match) => match.index ?? 0), ...found, ...filtered.map(([start]) => start)];
  const advice = !links.length && SCAM_ADVICE.test(text);
  return places.length > 0 && places.every((at) => {
    const sentence = sentenceAround(text, at);
    return filtered.some(([start, end]) => at >= start && at < end)
      || (!links.length && everydayNear(text, sentence, at))
      || (SAFE_CALLBACK.test(sentence) && !HANDS_OVER.test(sentence))
      || (advice && (SCAM_ADVICE.test(sentence) || /^\W*if (?:someone|anyone|they|it|you get|you're|you are)\b/i.test(sentence)))
      || skippedAsk(text, at) || (WRITER_PAYS.test(sentence) && !/\b(?:you|your|yours|u|ur)\b/i.test(sentence));
  });
}

const WRITER_PAYS = /^\W*(?:i|we)(?:'m|'ll|'ve| am| will| can| have| just| already)* (?:send(?:ing)?|sent|pay(?:ing)?|paid|transfer(?:ring|red)?|put(?:ting)?)\b/i;

function skippedAsk(text: string, start: number): boolean {
  // Only the same sentence counts ("i do. send the voucher" is not the writer sending), and only a prohibition a
  // few words before the ask ("don't ring the family group, they'll all start, need u to pay" is still an ask).
  const before = text.slice(Math.max(0, start - 40, text.slice(0, start).search(/[^.!?\n]*$/)), start);
  const near = before.split(/\s+/).slice(-6).join(" ");
  return (negated(text, start) && /\b(?:never|don't|do not|won't|will not|shouldn't|should not|must not|not)\b/i.test(near))
    || SELF_SUBJECT.test(before) || SELF_SUBJECT.test(before.replace(/\S+\s*$/, ""))
    || /\b(?:i|we) (?:paid|sent|transferred|have paid|'ve paid|'ve sent)\b[^.!?\n]*$/i.test(before);
}

function askFloor(input: string): Signal | null {
  const text = input.replace(/[‘’ʼ]/g, "'");
  for (const match of text.matchAll(FLOOR_ASK)) {
    const start = match.index ?? 0;
    // "I'll transfer £20 tonight", "I paid £45": the writer's own action, a word or two before the ask or sum.
    if (skippedAsk(text, start)) continue;
    // "Can I have the WiFi code?", "What's your code for the front door?": an ordinary code, not one someone was sent.
    // Only the code-request wordings are set aside, not a plain "send" or "pay" in the same sentence.
    // A code someone else sent ("the code you just received") is never everyday, even next to the WiFi code (Codex
    // review, d6e8d99).
    const received = /(?:sent|texted|got|received|get)$/i.test(match[0]) && !/\b(?:i|we) ?(?:(?:just|have|has|'ve|already|only) ?)*\w+$/i.test(match[0]);
    if (!received && CODE_REQUEST.test(match[0]) && new RegExp(EVERYDAY_CODE.source, "i").test(sentenceAround(text, start))) continue;
    return { id: "asks-to-act", level: "check", start, end: start + match[0].length };
  }
  return null;
}
