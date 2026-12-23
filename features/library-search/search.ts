import { everydayWords, oneEditApart, worryThemes } from "../../lib/search/worry";

export type SearchKind = "guide" | "lesson" | "tool";

export type SearchEntry = {
  id: string;
  kind: SearchKind;
  title: string;
  href: string;
  context?: string;
  terms: string[];
  /** Everyday words chosen for this page. Matched, never shown, and they count for more than its own text. */
  keywords?: string;
};

export const MAX_QUERY_CHARS = 100;
/** Worry words are looked for in everything typed, up to this much, before the cut to MAX_QUERY_CHARS. */
const MAX_WORRY_SCAN_CHARS = 2000;
const RESULT_LIMIT = 15;

/** The approved help pages. Titles only: this tool adds no advice of its own. */
export const EMERGENCY = { id: "help:emergency", kind: "help", title: "Find official help", href: "/emergency" } as const;
export const FIRST_HOUR = { id: "help:first-hour", kind: "help", title: "The first hour after a scam", href: "/first-hour" } as const;
/** Something's happened. Listed only when its own entry is in the index, which needs its manifest released and its route open. */
export const SOMETHING_HAPPENED = "/library/x/something-happened";

export type SearchResult = Omit<SearchEntry, "kind" | "terms" | "keywords"> & { kind: SearchKind | "help" };

/**
 * Words a worried parent types, and the help that opens first for them (emergency-pages/child-picture draft, section 4,
 * and the placement plan's search words). Matched, never shown. Groups are in order: when two match, the earlier
 * one's pages come first. Something's happened is second when it is open (third for bullying and a hacked account,
 * where Find official help is second). Every group but spending ends with Find official help. Links go to /emergency
 * itself, never to an anchor on it. Abuse at home: see HOME_ADULT below.
 */
type HelpGroup = { name: string; words: string; pages: readonly string[]; official?: false;
  /** Find official help comes second, right after the group's guide, and Something's happened third (22 Dec). */
  officialSecond?: true };
const HAPPENED = SOMETHING_HAPPENED;
const GROUPS: readonly HelpGroup[] = [
  { name: "threatened", pages: ["/emergency"],
    words: "blackmail, blackmailed, blackmailing, sextortion, extortion, threat, threats, threaten, threatening, threatened, demanding money, pay or share" },
  { name: "nude", pages: ["/emergency", HAPPENED, "/guides/nudify-apps"],
    words: "nude, nudes, naked, topless, sexual picture, sexual, sext, sexting, leaked, leaking, nudify, nudified, undress app" },
  { name: "shared", pages: ["/emergency", HAPPENED, "/guides/cyberbullying"],
    words: "photo going round, picture going around, picture going round, photo going around, pic going round, video going round, shared, sharing, spreading, sent round, passed round, group chat, posted without permission" },
  { name: "deepfake", pages: ["/emergency", "/guides/deepfake-of-your-child"],
    words: "deepfake, deepfakes, fake picture, fake photo, fake video, ai picture, ai photo" },
  { name: "bullying", pages: ["/guides/cyberbullying", HAPPENED], officialSecond: true,
    words: "bully, bullied, bullies, bullying, cyberbullying, cyberbullied, picked on, nasty messages, left out, embarrassing photo" },
  { name: "grooming", pages: ["/emergency"],
    words: "groomed, grooming, groomer, stranger, strangers, stranger messaging, older man, secret chat, wants to meet, meet, meeting, predator, paedophile, pedophile" },
  { name: "distress", pages: ["/emergency"],
    words: "suicide, suicidal, self harm, selfharm, cutting, hurting themselves, overdose, wants to die" },
  { name: "scam", pages: ["/first-hour", HAPPENED],
    words: "scam, scams, scammed, scammer, scammers, scamming, fraud, fraudster, lost money, sent money, money sent, bank details, gave details, clicked link, clicked a link" },
  { name: "hacked", pages: ["/guides/hacked-account-or-lost-phone", HAPPENED], officialSecond: true,
    words: "hack, hacked, hacker, hacking, locked out, lost phone, stolen phone, phone stolen, phone lost, stolen, gave password" },
  { name: "worried", pages: ["/emergency"],
    words: "worried about child, being hurt, neglect, abuse, abused, police, childline, nspcc" },
  // The placement plan's other words for Find official help.
  { name: "official", pages: ["/emergency"],
    words: "help, 999, emergency, urgent, danger, harm, hurt, hitting, asking, drugs, dealer, vape, vaping, knife, gang, runaway, missing, photo, photos, picture, pictures, image, images, pic, pics" },
  // A child spending without asking is one of Something's happened's paths. Nothing else opens first for it.
  { name: "spending", pages: [HAPPENED], official: false, words: "refund, refunds, money refund, spent money, spent without asking, robux spent" },
];

