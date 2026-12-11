/**
 * The structured reader: a second, independent way of reading a message. Instead of matching set phrases it
 * asks three questions of each sentence, in any word order:
 *   1. What is being asked for?  (money, a code, details, access to a device, a sign-in, a call)
 *   2. Who says they are asking? (family on a new phone, an organisation, a stranger)
 *   3. What makes it hard to stop and check? (hurry, threat, reward, secrecy, a sad story, an odd way to pay)
 * An ask with any of 2 or 3 behind it is a warning; an ask or a single cue alone is worth a second look.
 * Everything runs on this device on the text alone. Nothing is stored or sent.
 */
import { EVERYDAY_CODE, meetingShare, negated, ON_OWN_SCREEN, type Signal, type SignalId, type SignalLevel } from "./signals";

type AskKind = "money" | "code" | "details" | "access" | "sign-in" | "contact" | "favour" | "act";
type ContextKind = "new-phone" | "hurry" | "threat" | "reward" | "secrecy" | "story" | "odd-route" | "family" | "organisation" | "stranger";

const words = (list: string) => new RegExp(String.raw`\b(?:${list})\b`, "i");

// Someone is asking the reader to do something.
const REQUEST = words(String.raw`must|have to|need to|required to|by (?:tonight|tomorrow|midnight|[a-z]+day)|before (?:midnight|tonight|[a-z]+day|\d+(?:am|pm)?)|if you (?:send|pay|transfer|let me|give)|let me|costs £|fee is|charge is|refundable|can you|could you|can u|could u|would you|will you|please|pls|plz|kindly|need you to|i need|we need|we'?ll need|i'?ll need|you need to|you must|you'?ll need|just|is required|is needed|are required|is payable|is due|due before|must be|to (?:receive|claim|release|restore|lift|keep|continue|accept|process|proceed|avoid|stop|unlock|arrange|confirm|secure|transfer|get|reactivate|unblock|cancel|dispute|start|find out|catch|clean)|unless|if not|if this wasn'?t you|if you did not|if you didn'?t|any chance|need £|need to pay|must be paid|can pay it|start with|reply|i'?ll tell you|failure to pay|is outstanding|outstanding|unless you|if you (?:want|wish)|want in|interested|so (?:we|i) can|so the money|in order to|help (?:me|us)|favour|minimum is|all that'?s needed|lend me|send me|give me|tell us|let us`);
const IMPERATIVE_START = /^(?:pay|send|transfer|confirm|verify|reconfirm|update|enter|re-?enter|provide|give|tell|read|click|tap|sign|log|complete|call|ring|press|contact|message|reply|install|download|appeal|lock|secure|settle|clear|order|apply|claim|book|choose|get|take|withdraw|move|open|follow|visit|share|forward|text|submit|keep|rebook|avoid|order|speak|message|lock|update|appeal|change|renew|top|checkout|review|act|invest|book|pop|stick)\b/i;

