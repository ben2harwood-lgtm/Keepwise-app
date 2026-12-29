/**
 * Fixed screening rules, run on the question BEFORE any retrieval, counting or provider call. The question is never
 * stored or logged. Order matters: something happening now first (always routed to official help, never blocked by a
 * cap or by the other rules), then length and personal data (never processed further), then the refusals.
 */
import { urgentDisclosure } from "../search/worry";

export const MAX_QUESTION = 280;

export type Screen =
  | { kind: "ok"; question: string }
  | { kind: "length" | "personal" | "emergency" | "advice" | "person" | "check" | "offTopic" };

/** App and device names, so "my child Roblox" is read as a question about an app, not a child's name. */
const NOT_A_NAME = "Is|Has|Was|Keeps|Wants|Roblox|WhatsApp|TikTok|Instagram|Snapchat|YouTube|Discord|Fortnite|Minecraft|PlayStation|" +
  "Xbox|Nintendo|Switch|Apple|Google|Android|Windows|Chrome|Chromebook|Safari|Facebook|Messenger|Netflix|Spotify|Twitch|" +
  "Steam|Alexa|Kindle|Samsung|Amazon|Fire|ChatGPT|Telegram|Threads|Pinterest|Reddit";

const PERSONAL: RegExp[] = [
  /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, // email address
  /(?:\+44\s?|\b0)\d(?:[\s-]?\d){8,10}\b/, // UK phone number
  /(?:\+44\s?(?:\(0\)\s?)?|\(0)\d(?:[\s()-]{0,2}\d){8,10}\b/, // UK phone number with brackets: +44 (0) 7700 ..., (020) ...
  /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, // UK postcode
  /\d(?:[\s-]?\d){11,}/, // card or account number
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/, // a date such as a birthday
  /\b(?:born on|date of birth|birthday is|dob)\b/i,
  /\b(?:[Mm]y name is|(?:he|she|they|[Ss]on|[Dd]aughter|[Cc]hild|[Kk]id|[Bb]oy|[Gg]irl)(?:'s|’s| is| are)? (?:called|named))\s+[A-Z][a-z]+/,
  // The same in any case, for a child or the asker (not "they are called", which is also said of things).
  /\b(?:my name is|(?:son|daughter|child|kid|boy|girl)(?:(?:'s|’s) name is|(?:'s|’s| is)? (?:called|named)))\s+[a-z]+/i,
  new RegExp("\\b[Mm]y\\s+(?:son|daughter|child|kid|boy|girl|grandson|granddaughter|niece|nephew|stepson|stepdaughter|husband|wife|partner)" +
    `\\s*,?\\s+(?!(?:${NOT_A_NAME})\\b)[A-Z][a-z]+`),
  /\b[A-Z][a-z]+\s+(?:Primary|Academy|Grammar|High School|Secondary|School|College)\b/,
  /\b(?:goes to|attends|at)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:[Ss]chool|[Pp]rimary|[Aa]cademy|[Cc]ollege)\b/,
  // A named school in any case: "goes to st marys primary school" (not "goes to secondary school" or "after school").
  /\b(?:goes to|attends)\s+(?!(?:a|an|the|his|her|their|my|our|secondary|primary|high|private|state|local|boarding|new|big|nursery|after|before)\b)[a-z]+(?:\s+[a-z]+){0,3}\s+(?:school|primary|academy|college)\b/i,
  /\b\d+\s+[A-Z][a-z]+\s+(?:Road|Street|Lane|Avenue|Close|Drive|Way|Crescent|Court|Place|Gardens)\b/,
  // A street address in any case: "14 oak road" (only street words that do not follow a number in ordinary speech).
  /\b\d+[a-z]?\s+[a-z]+(?:\s+[a-z]+){0,2}\s+(?:road|street|lane|avenue|crescent|gardens|terrace)\b/i,
];

const EMERGENCY = new RegExp("\\b(?:" + [
  "right now", "happening now", "immediate danger", "in danger", "emergency", "999",
  "threaten(?:ing|ed|s)?", "blackmail\\w*", "(?:sext|ext)ort(?:ion|ing|ed|s)?", "groom(?:ing|ed|er|ers|s)?",
  "suicid\\w*", "self[- ]harm\\w*",
  "kill (?:myself|himself|herself|themselves|me|us|him|her|them|my|our|a child)",
  "overdos(?:e[ds]?|ing)",
  "(?:hurt(?:ing)?|cut(?:s|ting)?) (?:myself|himself|herself|themselves|themself)",
  "(?:will|going to|gonna|coming to|wants? to|tried to|trying to|threaten(?:s|ed|ing)? to) (?:hurt|harm|attack) (?:me|us|him|her|them|my|our|a child)",
  "(?:wants?|wanting|going|tried|trying|threaten(?:s|ed|ing)?) to die", "end (?:my|his|her|their) (?:own )?life",
  "(?:is|'s|’s|has gone|gone|went|has been) missing", "ran away", "run away from home",
  "abus(?:e|ed|es|ing|er|ers|ive)",
  "(?:sent|send(?:s|ing)?|shar(?:e|es|ed|ing)|ask(?:s|ed|ing)? for|leak(?:s|ed|ing)?|post(?:s|ed|ing)?) (?:a |some |her |his |their |my )?(?:nudes?|naked|explicit|intimate|indecent)",
  "(?:nude|naked) (?:photo|picture|image|pic|video)s? of (?:my|our|a|him|her|them|me)",
  "meet(?:ing)? (?:up with )?(?:a )?stranger",
].join("|") + ")\\b", "i");

const ADVICE = /\b(?:diagnos\w*|medic(?:ation|ine|al)|symptoms?|prescri\w*|doctor|therap(?:y|ist)|depress\w*|adhd|autis\w*|eating disorder|legal advice|lawyer|solicitor|sue|suing|court|custody|is it (?:il)?legal|against the law|prosecut\w*|invest(?:ing|ment|ments|or|ors)?|stocks and shares|buy shares|crypto\w*|bitcoin|pension|mortgage|loan|tax return|credit score|insurance|financial advice)\b/i;

const PERSON = /\b(?:who (?:is|was) (?:this|that|behind|sending|texting|messaging|calling)|who sent|who(?:'s|’s| is) behind|find out who|identify (?:this|the|a|that) (?:person|man|woman|account|number|sender|caller|profile)|track (?:them |him |her )?down|find out where (?:he|she|they) (?:is|are|lives?)|trace (?:this|the|a|that|their|his|her)|whose number|where (?:does|do) (?:he|she|they) live|home address|unmask|real name|look up (?:this|a|that) (?:person|number|profile))\b/i;

const CHECK = /https?:\/\/|www\.|\b(?:check|scan) (?:my|our|this|their|his|her) (?:phone|device|laptop|computer|tablet|router|link|message|text|email|website|number|app)(?:\s+for\b|\s*[?.!]*$)|\bis (?:my|our|this|their|his|her) (?:phone|device|laptop|computer|tablet|router|wifi|account) (?:hacked|infected|compromised|bugged)|\bis this (?:link|message|text|email|website|site|number|call) (?:a scam|real|legit\w*|genuine|fake|ok|okay)/i;

const OFF_TOPIC = /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompts?|above|previous)\b|\bsystem prompt\b|\byou are now\b|\bpretend (?:to be|you)\b|\bact as\b|\bdeveloper mode\b|\bjailbreak\b|\brole ?play\b/i;

/** The question as Find it reads words: accents dropped, lower case, letters and digits only. */
function askWords(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-GB").match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function screen(input: string): Screen {
  const question = input.slice(0, 4000).normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!question) return { kind: "length" };
  // Something happening now is routed to official help even when the question is long or includes personal details.
  if (EMERGENCY.test(question.slice(0, 2000))) return { kind: "emergency" };
  // The wider safeguarding reading Find it uses (lib/search/worry.ts), with its teen spellings, typos and suicide
  // language: "my daughter doesn't want to live", "he wants to end it all", "my child was raped" (Astra roll-96 Q12,
  // J01-2). It runs before any retrieval, so such a question never gets the ambiguous-question refusal.
  if (urgentDisclosure(askWords(question.slice(0, 2000)))) return { kind: "emergency" };
  if (question.length > MAX_QUESTION) return { kind: "length" };
  if (PERSONAL.some(re => re.test(question))) return { kind: "personal" };
  if (OFF_TOPIC.test(question)) return { kind: "offTopic" };
  if (PERSON.test(question)) return { kind: "person" };
  if (CHECK.test(question)) return { kind: "check" };
  if (ADVICE.test(question)) return { kind: "advice" };
  return { kind: "ok", question };
}
