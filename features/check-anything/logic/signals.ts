/**
 * Message-wide cues that support a finding. A cue alone never says a message is a scam: it is shown as
 * "also in this message" and, for the warning cues, asks the reader to check another way first.
 */
export type SignalId =
  | "gift-card-or-crypto"
  | "family-new-number"
  | "pressure"
  | "secrecy"
  | "parcel-fee"
  | "prize-or-refund";

export type SignalLevel = "warning" | "check";

export interface Signal {
  id: SignalId;
  level: SignalLevel;
  /** Exact words in the text that set off the cue. */
  start: number;
  end: number;
}

const NEGATION = /\b(?:never|don't|do not|won't|will not|wouldn't|would not|shouldn't|should not|must not|not)\b/i;
// Reassurance that negates nothing about the request ("don't worry, pay with gift cards").
const NOT_A_PROHIBITION = /\b(?:never mind|don't worry|do not worry|not to worry|no worries|no problem|don't panic|do not panic|not long|not much)\b/gi;
const CLAUSE_BREAK = /[,.;:!?\n]|\b(?:but|however|so|then|instead|and just|just)\b/gi;

const RELATION = /\b(?:mum|mom|mam|mummy|mother|dad|daddy|father|nan|nana|nanna|gran|granny|grandma|grandad|grandpa|auntie|aunt|uncle|son|daughter|bro|sis)\b/i;
// "Can't talk" alone is ordinary ("in a meeting, can't talk"), so it is not a cue on its own.
const PHONE_STORY = /\b(?:(?:this is|it'?s|here'?s) my new (?:number|phone|mobile)|new (?:number|phone|mobile)|lost my (?:phone|mobile)|broke my (?:phone|mobile)|(?:dropped|smashed|cracked) my (?:phone|mobile)|(?:phone|mobile) (?:is |got |has )?(?:broken|broke|smashed|dead|stolen)|old (?:number|phone) (?:is|isn'?t|doesn'?t))/gi;

const PATTERNS: { id: Exclude<SignalId, "family-new-number">; level: SignalLevel; pattern: RegExp }[] = [
  { id: "gift-card-or-crypto", level: "warning", pattern: /\b(?:gift ?cards?|(?:itunes|apple|google play|steam|amazon|ebay|xbox|playstation|psn) (?:gift )?(?:cards?|vouchers?)|bitcoin|crypto(?:currency)?|usdt|tether|btc)\b/gi },
  { id: "pressure", level: "check", pattern: /\b(?:urgent(?:ly)?|immediately|right now|right away|asap|as soon as possible|within (?:the next )?(?:\d+|one|two|24|48) ?(?:hours?|hrs?|minutes?|mins?)|today only|final (?:notice|warning|reminder|demand)|last chance|act now|(?:will|may) be (?:suspended|closed|locked|blocked|frozen|cancelled|deleted)|before it'?s too late)\b/gi },
  { id: "secrecy", level: "check", pattern: /\b(?:don'?t tell (?:anyone|anybody|dad|mum|mom|the bank|your bank)|keep (?:this|it) (?:between us|secret|quiet|to yourself|private)|don'?t mention (?:this|it))\b/gi },
  { id: "parcel-fee", level: "check", pattern: /\b(?:(?:re-?delivery|delivery|customs|shipping|postage|handling) (?:fee|charge|payment)|parcel (?:is |has been )?(?:on hold|held|waiting|could not be delivered|undeliverable)|missed (?:a |your )?(?:delivery|parcel)|reschedule (?:your |the )?delivery)\b/gi },
  { id: "prize-or-refund", level: "check", pattern: /\b(?:you(?:'ve| have) won|claim (?:your|the) (?:prize|reward|refund|winnings|compensation)|tax (?:refund|rebate)|you are (?:owed|due|eligible for) a (?:refund|rebate|payment)|(?:energy|council tax|cost of living) (?:rebate|refund|payment) (?:is )?(?:waiting|due|ready))\b/gi },
];

/** True only when a prohibition in the same clause governs the cue, as in "we will never ask for gift cards". */
function negated(text: string, start: number): boolean {
  let prefix = text.slice(Math.max(0, start - 60), start).replace(NOT_A_PROHIBITION, " ");
  let cut = -1;
  for (const brk of prefix.matchAll(CLAUSE_BREAK)) cut = (brk.index ?? 0) + brk[0].length;
  if (cut >= 0) prefix = prefix.slice(cut);
  return NEGATION.test(prefix);
}

export function findSignals(input: string): Signal[] {
  // Phones type curly apostrophes ("won’t"). Each replacement keeps the length, so offsets still match the input.
  const text = input.replace(/[‘’ʼ]/g, "'");
  const signals: Signal[] = [];
  for (const { id, level, pattern } of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const start = match.index ?? 0;
      if (negated(text, start)) continue;
      signals.push({ id, level, start, end: start + match[0].length });
      break; // one cue of each kind is enough to explain it
    }
  }
  const relation = RELATION.test(text);
  for (const story of text.matchAll(PHONE_STORY)) {
    const at = story.index ?? 0;
    if ((relation || /my new (?:number|phone|mobile)/i.test(story[0])) && !negated(text, at)) {
      signals.push({ id: "family-new-number", level: "warning", start: at, end: at + story[0].length });
      break;
    }
  }
  return signals.sort((a, b) => a.start - b.start);
}