const ASKS: { kind: AskKind; verb: RegExp; object: RegExp }[] = [
  {
    kind: "money",
    verb: words(String.raw`owe|owed|clear(?:ed)?|settled|pay|paying|payable|paid|send|sending|transfer|wire|lend|loan|put|sort|move|make (?:a|this|the) [a-z' ]{0,20}payment|need|needs|needed|required|outstanding|costs|start with|as little as|minimum|get [a-z£\d ]{0,12} over|cover|help (?:me |us )?(?:out )?with|settle|clear|deposit|invest|refund|contribution|top ?up|withdraw|taking out|take out|western union|moneygram`),
    object: /[£$€]\s?\d|\b(?:\d+ ?(?:pounds|quid|grand|k)\b|money|cash|fees?|rent|deposit|payment|cost|charge|amount|sum|savings|funds|tenner|fiver|bill|invoice|balance|penalty|minimum|contribution|duty|clearance|postage|shipping)\b/i,
  },
  {
    kind: "code",
    verb: words(String.raw`read|tell|send|forward|give|share|text|repeat|pass|say|confirm|enter|type|pop|stick|what'?s|what is`),
    object: words(String.raw`long number on your card|numbers? (?:in|from) the (?:text|message|sms)|(?:\d|four|six|eight) numbers|session (?:number|code|id)|code|passcode|pin|otp|verification (?:number|code)|number (?:i|we)(?:'ve| have)? (?:just )?(?:text|sent|send)|number we(?:'ve| have)? just texted|digits`),
  },
  {
    kind: "details",
    verb: words(String.raw`entering|providing|confirming|confirm|reconfirm|verify|re-?verify|provide|give|tell|send|enter|re-?enter|update|take|share|need|with|submit|fill in|complete|text|reply with`),
    object: words(String.raw`details|information|info|identity|ownership|card(?:'s)? (?:long )?number|long number|card used|card|bank|bank account|account details|passport|password|log-?in|username|full name|(?:home |full |postal )address|your address and|date of birth|sort code|requested information|policy number|account number|claim`),
  },
  {
    kind: "access",
    verb: words(String.raw`put|install|download|connect|remote|access|screen ?share|share (?:your|the) screen|log onto|log on to|log into|let me (?:log|get|go) (?:on|in)|take control|give (?:me|us) control|control of your|switch on|follow my instructions|go to the website`),
    object: words(String.raw`(?:app|software|program|tool) (?:i|we)(?:'ve| have)? (?:just )?(?:send|sent|text|texted|give|gave|tell|told|email|emailed)|(?:app|software|program|tool)[^.!?]{0,40}so (?:we|i) can (?:check|access|see|fix|connect|look|help)|security app|support app|anydesk|teamviewer|zoho assist|splashtop|quick ?support|pc|computer|laptop|device|screen|remotely|remote|it to clean|i give you|instructions|machine|router|ipad|iphone|macbook|mac|tablet`),
  },
  {
    kind: "sign-in",
    verb: words(String.raw`sign in|signing in|sign up|log in|logging in|login|click|tap|visit|go to|follow|complete|appeal|re-?verify|verification centre|new staff page|below|rebook|reply|settle it|keep|restore|accept|receive|submit|confirm`),
    object: /\b(?:link|below|here|page|centre|center|site|website|portal|email and password|within|button|now|to stop this|to keep it)\b|\b[a-z0-9-]+\.(?:com|net|org|info|uk|io|app|xyz|top|online|site)\b/i,
  },
  {
    kind: "contact",
    verb: words(String.raw`call|ring|phone|press \d|speak to|contact|message|whatsapp|keep your (?:phone|line) free|get in touch|will call you|will be in touch|reply|text back`),
    object: /\b(?:agent|team|officer|me back|us|this number|on whatsapp|telegram|line|advisor|adviser|technician|shortly|here|back|on here|to get started|to start|to find out)\b|\d{3,}/i,
  },
  {
    kind: "favour",
    verb: words(String.raw`help|favour|help me out|have you got a sec|need your help|do something for me`),
    object: /\S/,
  },
  {
    kind: "act",
    verb: words(String.raw`apply|pay|renew|top up|sign|confirm|book|log in|complete|reply|replying|checkout|review|tap|click|call|email|fill in|return`),
    object: /\S/,
  },
];

