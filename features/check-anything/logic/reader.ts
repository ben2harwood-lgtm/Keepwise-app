/**
 * The structured reader: a second, independent way of reading a message. Instead of matching set phrases it
 * asks three questions of each sentence, in any word order:
 *   1. What is being asked for?  (money, a code, details, access to a device, a sign-in, a call)
 *   2. Who says they are asking? (family on a new phone, an organisation, a stranger)
 *   3. What makes it hard to stop and check? (hurry, threat, reward, secrecy, a sad story, an odd way to pay)
 * An ask with any of 2 or 3 behind it is a warning; an ask or a single cue alone is worth a second look.
 * Everything runs on this device on the text alone. Nothing is stored or sent.
 */
import type { Signal, SignalId, SignalLevel } from "./signals";

type AskKind = "money" | "code" | "details" | "access" | "sign-in" | "contact" | "favour" | "act";
type ContextKind = "new-phone" | "hurry" | "threat" | "reward" | "secrecy" | "story" | "odd-route" | "family" | "organisation" | "stranger";

const words = (list: string) => new RegExp(String.raw`\b(?:${list})\b`, "i");

// Someone is asking the reader to do something.
const REQUEST = words(String.raw`must|have to|need to|required to|by (?:tonight|tomorrow|midnight|[a-z]+day)|before (?:midnight|tonight|[a-z]+day|\d)|if you (?:send|pay|transfer|let me|give)|let me|costs £|fee is|charge is|refundable|can you|could you|can u|could u|would you|will you|please|pls|plz|kindly|need you to|i need|we need|we'?ll need|i'?ll need|you need to|you must|you'?ll need|just|is required|is needed|are required|is payable|is due|due before|must be|to (?:receive|claim|release|restore|lift|keep|continue|accept|process|proceed|avoid|stop|unlock|arrange|confirm|secure|transfer|get|reactivate|unblock|cancel|dispute|start|find out|catch|clean)|unless|if not|if this wasn'?t you|if you did not|if you didn'?t|any chance|need £|need to pay|must be paid|can pay it|start with|reply|i'?ll tell you|failure to pay|is outstanding|outstanding|unless you|if you (?:want|wish)|want in|interested|so (?:we|i) can|so the money|in order to|help (?:me|us)|favour|minimum is|all that'?s needed|lend me|send me|give me|tell us|let us`);
const IMPERATIVE_START = /^(?:pay|send|transfer|confirm|verify|reconfirm|update|enter|re-?enter|provide|give|tell|read|click|tap|sign|log|complete|call|ring|press|contact|message|reply|install|download|appeal|lock|secure|settle|clear|order|apply|claim|book|choose|get|take|withdraw|move|open|follow|visit|share|forward|text|submit|keep|rebook|avoid|order|speak|message|lock|update|appeal|change|renew|top|checkout|review|act|invest|book)\b/i;

