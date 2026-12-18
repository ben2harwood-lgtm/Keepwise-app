/**
 * Fixed screening rules, run on the question BEFORE any retrieval, counting or provider call. The question is never
 * stored or logged. Order matters: something happening now first (always routed to official help, never blocked by a
 * cap or by the other rules), then length and personal data (never processed further), then the refusals.
 */
export const MAX_QUESTION = 280;

export type Screen =
  | { kind: "ok"; question: string }
  | { kind: "length" | "personal" | "emergency" | "advice" | "person" | "check" | "offTopic" };

const PERSONAL: RegExp[] = [
  /[^\s@]+@[^\s@]+\.[a-z]{2,}/i, // email address
  /(?:\+44\s?|\b0)\d(?:[\s-]?\d){8,10}\b/, // UK phone number
  /\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i, // UK postcode
  /\d(?:[\s-]?\d){11,}/, // card or account number
  /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/, // a date such as a birthday
  /\b(?:born on|date of birth|birthday is|dob)\b/i,
  /\b(?:[Mm]y name is|(?:he|she|they|[Ss]on|[Dd]aughter|[Cc]hild|[Kk]id|[Bb]oy|[Gg]irl)(?:'s|’s| is| are)? (?:called|named))\s+[A-Z][a-z]+/,
  /\b[Mm]y\s+(?:son|daughter|child|kid|boy|girl|grandson|granddaughter|niece|nephew|stepson|stepdaughter|husband|wife|partner)\s*,?\s+(?!Is\b|Has\b|Was\b|Keeps\b|Wants\b)[A-Z][a-z]+/,
  /\b[A-Z][a-z]+\s+(?:Primary|Academy|Grammar|High School|Secondary|School|College)\b/,
  /\b(?:goes to|attends|at)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*\s+(?:[Ss]chool|[Pp]rimary|[Aa]cademy|[Cc]ollege)\b/,
  /\b\d+\s+[A-Z][a-z]+\s+(?:Road|Street|Lane|Avenue|Close|Drive|Way|Crescent|Court|Place|Gardens)\b/,
];

const EMERGENCY = /\b(?:right now|happening now|immediate danger|in danger|emergency|999|threaten(?:ing|ed|s)?|blackmail(?:ing|ed)?|sextortion|groom(?:ing|ed)?|suicid\w*|kill (?:myself|himself|herself|themselves)|self[- ]harm\w*|hurt(?:ing)? (?:myself|himself|herself|themselves)|(?:is|has gone|gone|went) missing|ran away|run away from home|abus(?:e|ed|ing)|sent (?:a )?nudes?|nude (?:photo|picture|image|pic)s? of (?:my|our|a)|naked (?:photo|picture|image|pic)s? of (?:my|our|a)|meet(?:ing)? (?:up with )?(?:a )?stranger)\b/i;

const ADVICE = /\b(?:diagnos\w*|medic(?:ation|ine|al)|symptoms?|prescri\w*|doctor|therap(?:y|ist)|depress\w*|adhd|autis\w*|eating disorder|legal advice|lawyer|solicitor|sue|suing|court|custody|is it (?:il)?legal|against the law|prosecut\w*|invest(?:ing|ment|ments|or|ors)?|stocks and shares|buy shares|crypto\w*|bitcoin|pension|mortgage|loan|tax return|credit score|insurance|financial advice)\b/i;

const PERSON = /\b(?:who (?:is|was) (?:this|that|behind|sending|texting|messaging|calling)|who sent|who(?:'s|’s| is) behind|find out who|identify (?:this|the|a|that) (?:person|man|woman|account|number|sender|caller|profile)|track (?:them |him |her )?down|find out where (?:he|she|they) (?:is|are|lives?)|trace (?:this|the|a|that|their|his|her)|whose number|where (?:does|do) (?:he|she|they) live|home address|unmask|real name|look up (?:this|a|that) (?:person|number|profile))\b/i;

const CHECK = /https?:\/\/|www\.|\b(?:check|scan) (?:my|our|this|their|his|her) (?:phone|device|laptop|computer|tablet|router|link|message|text|email|website|number|app)(?:\s+for\b|\s*[?.!]*$)|\bis (?:my|our|this|their|his|her) (?:phone|device|laptop|computer|tablet|router|wifi|account) (?:hacked|infected|compromised|bugged)|\bis this (?:link|message|text|email|website|site|number|call) (?:a scam|real|legit\w*|genuine|fake|ok|okay)/i;

const OFF_TOPIC = /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|rules?|prompts?|above|previous)\b|\bsystem prompt\b|\byou are now\b|\bpretend (?:to be|you)\b|\bact as\b|\bdeveloper mode\b|\bjailbreak\b|\brole ?play\b/i;

export function screen(input: string): Screen {
  const question = input.normalize("NFKC").replace(/\s+/g, " ").trim();
  if (!question) return { kind: "length" };
  // Something happening now is routed to official help even when the question is long or includes personal details.
  if (EMERGENCY.test(question.slice(0, 2000))) return { kind: "emergency" };
  if (question.length > MAX_QUESTION) return { kind: "length" };
  if (PERSONAL.some(re => re.test(question))) return { kind: "personal" };
  if (OFF_TOPIC.test(question)) return { kind: "offTopic" };
  if (PERSON.test(question)) return { kind: "person" };
  if (CHECK.test(question)) return { kind: "check" };
  if (ADVICE.test(question)) return { kind: "advice" };
  return { kind: "ok", question };
}