const CONTEXT: { kind: ContextKind; pattern: RegExp }[] = [
  { kind: "hurry", pattern: words(String.raw`urgent(?:ly)?|right away|straight away|immediately|asap|right now|before midnight|within \d+ ?(?:hours?|minutes?|days?)|in \d+ ?(?:hours?|minutes?)|in (?:an|one) hour|before (?:they|it|spaces|places)|in the next (?:few )?(?:\d+ )?(?:minutes?|hours?)|next few minutes|act fast|places close|offer ends|final (?:notice|warning|reminder|demand)|last chance|deadline|spaces are limited`) },
  { kind: "threat", pattern: words(String.raw`suspend(?:ed)?|restrict(?:ed|ion)?|limited|block(?:ed)?|frozen|freeze|(?:will be|has been|have been|been) cancell?ed|delet(?:e|ed)|revoked?|legal|proceedings|penalt(?:y|ies)|arrest(?:ed)?|warrant|court|on hold|lose|losing|lost|unpaid|outstanding|overdue|fraud|fraudulent|disconnection|seized|cutting off|cut off|expires?|expired|revoked|shut down|at risk|will attend|flagged|removed|will be lost|court summons|unusual activity|new device|hacked|compromised|infringement|exceeded|declined|didn'?t go through|problem with|used by a gang|gang|signed into|blocked a transaction`) },
  { kind: "reward", pattern: new RegExp(String.raw`£\s?\d[\d,]{3,} of bitcoin|\b(?:` + String.raw`won|winner|prize|earn|earning|you'?ll (?:see|get|make|have|earn) £|million|release (?:the|your) funds|owed|entitled|refund|rebate|overcharged|free|award|voucher|pre-?approved|tripled|doubled|inheritance|estate|keep £\s?\d+|you can keep|top-up|grant|bonus|guaranteed|% a year|loyalty price|dormant|interest|(?:high|guaranteed|huge) returns|profit|make a lot|pays daily|signals|opportunity|nominated`+ String.raw`)\b`, "i") },
  { kind: "secrecy", pattern: words(String.raw`between us|don'?t tell|do not tell|not to mum|not to dad|not mum|sensitive matter|confidential|keep (?:your )?(?:phone )?line free|don'?t speak to anyone|do not speak to anyone|embarrassed to tell|keep (?:this|it) quiet`) },
  { kind: "story", pattern: words(String.raw`accident|stuck|stranded|stolen|trouble|embarrass(?:ed|ing)|abroad|wallet was stolen|lost my (?:purse|wallet|card)|card'?s been blocked|short this month|i'?m short|owe my|serving in|oil rig|can'?t access my money|leave papers|working abroad|moving abroad|can'?t meet|can'?t show you round|long story|bit awkward|awkward|crashed|in a jam|so sorry|playing up`) },
  { kind: "odd-route", pattern: words(String.raw`gift ?cards?|itunes|vouchers? as payment|in [a-z]+ vouchers|bitcoin|btc|crypto|usdt|wallet|western union|moneygram|flatmate'?s account|friend'?s account|mate'?s account|cousin|send it on|forward it on|pass it on|my broker|courier will|courier|officer who'?ll call round|hand(?:ing)? it to|personal account|whatsapp|telegram`) },
  { kind: "family", pattern: words(String.raw`mum|mam|mom|dad|nan|gran|grandma|grandad|auntie|uncle|son|daughter|sister|brother|bro|sis|it'?s me`) },
  { kind: "new-phone", pattern: words(String.raw`new phone|new mobile|new number|changed numbers|on [a-z]+'?s phone|ignore the number|using [a-z]+'?s phone|temporary (?:one|phone)|mates phone|mate'?s phone`) },
  { kind: "organisation", pattern: words(String.raw`bank|banking|hmrc|dvla|dwp|council|police|officer|unit|nhs|hospital|amazon|paypal|apple|netflix|sky|bt|royal mail|evri|dpd|dhl|tv licensing|post office|booking\.com|instagram|uber|british gas|water company|exchange|lottery|department|team|hr|payroll|it department|security|customer|valued customer|delivery|parcel company|microsoft|ticketmaster|customs|advisers|provider|o2|ee|vodafone|hsbc|lloyds|barclays|natwest|santander|halifax|nationwide`) },
  { kind: "stranger", pattern: words(String.raw`i'?m (?:a|an|from|with|captain|calling)|hello dear|hello love|hey love|fallen in love|thinking about you|hey stranger|fan of yours|saw your profile|got your number|came up as a match|work-from-home|data entry|lawyer|we'?re a|agency|my uncle|this is [a-z]+ from|[a-z]+ here from`) },
];

// Words that mean the message is telling, not asking: receipts, confirmations, reminders that need no action.
const ALREADY_DONE = words(String.raw`was successful|has been processed|has been set up|was received|were received|no action needed|you don'?t need to do anything|has been dispatched|is on its way|has been updated|was updated successfully`);

