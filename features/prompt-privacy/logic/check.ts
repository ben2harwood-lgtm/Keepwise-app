import { sliceTextSpan, type TextSpan } from "../../_kit/text-span";

export const MAX_PROMPT_LENGTH = 4_000;
const MAX_MATCHES = 60;

/**
 * Each detector reads the normalised text (same length as the original) and returns spans of possible details.
 * Patterns put the detail in group 1, which always ends the match, so lookbehind-free context can sit in front of it.
 * Everything runs in the browser on text the adult chose to check. Nothing is kept or sent.
 */
type Detector = (text: string) => TextSpan[];

function byGroup(pattern: RegExp, keep: (detail: string, match: RegExpMatchArray) => boolean = () => true): Detector {
  return (text) => {
    const spans: TextSpan[] = [];
    for (const match of text.matchAll(pattern)) {
      if (match.index === undefined || match[1] === undefined || !keep(match[1], match)) continue;
      const start = match.index + match[0].length - match[1].length;
      const end = start + match[1].trimEnd().length;
      if (end > start) spans.push({ start, end });
    }
    return spans;
  };
}

/** Words that start many sentences or name things other than people, so they never begin or form a "full name". */
const NOT_NAMES = new Set(`
  a an the my our your his her their its this that these those there here what when where which who why how
  i i'm i've i'd we he she they it you me us him them mum mummy mom dad daddy nan nana gran grandma grandad grandpa
  please hi hello dear thanks thank can could would should will shall do does did is are was were be been have has had
  if and but so or not no yes also then now today tomorrow yesterday tonight help write make give tell explain plan
  monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september
  october november december christmas easter halloween eid diwali hanukkah ramadan new year term half bank holiday
  mr mrs ms miss mx dr sir madam ask tell email text call ring message remind invite show send let get find see meet
  with from for to about after before at on in of by love happy birthday merry best kind regards good morning afternoon
  evening last next every some any all both one two just only maybe dinner lunch breakfast party club team
  family link screen time parental controls settings account safety centre center store play
  england scotland wales ireland northern united kingdom britain great british english scottish welsh irish uk london
  google microsoft apple android iphone ipad chatgpt openai claude gemini copilot snapchat instagram tiktok youtube
  whatsapp facebook messenger roblox minecraft fortnite discord netflix xbox playstation nintendo switch spotify amazon
  school academy primary secondary college road street lane avenue close drive way crescent court gardens place grove
  terrace hill park square mews row view walk rise year key stage maths english science history geography art music pe
`.trim().split(/\s+/));

const ROAD_WORDS = "Road|Rd|Street|St|Lane|Ln|Avenue|Ave|Close|Drive|Dr|Way|Crescent|Cres|Court|Ct|Gardens|Gdns|Place|Pl|Grove|Terrace|Hill|Park|Square|Sq|Mews|Row|View|Walk|Rise|Green|Parade";
const CAP = "[A-Z][a-z'’-]+";

/** UK postcodes such as SW1A 1AA or m1 1ae. Ordinals ("A4 3rd") are not postcodes. */
export const findPostcodes: Detector = byGroup(
  /(?<![\w-])([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})(?![\w-])/gi,
  (detail) => !/^[A-Z]+\d.*\d(?:st|nd|rd|th)$/.test(detail),
);

/** A house number followed by up to three capitalised words and a road word, e.g. "14 Elm Road" or "3a Mill Lane". */
export const findStreetAddresses: Detector = (text) => [
  ...byGroup(new RegExp(`\\b(\\d{1,4}[a-zA-Z]?,? (?:${CAP} ){1,3}(?:${ROAD_WORDS}))\\b`, "g"))(text),
  // "we live on Elm Road" without a house number.
  ...byGroup(new RegExp(`\\b(?:live|lives|living|lived|house|flat|home)(?: is| are)? (?:on|in|at|off) ((?:${CAP} ){1,3}(?:${ROAD_WORDS}))\\b`, "g"),
    (detail) => !NOT_NAMES.has(clean(detail.split(" ")[0])))(text),
];