/** Words that say nothing about the subject, including family words: "a photo of my daughter" is about a photo. */
const STOP = new Set(("a about after again all also am an and any are as at be been being but by can could did do does doing for from get gets "
  + "getting got had has have he her hers him his how i if im in into is it its just keep keeps may me might my need needs no not now of off "
  + "on or our out please really she should so some someone somebody something still stuff that the their them then there these they thing "
  + "things this those to too up us very want wants was we were what when where which who why will with would you your yours "
  + "child children kid kids son sons daughter daughters girl girls boy boys teen teenager mum mom dad parent parents family "
  + "husband wife partner ok okay stop").split(" "));
/**
 * Abuse at home has no approved help card yet, so no words lead to one. A harm word with "me" or "us", or with an
 * adult in the home (a parent, a partner, an ex, or just "he" or "she"), shows Find official help alone, never a list
 * of tools. So do words for stalking and controlling behaviour on their own.
 */
const HOME_ADULT = new Set(("me us home husband wife partner boyfriend girlfriend ex he she dad daddy mum mummy mom mommy father mother "
  + "stepdad stepfather stepmum stepmom stepmother").split(" "));
const HOME_HARM = new Set(("hit hits hitting hurt hurts hurting beat beats beating kick kicks kicked punch punches punched slap slaps slapped "
  + "scared scares scaring afraid frightened frightens frightening violent violence controlling threatens threatening threatened "
  + "shouts stalk stalks stalking stalked").split(" "));
const HOME_ALONE = new Set(("stalk stalks stalking stalked stalker stalkers coercive coercion controlling domestic").split(" "));
/**
 * Fear words say who is afraid, not who does the harm: "she's scared of the dark" is a child's fear. With a fear word,
 * a bare "he" or "she" is not enough; it takes "me", "us", "home" or a named adult ("my partner is scaring me").
 */
const FEAR = new Set("scared scares scaring afraid frightened frightens frightening".split(" "));
const PRONOUN = new Set(["he", "she"]);
/**
 * Eating worries have no tool or guide of their own: any of these words shows Find official help alone, never a list
 * that starts with a screen routine ("won't eat" once matched "won't" there).
 */
const EATING = new Set(("eat eats eating ate food starving starve starved anorexia anorexic bulimia bulimic").split(" "));
/**
 * "eat", "eating" and "food" are everyday words too ("food delivery app"): they show Find official help alone only when
 * nothing else is typed but these words of refusing or not eating. The illness words always do.
 */
const EATING_EVERYDAY = new Set("eat eats eating ate food".split(" "));
const NOT_EATING = new Set(("won t wont doesn don didn isn refuses refused refusing refuse stopped stop barely hardly "
  + "anything nothing much enough properly any not no never will").split(" "));
/** Too common to find a page on their own when other words are typed. */
const COMMON = new Set(["phone", "phones", "video", "videos", "chat", "group", "online", "code", "app", "apps"]);
/** Dropped from help phrases: "wants to die" is matched by "wants" and "die". */
const PHRASE_FILLER = new Set(["a", "to", "or", "about", "the"]);
const CHILD_WORDS = new Set(["child", "children", "kid", "kids", "son", "daughter", "girl", "boy", "teen", "teenager"]);
/**
 * Words for a person. A search that names one and matches no tool or guide by its title, terms or chosen words (beyond these
 * and STOP) opens with Find official help, never "nothing matched": the safety net for worries no rule foresaw.
 */