// A full stop inside "£1.50" or "example.com" doesn't end a sentence.
// Things the writer says they are doing themselves ("I've just paid my half", "I'm sending the £15 now").
// Not inside a question ("Can I send £500 to your account…?") and not a courier being sent to you.
const SELF_ACTION = /\b(?<!(?:can|could|shall|may) )(?:i|we)(?:'ve|'m|'ll|'d| have| am| will| can| could| would| just| already| also)*\s+(?:just |already |also )?(?:transfer(?:red|ring)?|pay(?:ing)?|paid|send(?:ing)?|sent|put(?:ting)?|cover(?:ed|ing)?|refund(?:ed|ing)?|enter(?:ed|ing)?|do(?:ing)?)\b(?! (?:a |the )?courier)/gi;

// A full stop inside "£1.50" or "example.com" doesn't end a sentence.
const SENTENCE = /(?:[^.!?\n]|[.!?](?=[^\s.!?]))+[.!?\n]*/g;

// What makes an amount owed: a sum of money or a debt word. Used to read "clear it" one sentence on.
const OWED = /[£$€]\s?\d|\b\d+ ?(?:pounds|quid)\b|\b(?:unpaid|outstanding|overdue|penalty|debt|arrears|fee|charge|fine of)\b/i;
const FOLLOW_UP = /\b(?:clear|pay|paid|settle|send|transfer|wire|cover|sort)(?:ed)? (?:it|this|that|them|the amount)\b|\bthe amount\b|\bpay (?:now|immediately|today|online|here|by|using|via|at)\b/i;
// A known number is the right way to call back, not a warning sign.
// A channel the person reaches by themselves. "Our official website" is the sender's own claim, so it doesn't count
// (Codex review, 67fed3a).
export const SAFE_CALLBACK = /\bnumber on (?:the back of )?your (?:bank |debit |credit )?card\b|\bnumber (?:you|you'?ve) (?:already )?(?:know|trust|have)\b|\b(?:the|your|their|its|[a-z]+'s) (?:own )?official (?:app|website|number)\b/i;

const GIVEN_PLACE = /\b(?:link|below|here|button)\b|\b[a-z0-9-]+\.(?:com|net|org|info|uk|io|app|xyz|top|online|site)\b|https?:/i;

const NEGATION_WORD = /\b(?:never|don't|do not|won't|will not|must not|should not|not)\b/i;
const RECEIVED = /\b(?:received|refunded|credited|paid (?:in|out|to you)|has been paid|was paid)\b/i;
const WIFI = EVERYDAY_CODE;
const maskWifi = (text: string) => text.replace(WIFI, (m) => " ".repeat(m.length));
const NOT_A_PROHIBITION = /\b(?:never mind|don't worry|do not worry|not to worry|no worries|no problem|don't panic|do not panic|not long|not much)\b/gi;

/** The text from a verb to the end of its clause. */
function clauseFrom(sentence: string, at: number): string {
  const rest = sentence.slice(at);
  const stop = rest.search(/[,;:]|\b(?:but|however)\b/i);
  return stop > 0 ? rest.slice(0, stop) : rest;
}

// "Put my laptop on charge" or "log into your laptop for the meeting" are everyday; an access ask needs
// an app to put on, or someone else asking to get on. "What's the code?" needs a security code.
export const MEETING = /\b(?:meeting|zoom|teams|class|slides|presentation|lesson|webinar|google meet)\b/i;
const APP_NOUN = /\b(?:app|software|program|tool|anydesk|teamviewer|zoho assist|splashtop)\b/i;
const SOMEONE_ELSE = /\b(?:let|allow) (?:me|us|him|her|them|our [a-z]+|the [a-z]+)\b|\bso (?:i|we|he|she|they|(?:our|the|an?) [a-z]+) can\b|\b(?:i|we) (?:need|have) to (?:get|log|connect)\b/i;
const SECURITY_CODE = /(?:\d|four|six|eight)[- ]digit|\b(?:verification|security|one[- ]time|otp|login|log-in|sign-in|sent|texted|came through|just come|just got|bank|banking)\b/i;