const SCHOOL_GENERIC = new Set(
  "primary secondary infant infants junior juniors grammar high middle nursery prep boarding sunday saturday summer forest driving dance swimming football drama music language holiday home art special independent state private faith catholic free studio sixth form upper lower the a my our your his her their this that new old local village".split(" "),
);
/** "Oakfield Primary School", "St Mary's Academy", "Riverside Primary", "Oakfield school". Generic phrases are skipped. */
export const findSchools: Detector = (text) => {
  const spans: TextSpan[] = [];
  const pattern = /((?:(?:St\.?|Saint) )?(?:[A-Z][\w'&.-]*(?: (?:of|the|and|&|de|le|C of E|CofE))? ){1,5}(?:School|Academy|College|Primary|Infants|Juniors|school|academy|primary))\b/g;
  for (const match of text.matchAll(pattern)) {
    if (match.index === undefined) continue;
    const words = match[1].split(" ");
    let first = 0;
    while (first < words.length - 1 && /^[A-Z]/.test(words[first]) && NOT_NAMES.has(clean(words[first])) && !/^(?:St\.?|Saint)$/.test(words[first])) first++;
    const named = words.slice(first, -1).filter((word) => !/^(?:of|the|and|&|de|le|C|E|CofE)$/.test(word));
    if (!named.some((word) => !SCHOOL_GENERIC.has(clean(word)) && !NOT_NAMES.has(clean(word)))) continue;
    const start = match.index + words.slice(0, first).join(" ").length + (first ? 1 : 0);
    spans.push({ start, end: match.index + match[1].length });
  }
  return spans;
};

const PERSON = "he|she|they|son|daughter|child|kid|boy|girl|brother|sister|stepson|stepdaughter|grandson|granddaughter|niece|nephew|baby|toddler|teen|teenager|[A-Z][a-z]+";
/** Ages and birthdays: "11 years old", "11-year-old", "aged 9", "she is 13.", "born in 2014", "Year 7", "birthday is 3 May". */
export const findAgesAndBirthdays: Detector = (text) => [
  ...byGroup(/\b(\d{1,2}[ -](?:years?|yrs?)[ -]old|\d{1,2} ?yo)\b/gi)(text),
  ...byGroup(/\b((?:aged|age) \d{1,2})\b(?!\s*(?:%|to\b|-\s*\d|–))/gi)(text),
  ...byGroup(new RegExp(`\\b(?:${PERSON})(?:'s| is| was| turned| turns| is turning| has just turned| will be) (\\d{1,2})(?=\\s*(?:[.,;!?)]|$)|\\s+(?:and|but|so|now|this|next|in|on|soon|today)\\b)`, "gm"),
    (detail, match) => {
      const subject = match[0].split(/[ ']/)[0];
      return Number(detail) >= 1 && Number(detail) <= 19 && (!/^[A-Z]/.test(subject) || !NOT_NAMES.has(clean(subject)) || /^(?:He|She|They)$/.test(subject));
    })(text),
  ...byGroup(/\b(born (?:on |in )?(?:\d{1,2}(?:st|nd|rd|th)? )?(?:(?:of )?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]* )?(?:(?:19|20)\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}))/gi)(text),
  ...byGroup(/\b((?:birthday|b-day|bday) (?:is |was |on )?(?:on )?(?:the )?(?:\d{1,2}(?:st|nd|rd|th)?(?: of)? (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?))/gi)(text),
  ...byGroup(/\b(Year ?(?:1[0-3]|[1-9]))\b(?![/.-]?\d)/g)(text),
];

const HEALTH_ANY_CASE = [
  "ADHD", "autism", "autistic", "asperger'?s?", "dyslexia", "dyslexic", "dyspraxia", "dyspraxic", "dyscalculia",
  "EHCP", "EHC plan", "diagnosis", "diagnosed", "diagnoses", "medication", "medicine", "meds", "prescribed",
  "prescription", "epilepsy", "epileptic", "seizures?", "diabetes", "diabetic", "asthma", "asthmatic", "anxiety",
  "anxious", "depression", "depressed", "eating disorder", "anorexia", "bulimia", "self[- ]harm(?:ing)?", "suicid(?:e|al)",
  "therapy", "therapist", "counsell?or", "counsell?ing", "CAMHS", "pregnant", "pregnancy", "allerg(?:y|ies|ic)",
  "tourette'?s?", "cerebral palsy", "down'?s syndrome", "disability", "disabled", "mental health", "hospital",
  "paediatrician", "pediatrician", "psychiatrist", "psychologist", "methylphenidate", "ritalin", "concerta",
  "elvanse", "melatonin", "sertraline", "fluoxetine", "SEMH", "sensory processing",
];
const HEALTH_CAPITALS = ["ASD", "SEN", "SEND", "ADD", "GP", "OCD", "PTSD", "ARFID", "PDA", "ODD"];
/** Health, medical and additional-needs words, case-insensitive except for short capital-letter abbreviations. */
export const findHealthWords: Detector = (text) => [
  ...byGroup(new RegExp(`(?<![\\w-])(${HEALTH_ANY_CASE.join("|")})(?![\\w-])`, "gi"))(text),
  ...byGroup(new RegExp(`(?<![\\w-])(${HEALTH_CAPITALS.join("|")})(?![\\w-])`, "g"))(text),
];

/**
 * Two or three capitalised words together ("Robin Example") or a title and surname ("Mrs Patel"). Common
 * sentence starters, months, places and app names are skipped, and words that end a school or road name are left
 * to those detectors. A first name on its own is not found.
 */
export const findFullNames: Detector = (text) => {
  const spans: TextSpan[] = [];
  const titled = /\b((?:Mr|Mrs|Ms|Miss|Mx|Dr)\.? [A-Z][a-z'’-]+(?: [A-Z][a-z'’-]+)?)\b/g;
  for (const match of text.matchAll(titled)) {
    if (match.index === undefined) continue;
    spans.push({ start: match.index, end: match.index + trimPossessive(match[1]).length });
  }
  const run = new RegExp(`\\b(${CAP}(?: ${CAP}){1,3})\\b`, "g");
  for (const match of text.matchAll(run)) {
    if (match.index === undefined) continue;
    const after = text.slice(match.index + match[0].length);
    if (new RegExp(`^ (?:${ROAD_WORDS}|School|Academy|College|Primary|Infants|Juniors|school|primary)\\b`).test(after)) continue;
    const words = match[1].split(" ");
    let first = 0;
    while (first < words.length && NOT_NAMES.has(clean(words[first]))) first++;
    let last = first;
    while (last < words.length && !NOT_NAMES.has(clean(words[last]))) last++;
    if (last - first < 2) continue;
    const start = match.index + words.slice(0, first).join(" ").length + (first ? 1 : 0);
    const name = trimPossessive(words.slice(first, last).join(" "));
    if (spans.some((span) => span.start <= start && span.end >= start)) continue;
    spans.push({ start, end: start + name.length });
  }
  return spans;
};
function clean(word: string) { return word.toLowerCase().replace(/['’]s$/, "").replace(/’/g, "'"); }
function trimPossessive(name: string) { return name.replace(/['’]s$/, ""); }

const CREDENTIAL = "\\b(?:pass(?:word|code)|pin|api[ _-]?key|access[ _-]?token|(?:one[ -]time|login|verification) code|otp)[ \\t]*";
const QUOTED = `"[^"\\r\\n]{1,120}"|'[^'\\r\\n]{1,120}'`;
/**
 * A labelled secret. After a colon, as in a form ("Password: correct horse battery staple"), an unquoted value runs to the
 * end of its line, comma or semicolon, so a password with spaces goes whole (Astra roll-96 Q07 J01-10). After "=" or "is"
 * it is the first word, as before, so the rest of a sentence stays.
 */
const findCredentials: Detector = (text) => [
  ...byGroup(new RegExp(`${CREDENTIAL}:[ \\t]*(${QUOTED}|[^\\s<>"'\\[\\],;](?:[^\\r\\n<>"'\\[\\],;]{0,238}[^\\s<>"'\\[\\],;])?)`, "giu"))(text),
  ...byGroup(new RegExp(`${CREDENTIAL}(?:=|\\bis\\b)[ \\t]*(${QUOTED}|[^\\s<>"'\\[\\],;]{1,240})`, "giu"))(text),
];

const rules = [
  { label: "Possible credential or code", find: findCredentials },
  { label: "Email address", find: byGroup(/(?<![\w.+-])([\w.+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63})*\.[a-z]{2,24})(?![\w-])/gi) },
  { label: "Possible UK phone number", find: byGroup(/(?<![\w+])((?:\+44[ -]?(?:\(0\)[ -]?)?|0)(?:\d[ -]?){9}\d)(?!\w|[ -]?\d)/g) },
  { label: "Labelled identifying detail", find: byGroup(/\b(?:full name|name|birth[ -]?date|date of birth|dob|birthday|post[ -]?code|account number|reference number)[ \t]*(?::|=)[ \t]*([^\s\[\]<>,;][^\r\n,;\[\]<>]{0,100})/giu) },
  { label: "Labelled address", find: byGroup(/\b(?<!email )(?:(?:home|street|postal|mailing) )?address[ \t]*(?::|=)[ \t]*([^\s\[\]<>;][^\r\n;\[\]<>]{0,150})/giu) },
  // The whole link, however long: a cut-off query could leave part of a secret behind (Astra roll-96 Q07 J01-10).
  { label: "Link with extra details", find: byGroup(/\b((?:https?:\/\/|www\.)[^\s<>"'?#]+[?#][^\s<>"']+)/giu) },
  { label: "UK postcode", find: findPostcodes },
  { label: "Street address", find: findStreetAddresses },
  { label: "School name", find: findSchools },
  { label: "Age or birthday", find: findAgesAndBirthdays },
  { label: "Health or medical detail", find: findHealthWords },
  { label: "Possible full name", find: findFullNames },
] as const;

export type Label = typeof rules[number]["label"];
export type Finding = TextSpan & { labels: Label[] };
export type PromptCheck =
  | { status: "complete"; findings: Finding[] }
  | { status: "empty" | "too-long" | "too-many-matches" | "incomplete" };

/** General words to put in place of a detail, so the AI still gets a readable sentence. First label wins. */
export const REPLACEMENTS: Record<Label, string> = {
  "Possible credential or code": "[removed]",
  "Email address": "[my email]",
  "Possible UK phone number": "[my number]",
  "Labelled identifying detail": "[removed]",
  "Labelled address": "our area",
  "Link with extra details": "[link]",
  "UK postcode": "our area",
  "Street address": "our street",
  "School name": "a school in our town",
  "Age or birthday": "[age]",
  "Health or medical detail": "[health need]",
  "Possible full name": "[name]",
};

/** What to do with each kind of detail. */
export const NEXT_STEP: Record<Label, string> = {
  "Possible credential or code": "Remove it. Never paste a password or code into an AI tool.",
  "Email address": "Leave it out, or write “my email”.",
  "Possible UK phone number": "Leave it out, or write “my number”.",
  "Labelled identifying detail": "Remove it, or swap it for a general word.",
  "Labelled address": "Write “our area” or “our town” instead.",
  "Link with extra details": "Leave the whole link out, or write “a link” instead.",
  "UK postcode": "Write “our area” or “our town” instead.",
  "Street address": "Write “our street” or “near our home” instead.",
  "School name": "Write “a school in our town” or “their secondary school” instead.",
  "Age or birthday": "Keep a rough age only if the AI needs it, like “my 11-year-old”. Leave out birthdays.",
  "Health or medical detail": "Keep it only if the AI needs it to help. If you keep it, take out names, schools and places.",
  "Possible full name": "Write “my son”, “my daughter” or “a friend” instead.",
};

export function checkPrompt(text: string): PromptCheck {
  if (text.length > MAX_PROMPT_LENGTH) return { status: "too-long" };
  if (!text.trim()) return { status: "empty" };

  // Unlike SC2's request analysis, quotation and URL contents are relevant here. Every swap keeps the length.
  const normalised = text.replace(/[‐‑–]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, "\"")
    .replace(/[\u00a0\u202f]/g, " ");
  const hits: Finding[] = [];
  for (const { label, find } of rules) {
    for (const span of find(normalised)) {
      if (sliceTextSpan(text, span) === null) return { status: "incomplete" };
      hits.push({ ...span, labels: [label] });
      if (hits.length > MAX_MATCHES) return { status: "too-many-matches" };
    }
  }

  hits.sort((first, second) => first.start - second.start || second.end - first.end);
  const findings: Finding[] = [];
  for (const hit of hits) {
    const previous = findings[findings.length - 1];
    if (!previous || hit.start >= previous.end) {
      findings.push(hit);
    } else {
      previous.end = Math.max(previous.end, hit.end);
      previous.labels = [...new Set([...previous.labels, ...hit.labels])];
    }
  }
  return { status: "complete", findings };
}

/**
 * A password or code can run past what was highlighted ("Password is correct horse battery staple"), so it is never
 * replaced automatically: the adult removes the whole thing by hand (Astra roll-109 Q03 J01-6).
 */
export const byHandOnly = (finding: { labels: readonly Label[] }): boolean => finding.labels.includes("Possible credential or code");
export const BY_HAND = "Remove the whole password or code by hand. It may be longer than the highlight.";

export function replaceFinding(text: string, finding: TextSpan, replacement = "[removed]"): string {
  if (sliceTextSpan(text, finding) === null) return text;
  return text.slice(0, finding.start) + replacement + text.slice(finding.end);
}

/**
 * Words that bring the shared self-harm and suicide line, read from the whole text checked, never only from what another
 * detector found, so a plain sentence about suicide still gets it (Astra roll-96 Q07 J01-11).
 */
export const needsCrisisLine = (text: string): boolean => /self[- ]?harm|suicid/i.test(text);