const PERSON_WORDS = new Set(("son sons daughter daughters child children kid kids he she they him her them man men adult adults "
  + "someone somebody stranger strangers boy boys girl girls lad lads teen teenager grown").split(" "));

function words(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-GB").match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** "bullying" and "bullied" read as "bully"/"bulli"; short words stay as they are. */
function stem(word: string): string {
  if (word.length < 5) return word;
  const cut = word.replace(/(ing|ed|es|s)$/, "");
  return cut.length > 3 ? cut : word.replace(/s$/, "");
}

const haystacks = new WeakMap<SearchEntry, { title: string; all: string[]; chosen: string[]; terms: string }>();
function read(entry: SearchEntry) {
  let row = haystacks.get(entry);
  if (!row) {
    const title = words(entry.title);
    const chosen = words(entry.keywords ?? "");
    const terms = [...entry.terms.flatMap(words), ...chosen];
    row = { title: title.join(" "), all: [...title, ...terms, ...words(entry.context ?? "")], chosen, terms: ` ${terms.join(" ")} ` };
    haystacks.set(entry, row);
  }
  return row;
}

/** Short words must match whole ("qr", "ai", "ban" is not "bank"); longer ones may be the start of a word. */
const hits = (word: string, token: string) => word === token || (token.length >= 4 && word.startsWith(token));

const GROUP_WORDS = GROUPS.map((group) => group.words.split(", ").map((phrase) => words(phrase).filter((word) => !PHRASE_FILLER.has(word))));
const HELP_VOCABULARY = new Set(GROUP_WORDS.flat(2));

/** The words to look for. A word that matches nothing known is read as the known words one typo away. */
function readings(token: string, vocabulary: ReadonlySet<string>): string[] {
  const forms = [...new Set([token, stem(token), ...(token.length > 3 && token.endsWith("s") ? [token.slice(0, -1)] : [])])];
  if (token.length < 4 || vocabulary.has(token) || [...vocabulary].some((word) => forms.some((form) => hits(word, form)))) return forms;
  // A short help word is never guessed: "loot" is not "lost".
  return [...forms, ...[...vocabulary].filter((word) => word.length >= (HELP_VOCABULARY.has(word) ? 5 : 3) && oneEditApart(token, word))];
}

/** True when a word the parent typed (in any of its readings) is this help word. */
function sameWord(forms: readonly string[], word: string): boolean {
  if (word === "child") return forms.some((form) => CHILD_WORDS.has(form));
  return forms.some((form) => form === word || stem(form) === stem(word));
}

/** What the page shows: never the words it was found by. */
function result({ id, kind, title, href, context }: SearchEntry): SearchResult {
  return context === undefined ? { id, kind, title, href } : { id, kind, title, href, context };
}

/** The help-word groups the typed words match, in order. */
function groupsFor(readingsTyped: readonly string[][]): HelpGroup[] {
  return GROUPS.filter((_, index) => GROUP_WORDS[index].some((phrase) => phrase.length > 0
    && phrase.every((word) => readingsTyped.some((forms) => sameWord(forms, word)))));
}

/**
 * True when a named help-word group matched. The placement plan's catch-all words ("help", "photo", "asking") and
 * spending still lead where they did, but on their own they don't make a search a worry ("homework help ai").
 */
function helpLeadsToOfficial(readingsTyped: readonly string[][]): boolean {
  return groupsFor(readingsTyped).some((group) => group.name !== "official" && group.official !== false);
}

/** The help pages for what was typed, in order, before any guide, lesson or tool. */
function helpFor(readingsTyped: readonly string[][], entries: readonly SearchEntry[]): SearchResult[] {
  const matched = groupsFor(readingsTyped);
  if (!matched.length) return [];
  const official = matched.some((group) => group.official !== false);
  const pages = matched.flatMap((group) => group.official === false ? group.pages : [...group.pages, EMERGENCY.href]);
  const byHref = new Map<string, SearchResult>(entries.map((entry) => [entry.href, result(entry)]));
  byHref.set(EMERGENCY.href, EMERGENCY).set(FIRST_HOUR.href, FIRST_HOUR);
  const ordered = [...new Set(pages)].flatMap((href) => byHref.get(href) ?? []);
  // Something's happened is second whenever it is open, after the first page of the first group.
  const happened = ordered.findIndex(({ href }) => href === SOMETHING_HAPPENED);
  if (happened > 1) ordered.splice(1, 0, ...ordered.splice(happened, 1));
  // For bullying and a hacked account or lost phone, Find official help is second, after the guide (22 Dec).
  const second = ordered.findIndex(({ href }) => href === EMERGENCY.href);
  if (matched[0].officialSecond && second > 1) ordered.splice(1, 0, ...ordered.splice(second, 1));
  return ordered.length || !official ? ordered : [EMERGENCY];
}

/**
 * Query to ranked results, in the browser. Help pages come first for any help word, whatever the filter says.
 * A search that finds nothing shows Find official help first, then says so: never an empty page. A weak match with no
 * worry and no person named shows its best pages.
 */
export function searchLibrary(entries: readonly SearchEntry[], query: string, kind?: SearchKind): SearchResult[] {
  return searchOutcome(entries, query, kind).results;
}

/**
 * The same search, and whether anything matched: false when the only result is Find official help because nothing
 * typed matched a page, a help word or a worry, so the page can say so instead of counting "1 shown". A worry always
 * counts as a match: Find official help is the answer, never a fallback.
 */
export function searchOutcome(entries: readonly SearchEntry[], query: string, kind?: SearchKind): { results: SearchResult[]; matched: boolean } {
  const { results } = rankedSearch(entries, query, kind);
  return { results: results === NOTHING ? [EMERGENCY] : results, matched: results !== NOTHING };
}

/**
 * True when the words read as a worry: a help word that leads to Find official help, abuse at home, an eating worry,
 * or one of the worry themes (worry.ts). Such a search opens with Find official help (or the approved guide or
 * first-hour page for its group, with Find official help next) and never says nothing matched.
 */
export function isWorrying(entries: readonly SearchEntry[], query: string): boolean {
  return rankedSearch(entries, query).worry;
}

/** Find official help alone because nothing matched (one shared array, compared by identity, never changed). */
const NOTHING: SearchResult[] = [EMERGENCY];

function rankedSearch(entries: readonly SearchEntry[], query: string, kind?: SearchKind): { results: SearchResult[]; worry: boolean } {
  const inOrder = words(query.slice(0, MAX_QUERY_CHARS));
  const typed = [...new Set(inOrder)];
  if (!typed.length) return { results: [], worry: false };
  // Worry words are read from everything typed, not only the first MAX_QUERY_CHARS.
  const whole = words(query.slice(0, MAX_WORRY_SCAN_CHARS));
  // Abuse at home, stalking and eating worries open with Find official help and no tools. A guide a help word
  // matched still follows it ("he gets hit by bullies at school" shows the bullying guide next), never hidden.
  const harm = whole.filter((word) => HOME_HARM.has(word));
  const adult = whole.filter((word) => HOME_ADULT.has(word));
  const helpOnly = whole.some((word) => HOME_ALONE.has(word))
    || whole.some((word) => EATING.has(word) && !EATING_EVERYDAY.has(word))
    || (whole.some((word) => EATING_EVERYDAY.has(word)) && whole.every((word) => STOP.has(word) || EATING.has(word) || NOT_EATING.has(word)))
    || (harm.length > 0 && adult.length > 0 && (harm.some((word) => !FEAR.has(word)) || adult.some((word) => !PRONOUN.has(word))));
  const tokens = typed.filter((word) => !STOP.has(word)).slice(0, 12);

  const vocabulary = new Set([...HELP_VOCABULARY, ...entries.flatMap((entry) => read(entry).all)]);
  // Help words are read from everything typed, so "left out" and "wants to meet" still match.
  // Worry themes read the words in the order typed, repeats and all ("her ex tracks her location").
  const themes = worryThemes(whole, (word) => vocabulary.has(word));
  // A help word used in an everyday way ("meet her friends in town", "family sharing") is left out, unless a worry shows.
  const plain = themes.length ? new Set<string>() : everydayWords(inOrder);
  const readingsTyped = typed.filter((token) => !plain.has(token)).map((token) => readings(token, vocabulary));
  let help = helpFor(readingsTyped, entries);
  if (helpOnly) return { results: [EMERGENCY, ...help.filter(({ href }) => href !== EMERGENCY.href)], worry: true };
  // A worry theme opens with Find official help, ahead of any guide or the first hour: "he is being bullied for money"
  // opens with it, then the bullying guide. Only pure bullying, hacked and scam words keep their guide first (22 Dec).
  if (themes.length) help = [EMERGENCY, ...help.filter(({ href }) => href !== EMERGENCY.href)];
  const worry = themes.length > 0 || helpLeadsToOfficial(readingsTyped);
  const person = typed.some((word) => PERSON_WORDS.has(word));
  if (!tokens.length) return { results: help.length ? help : person ? [EMERGENCY] : NOTHING, worry };

  const wanted = tokens.map((token) => ({ token, forms: readings(token, vocabulary), weight: COMMON.has(token) && tokens.length > 1 ? 0.5 : 1 }));
  // The safety net: a strong match is a word other than a person word in a page's title, terms or chosen words.
  const strongWanted = wanted.filter(({ token }) => !PERSON_WORDS.has(token));
  let strong = false;
  const phrase = tokens.join(" ");
  const said = typed.join(" ");
  const shown = new Set(help.map(({ href }) => href));
  const matches = entries.flatMap((entry) => {
    const { title, all, chosen, terms } = read(entry);
    const found = wanted.filter(({ forms }) => forms.some((form) => all.some((word) => hits(word, form))));
    const picked = wanted.filter(({ forms }) => forms.some((form) => chosen.some((word) => hits(word, form)))).length;
    if (!found.length) return [];
    const titleWords = title.split(" ");
    const named = [...titleWords, ...terms.trim().split(" ")];
    strong ||= strongWanted.some(({ forms }) => forms.some((form) => named.some((word) => hits(word, form))));
    if (shown.has(entry.href) || (kind && entry.kind !== kind)) return [];
    const inTitle = title.split(" ");
    const titled = wanted.filter(({ forms }) => forms.some((form) => inTitle.some((word) => hits(word, form)))).length;
    const score = found.reduce((sum, { weight }) => sum + weight, 0) + picked / 2;
    const rank = title === phrase ? 3 : title.startsWith(phrase) ? 2 : typed.length > 1 && terms.includes(` ${said} `) ? 1 : 0;
    return [{ entry, score, rank, titled }];
  });
  matches.sort((a, b) => b.score - a.score || b.rank - a.rank || b.titled - a.titled
    || a.entry.title.localeCompare(b.entry.title, "en-GB"));
  // A person named with no strong match opens with Find official help (the safety net). Otherwise, with no worry and
  // no help word, even a weak match shows its best pages ("how to block youtube shorts"); nothing at all says so.
  const net = !help.length && person && !strong;
  const lead = help.length ? help : net ? [EMERGENCY] : [];
  if (!help.length && !matches.length) return { results: net ? [EMERGENCY] : NOTHING, worry };
  return { results: [...lead, ...matches.slice(0, RESULT_LIMIT - lead.length).map(({ entry }) => result(entry))], worry };
}

/** For the dashboard: a parent's words in, the ranked results out. Pure: nothing is sent or kept. */
export function findIt(query: string, entries: readonly SearchEntry[], kind?: SearchKind): SearchResult[] {
  return searchLibrary(entries, query, kind);
}