function verbFits(kind: AskKind, verb: string, sentence: string): boolean {
  const v = verb.toLowerCase();
  if (kind === "access") {
    if (v === "put") return APP_NOUN.test(sentence) && (SOMEONE_ELSE.test(sentence) || /\b(?:security|support|protection|remote) app\b/i.test(sentence));
    if (v.startsWith("log")) return SOMEONE_ELSE.test(sentence);
    // "Share your screen in the meeting" is everyday; screen sharing needs someone else to be watching.
    if (v.includes("screen")) return (/\bwith (?:me|us|him|her|them|our)\b/i.test(sentence) || SOMEONE_ELSE.test(sentence)) && !meetingShare(sentence);
  }
  if (kind === "code" && v.startsWith("what")) return SECURITY_CODE.test(sentence);
  if (kind === "code" && (v === "enter" || v === "type")) return !ON_OWN_SCREEN.test(sentence);
  return true;
}

interface Ask { kind: AskKind; start: number; end: number }

function findAsks(text: string): Ask[] {
  const found: Ask[] = [];
  let previous = "";
  for (const match of text.matchAll(SENTENCE)) {
    const raw = match[0];
    const lead = raw.length - raw.trimStart().length;
    const sentence = raw.trim();
    const start = (match.index ?? 0) + lead;
    const before = previous;
    // An amount the writer paid or a receipt ("Payment of £45 was received") is not owed to anyone.
    previous = ALREADY_DONE.test(sentence) || SELF_ACTION.test(sentence) || RECEIVED.test(sentence) ? "" : sentence;
    SELF_ACTION.lastIndex = 0;
    if (!sentence || ALREADY_DONE.test(sentence)) continue;
    const asking = REQUEST.test(sentence) || IMPERATIVE_START.test(sentence) || /\?\s*$/.test(sentence);
    if (!asking) continue;
    const asked = sentence.replace(SELF_ACTION, (m) => " ".repeat(m.length));
    const inSentence = new Set<AskKind>();
    for (const ask of ASKS) {
      if ((ask.kind === "act" || ask.kind === "favour") && inSentence.size) continue; // a named ask explains it better
      // "Please do not share this code": a prohibition in the same clause governs the ask. Every verb is
      // tried, so "Don't tell anyone, just send me the code" still finds the second, real ask; and where the
      // sentence has a prohibition, the object must follow the free verb in its own clause.
      // Reassurance ("don't worry", "never mind") is not a prohibition.
      const hasProhibition = NEGATION_WORD.test(asked.replace(NOT_A_PROHIBITION, " "));
      if (ask.kind === "contact" && SAFE_CALLBACK.test(asked)) continue;
      // "Send me the WiFi password and the code that just came through": the WiFi password is fine, the code isn't.
      const own = ask.kind === "code" || ask.kind === "details" ? maskWifi(asked) : asked;
      // The access object may name "the app I sent you", which the self-action filter blanks out.
      const objectSource = ask.kind === "access" ? sentence : own;
      let object = false;
      let scope = own;
      for (const verb of own.matchAll(new RegExp(ask.verb.source, "gi"))) {
        const at = verb.index ?? 0;
        if (negated(own, at)) continue;
        if (!verbFits(ask.kind, verb[0], sentence)) continue;
        scope = hasProhibition ? clauseFrom(own, at) : own;
        const objectText = hasProhibition ? clauseFrom(objectSource, at) : objectSource;
        if (ask.object.test(objectText) || (ask.kind === "money" && OWED.test(before) && FOLLOW_UP.test(scope))) {
          object = true;
          break;
        }
      }
      if (!object) continue;
      inSentence.add(ask.kind);
      if (!found.some((f) => f.kind === ask.kind)) found.push({ kind: ask.kind, start, end: start + sentence.length });
    }
  }
  return found;
}

const ASK_SIGNAL: Record<AskKind, SignalId> = {
  money: "asks-for-money",
  code: "asks-for-code",
  details: "asks-for-details",
  access: "remote-access",
  "sign-in": "asks-to-log-in-or-pay-by-link",
  contact: "asks-to-click",
  favour: "asks-for-a-favour",
  act: "asks-to-act",
};

const CONTEXT_SIGNAL: Partial<Record<ContextKind, SignalId>> = {
  hurry: "pressure",
  threat: "account-threat",
  reward: "too-good-to-be-true",
  secrecy: "secrecy",
  story: "sad-story",
  "odd-route": "odd-payment-route",
};

/** Asks that are never a normal thing to do for someone who got in touch with you. */
const ALWAYS_WARN: AskKind[] = ["code", "access"];