const ASKS: { kind: AskKind; verb: RegExp; object: RegExp }[] = [
  {
    kind: "money",
    verb: words(String.raw`owe|owed|clear(?:ed)?|settled|pay|paying|payable|paid|send|sending|transfer|wire|lend|loan|put|sort|move|make (?:a|this|the) [a-z' ]{0,20}payment|need|needs|needed|required|outstanding|costs|start with|as little as|minimum|get [a-z£\d ]{0,12} over|cover|help (?:me |us )?(?:out )?with|settle|clear|deposit|invest|refund|contribution|top ?up|withdraw|taking out|take out|western union|moneygram`),
    object: /[£$€]\s?\d|\b(?:\d+ ?(?:pounds|quid|grand|k)\b|money|cash|fees?|rent|deposit|payment|cost|charge|amount|sum|savings|funds|tenner|fiver|bill|invoice|balance|penalty|fine|it on|some|share|half|minimum|contribution|duty|account)\b/i,
  },
  {
    kind: "code",
    verb: words(String.raw`read|tell|send|forward|give|share|text|repeat|pass|say|confirm|enter|type`),
    object: words(String.raw`long number on your card|code|passcode|pin|otp|verification (?:number|code)|number (?:i|we)(?:'ve| have)? (?:just )?(?:text|sent|send)|number we(?:'ve| have)? just texted|digits`),
  },
  {
    kind: "details",
    verb: words(String.raw`entering|providing|confirming|confirm|reconfirm|verify|re-?verify|provide|give|tell|send|enter|re-?enter|update|take|share|need|with|submit|fill in|complete|text|reply with`),
    object: words(String.raw`details|information|info|identity|ownership|card(?:'s)? (?:long )?number|long number|card used|card|bank|bank account|account details|passport|password|log-?in|username|full name|address|date of birth|sort code|requested information|policy number|account number|claim`),
  },
  {
    kind: "access",
    verb: words(String.raw`install|download|connect|remote|access|screen ?share|share (?:your|the) screen|log onto|log on to|let me (?:log|get|go) (?:on|in)|take control|switch on|follow my instructions|go to the website`),
    object: words(String.raw`app|software|program|tool|pc|computer|laptop|device|phone|screen|remotely|remote|it to clean|i give you|instructions|machine|router`),
  },
  {
    kind: "sign-in",
    verb: words(String.raw`sign in|signing in|sign up|log in|logging in|login|click|tap|visit|go to|follow|complete|appeal|re-?verify|verification centre|new staff page|below|rebook|reply|settle it|keep|restore|accept|receive|submit|confirm`),
    object: /\b(?:link|below|here|page|centre|center|site|website|portal|email and password|within|button|now|to stop this|to keep it)\b|\b[a-z0-9-]+\.(?:com|net|org|info|uk|io|app|xyz|top|online|site)\b/i,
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
  {
    kind: "contact",
    verb: words(String.raw`call|ring|phone|press \d|speak to|contact|message|whatsapp|keep your (?:phone|line) free|get in touch|will call you|will be in touch|reply|text back`),
    object: /\b(?:agent|team|officer|me back|us|this number|on whatsapp|telegram|line|advisor|adviser|technician|shortly|here|back|on here|to get started|to start|to find out)\b|\d{3,}/i,
  },
];

const CONTEXT: { kind: ContextKind; pattern: RegExp }[] = [
  { kind: "hurry", pattern: words(String.raw`urgent(?:ly)?|tonight|today|now|right away|straight away|immediately|asap|quick(?:ly)?|fast|before midnight|within \d+ ?(?:hours?|minutes?|days?)|in \d+ ?(?:hours?|minutes?)|in (?:an|one) hour|this week|before (?:they|it|spaces|places)|in the next (?:few )?(?:\d+ )?(?:minutes?|hours?)|next few minutes|before midnight|by tonight|act fast|final|last chance|expires?|limited|deadline|spaces are limited`) },
  { kind: "threat", pattern: words(String.raw`suspend(?:ed)?|restrict(?:ed|ion)?|limited|block(?:ed)?|frozen|freeze|(?:will be|has been|have been|been) cancell?ed|delet(?:e|ed)|revoked?|legal|proceedings|penalt(?:y|ies)|arrest(?:ed)?|warrant|court|on hold|lose|losing|lost|unpaid|outstanding|overdue|fraud|fraudulent|disconnection|seized|cutting off|cut off|expires?|expired|revoked|shut down|at risk|will attend|flagged|removed|will be lost|court summons|unusual activity|new device|hacked|compromised|infringement|exceeded|declined|didn'?t go through|problem with|used by a gang|gang|signed into|blocked a transaction`) },
  { kind: "reward", pattern: words(String.raw`won|winner|prize|owed|entitled|refund|rebate|overcharged|free|award|voucher|pre-?approved|tripled|doubled|inheritance|estate|keep £\s?\d+|you can keep|top-up|grant|bonus|guaranteed|% a year|loyalty price|£\s?\d[\d,]{3,} of bitcoin|dormant|interest|(?:high|guaranteed|huge) returns|profit|make a lot|pays daily|signals|opportunity|nominated`) },
  { kind: "secrecy", pattern: words(String.raw`between us|don'?t tell|do not tell|not to mum|not to dad|not mum|sensitive matter|confidential|keep (?:your )?(?:phone )?line free|don'?t speak to anyone|do not speak to anyone|embarrassed to tell|keep (?:this|it) quiet`) },
  { kind: "story", pattern: words(String.raw`accident|stuck|stranded|stolen|trouble|embarrass(?:ed|ing)|abroad|wallet was stolen|lost my (?:purse|wallet|card)|card'?s been blocked|short this month|i'?m short|owe my|serving in|oil rig|can'?t access my money|leave papers|working abroad|moving abroad|can'?t meet|can'?t show you round|long story|bit awkward|awkward|crashed|in a jam|so sorry|playing up`) },
  { kind: "odd-route", pattern: words(String.raw`gift ?cards?|itunes|vouchers? as payment|in [a-z]+ vouchers|bitcoin|btc|crypto|usdt|wallet|western union|moneygram|flatmate'?s account|friend'?s account|mate'?s account|cousin|send it on|my broker|courier will|courier|officer who'?ll call round|hand(?:ing)? it to|personal account|whatsapp|telegram`) },
  { kind: "family", pattern: words(String.raw`mum|mam|mom|dad|nan|gran|grandma|grandad|auntie|uncle|son|daughter|sister|brother|bro|sis|it'?s me`) },
  { kind: "new-phone", pattern: words(String.raw`new phone|new mobile|new number|changed numbers|on [a-z]+'?s phone|ignore the number|using [a-z]+'?s phone|temporary (?:one|phone)|mates phone|mate'?s phone`) },
  { kind: "organisation", pattern: words(String.raw`bank|banking|hmrc|dvla|dwp|council|police|officer|unit|nhs|hospital|amazon|paypal|apple|netflix|sky|bt|royal mail|evri|dpd|dhl|tv licensing|post office|booking\.com|instagram|uber|british gas|water company|exchange|lottery|department|team|hr|payroll|it department|security|customer|valued customer|delivery|parcel company|microsoft|ticketmaster|customs|advisers|provider|o2|ee|vodafone|hsbc|lloyds|barclays|natwest|santander|halifax|nationwide`) },
  { kind: "stranger", pattern: words(String.raw`i'?m (?:a|an|from|with|captain|calling)|hello dear|hello love|hey love|fallen in love|thinking about you|hey stranger|fan of yours|saw your profile|got your number|came up as a match|work-from-home|data entry|lawyer|we'?re a|agency|my uncle|this is [a-z]+ from|[a-z]+ here from`) },
];

// Words that mean the message is telling, not asking: receipts, confirmations, reminders that need no action.
const ALREADY_DONE = words(String.raw`was successful|has been processed|has been set up|was received|were received|no action needed|you don'?t need to do anything|has been dispatched|is on its way|has been updated|was updated successfully`);

// A full stop inside "£1.50" or "example.com" doesn't end a sentence.
const SELF_ACTION = /\b(?:i|we)(?:'ll| will|'ve| have| just| already)? (?:transfer(?:red)?|pay|paid|send|sent|put|cover|refund(?:ed)?)\b/gi;

const SENTENCE = /(?:[^.!?\n]|[.!?](?=[^\s.!?]))+[.!?\n]*/g;

function findAsks(text: string): { kind: AskKind; start: number; end: number }[] {
  const found: { kind: AskKind; start: number; end: number }[] = [];
  const money = ASKS.find((ask) => ask.kind === "money")!;
  // "Your licence has an unpaid penalty. You must clear it before midnight": the amount can sit one sentence back.
  const moneyInText = money.object.test(text.replace(SELF_ACTION, " "));
  for (const match of text.matchAll(SENTENCE)) {
    const sentence = match[0];
    const start = match.index ?? 0;
    if (ALREADY_DONE.test(sentence)) continue;
    const trimmed = sentence.replace(/^[\s,;:–-]+/, "");
    const asking = REQUEST.test(sentence) || IMPERATIVE_START.test(trimmed) || /\?\s*$/.test(sentence);
    if (!asking) continue;
    // "I'll transfer my half tonight" offers money; it doesn't ask for it.
    const asked = sentence.replace(SELF_ACTION, " ");
    const inSentence = new Set<AskKind>();
    for (const ask of ASKS) {
      if (ask.kind === "act" && inSentence.size) continue; // a named ask explains it better
      const object = ask.object.test(asked) || (ask.kind === "money" && moneyInText && /\b(?:clear|pay|settle)(?:ed)? (?:it|this|that|the amount)\b|\bthe amount\b/i.test(asked));
      if (ask.verb.test(asked) && object) inSentence.add(ask.kind);
      if (ask.verb.test(asked) && object && !found.some((f) => f.kind === ask.kind)) {
        found.push({ kind: ask.kind, start, end: start + sentence.trimEnd().length });
      }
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

export function readStructure(input: string): Signal[] {
  const text = input.replace(/[‘’ʼ]/g, "'");
  const asks = findAsks(text);
  const contexts: { kind: ContextKind; start: number; end: number }[] = [];
  for (const { kind, pattern } of CONTEXT) {
    const match = new RegExp(pattern.source, "gi").exec(text);
    if (match) contexts.push({ kind, start: match.index, end: match.index + match[0].length });
  }
  const pressureKinds = contexts.filter((c) => ["hurry", "threat", "reward", "secrecy", "story", "odd-route"].includes(c.kind));
  const who = contexts.filter((c) => ["family", "new-phone", "organisation", "stranger"].includes(c.kind));

  const signals: Signal[] = [];
  for (const ask of asks) {
    const backed = pressureKinds.length > 0 || who.length > 0;
    // Asking someone to call or message, on its own, is ordinary; it needs pressure behind it to warn.
    // A favour is ordinary between family, unless it comes from a new number or with a story or secrecy.
    const level: SignalLevel = ask.kind === "favour"
      ? (who.some((w) => w.kind === "new-phone") || (who.some((w) => w.kind === "family") && pressureKinds.some((p) => p.kind === "story" || p.kind === "secrecy")) ? "warning" : "check")
      : ask.kind === "act" ? "check"
      : ALWAYS_WARN.includes(ask.kind) || (ask.kind === "contact" ? pressureKinds.length > 0 || who.some((w) => w.kind === "new-phone") : backed)
      ? "warning"
      : "check";
    signals.push({ id: ASK_SIGNAL[ask.kind], level, start: ask.start, end: ask.end });
  }
  // The reader explains pressure only when there is an ask; a cue on its own is left to the phrase checks.
  if (!asks.length) return signals;
  for (const context of pressureKinds) {
    const id = CONTEXT_SIGNAL[context.kind];
    if (id) signals.push({ id, level: "check", start: context.start, end: context.end });
  }
  return signals;
}