const CONTEXTS = CONTEXT.map(({ kind, pattern }) => ({ kind, pattern: new RegExp(pattern.source, "gi") }));
const PRESSURE: ContextKind[] = ["hurry", "threat", "reward", "secrecy", "story", "odd-route"];

const ROUTINE = /\b(?:to book|routine|appointment|repeat prescription|check-?up|review)\b/i;
const ROUTINE_DAYS = /\bwithin \d+ ?days?\b/gi;
const NOT_URGENT = /\b(?:nothing urgent|not urgent|no rush|no hurry|no pressure)\b/gi;

function findContexts(input: string) {
  // "Call within 7 days to book a routine appointment" is a GP's normal timescale, not a deadline.
  const text = input.replace(NOT_URGENT, (m) => " ".repeat(m.length))
    .replace(ROUTINE_DAYS, (m) => (ROUTINE.test(input) ? " ".repeat(m.length) : m));
  const contexts: { kind: ContextKind; start: number; end: number }[] = [];
  for (const { kind, pattern } of CONTEXTS) {
    pattern.lastIndex = 0;
    for (const match of text.matchAll(pattern)) {
      if (negated(text, match.index ?? 0) && kind !== "secrecy") continue;
      contexts.push({ kind, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length });
      break;
    }
  }
  const pressure = contexts.filter((c) => PRESSURE.includes(c.kind));
  const has = (kind: ContextKind) => contexts.some((c) => c.kind === kind);
  // Plain "Mum" or "Dad" is who you'd expect to ask you things; family counts only with a new phone,
  // a worrying story or secrecy.
  const familyRisk = has("new-phone") || (has("family") && (has("story") || has("secrecy")));
  const claimed = familyRisk || has("organisation") || has("stranger");
  return { contexts, pressure, has, claimed };
}

/** True when the message has a claimed sender or pressure behind it (used to weigh a bare money ask). */
export function hasRiskContext(input: string): boolean {
  const { pressure, claimed } = findContexts(input.replace(/[‘’ʼ]/g, "'"));
  return claimed || pressure.length > 0;
}

export function readStructure(input: string): Signal[] {
  const text = input.replace(/[‘’ʼ]/g, "'");
  const asks = findAsks(text);
  const { pressure, has, claimed } = findContexts(text);
  const signals: Signal[] = [];
  for (const ask of asks) {
    let level: SignalLevel;
    if (ask.kind === "act") level = "check";
    // A favour is ordinary, unless it comes from a new number or with a story or secrecy.
    else if (ask.kind === "favour") level = has("new-phone") || (has("family") && (has("story") || has("secrecy"))) ? "warning" : "check";
    // Asking someone to call or message back is ordinary; it needs pressure or a new-phone story to warn.
    else if (ask.kind === "contact") level = pressure.length > 0 || has("new-phone") ? "warning" : "check";
    else if (ALWAYS_WARN.includes(ask.kind)) level = "warning";
    // "Log in to the app to view your statement" is how banks write; a sign-in warns with pressure behind
    // it or when the message gives the place to sign in.
    else if (ask.kind === "sign-in") level = pressure.length > 0 || GIVEN_PLACE.test(text.slice(ask.start, ask.end)) ? "warning" : "check";
    else level = claimed || pressure.length > 0 ? "warning" : "check";
    signals.push({ id: ASK_SIGNAL[ask.kind], level, start: ask.start, end: ask.end });
  }
  // The reader explains pressure only behind a real ask; a plain "please reply" or an ordinary favour
  // doesn't unlock it, and a cue on its own is left to the phrase checks.
  // A plain ask to act unlocks them only when two different kinds of pressure sit behind it
  // ("expired" and "in the next 12 hours"), not one everyday word like "overdue".
  const realAsk = signals.some((signal) => signal.id !== "asks-to-act" && !(signal.id === "asks-for-a-favour" && signal.level === "check"))
    || (signals.length > 0 && new Set(pressure.map((p) => p.kind)).size >= 2);
  if (!realAsk) return signals;
  for (const context of pressure) {
    const id = CONTEXT_SIGNAL[context.kind];
    if (id) signals.push({ id, level: "check", start: context.start, end: context.end });
  }
  return signals;
}
