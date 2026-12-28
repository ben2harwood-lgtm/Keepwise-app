import { everydayWords, fuzzyWorryWord, nearThemeWord, oneEditApart, searchSignals } from "../../lib/search/worry";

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
/**
 * How much a search box takes (Astra B02, J02-5). Page matching reads only the first MAX_QUERY_CHARS, but worry words are
 * read from all of it, so the box must not cut a long search at MAX_QUERY_CHARS.
 */
export const MAX_INPUT_CHARS = MAX_WORRY_SCAN_CHARS;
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
 * one's pages come first. Something's happened is second when it is open. For a hacked account or a lost or stolen
 * phone it is first, with Find official help second (PLAN.md); for bullying Find official help is first and Something's
 * happened second (PLAN.md: "Search puts it first for both, with Something's happened second"). While it is closed,
 * the bullying and hacked guides lead with Find official help second. Every group but spending ends with Find official
 * help. Links go to /emergency itself, never to an anchor on it. Abuse at home: see HOME_ADULT below.
 */
type HelpGroup = { name: string; words: string; pages: readonly string[]; official?: false;
  /** Find official help comes second, right after the group's guide, and Something's happened third (22 Dec). */
  officialSecond?: true };
const HAPPENED = SOMETHING_HAPPENED;
const GROUPS: readonly HelpGroup[] = [
  { name: "threatened", pages: ["/emergency"],
    words: "blackmail, blackmailed, blackmailing, sextortion, extortion, threat, threats, threaten, threatening, threatened, demanding money, pay or share" },
  { name: "nude", pages: ["/emergency", HAPPENED, "/guides/ai-photo-apps"],
    words: "nude, nudes, naked, topless, sexual picture, sexual, sext, sexting, leaked, leaking, nudify, nudified, undress app, noodz, noods, nudez" },
  { name: "shared", pages: ["/emergency", HAPPENED, "/guides/cyberbullying"],
    words: "photo going round, picture going around, picture going round, photo going around, pic going round, video going round, shared, sharing, spreading, sent round, passed round, group chat, posted without permission" },
  { name: "deepfake", pages: ["/emergency", "/guides/picture-help"],
    words: "deepfake, deepfakes, fake picture, fake photo, fake video, ai picture, ai photo, edited picture, edited photo, edited pic, edited image, edited video, photoshopped, face swap, face swapped, swapped face" },
  { name: "bullying", pages: ["/guides/cyberbullying", HAPPENED], officialSecond: true,
    words: "bully, bullied, bullies, bullying, cyberbully, cyberbullying, cyberbullied, picked on, nasty messages, left out, embarrassing photo" },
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
  + "husband wife partner ok okay stop "
  // Apostrophe fragments: "she's" reads "she" + "s", "won't" reads "won" + "t" (23 Dec, sixth review).
  + "s t m d ll re ve").split(" "));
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
 * Too common to make a search ordinary on their own (23 Dec, fifth review): "he checks my phone" matched the hacked
 * guide through "phone" alone. A search is ordinary only through a distinctive word: an app, game, device or platform
 * name, or a page's own topic word.
 */
const GENERIC = new Set(("phone phones mobile mobiles money cash message messages messaging text texts texting help helping helps "
  + "friend friends mate mates school schools home house talk talks talking chat chats chatting online internet app apps video videos "
  + "photo photos picture pictures pic pics image images group groups people person life family time day days night nights week "
  + "weeks year years old settings setting set matter way ways use using used make making made find see look looking away off get "
  + "turn more").split(" "));
/** Devices and platforms named only in a page's description ("an iPhone or iPad", "Android and Chromebooks"). */
const DEVICES = new Set(("iphone iphones ipad ipads ipod android tablet tablets laptop laptops chromebook chromebooks computer pc mac "
  + "macbook imac macos console consoles router wifi broadband smartphone smartwatch smartwatches echo dot speaker speakers kindle "
  + "alexa tv television telly switch xbox playstation "
  + "ps4 ps5 nintendo browser chrome safari google microsoft apple samsung").split(" "));
/**
 * App, game, service and platform names (with DEVICES), which an ordinary how-to may name. Kept small on purpose:
 * chat sites that only pair strangers are left out.
 */
const APPS = new Set(("snapchat instagram tiktok roblox discord whatsapp fortnite epic youtube minecraft reddit twitch steam "
  + "pinterest bereal netflix disney prime amazon fire signal telegram chatgpt gemini copilot khanmigo ea ubisoft supercell "
  + "spotify gmail classroom teams facebook messenger imessage facetime zoom bbc iplayer siri claude windows family link "
  // Monitoring apps, named in the Honest guide to monitoring apps' search words (After Astra).
  + "qustodio bark").split(" "));
/**
 * How-to and setup words (23 Dec, sixth review). A search is ordinary only when every word, after stop words, the
 * asker, their child, a bare pronoun and app or device names, is one of these. Any other word puts Find official help
 * first, with the matched pages after it. Built by hand and kept small: add a word only when an everyday search needs
 * it and it has no worrying reading. Page topic words are here too, picked by hand from each page's own words.
 */
const HOWTO = new Set((
  // Setting up and controls.
  "settings setting set setup up block unblock limit limits limited time times screen turn off on filter "
  + "filters install uninstall account accounts privacy private location sharing share password passwords passcode pin "
  + "lock reset update updates approve approval purchase purchases buy cost costs price free safe search restrict "
  + "restricted restriction restrictions mode guide guides how what which best new first phone phones tablet tablets "
  + "console consoles laptop laptops wifi router parental control controls age ages rating ratings rated year years old "
  + "olds use using make work working allowed allow enable disable profile profiles app apps download downloaded "
  + "downloads see check change find get ask lock login log sign id forgotten forgot email emails schedule downtime "
  + "bedtime weekend weekends hours minutes much many two factor authentication 2fa strong multiplayer chat comments "
  + "autoplay shorts map explicit maturity mature content kids video plus online in game games gaming help "
  // Page topics, picked from each page's own words.
  + "homework school ai chatbot chatbots spending spend money pocket robux vbucks birthday christmas lesson lessons course "
  + "courses programme programmes step steps plan start membership subscription cancel renew renewal billing receipt "
  + "unsubscribe reminder reminders backup back copy save restore code word codeword carer babysitter childminder "
  + "independence agreement decision groups group delete hide website websites site sites history pop popups ups buying "
  + "put streak streaks refund refunds loot box night tonight won rules paper print practise practice "
  + "conversation nightmares scary next sheet changed changes changing myself monitoring monitor homes songs music "
  // After Astra (flow and design reviews): everyday words that led with help.
  + "routine routines household watch watches add another second room bedroom minimum play "
  // Eighth review (25 Dec): adding a child, school years and printing.
  + "adding secondary primary printable printed printout").split(" "));
/**
 * Words for Family updates that describe a person once anyone is named: "what's changed" is the updates page, "he's
 * changed" is a worry (sixth review). Plain only in a search that names no one.
 */
const PERSONLESS = new Set(["changed", "changes", "changing"]);
/** Short names a distinctive match may use, though under three letters. */
const SHORT_NAMES = new Set(["ai", "tv", "pc", "ea"]);

/** The placement plan's catch-all help words: they lead an unclear search, but not an ordinary one ("homework help with ai"). */
const CATCH_ALL = new Set(["help", "photo", "photos", "picture", "pictures", "image", "images", "pic", "pics", "asking"]);
/** Worry themes (lib/search/worry.ts) that show Find official help and help pages alone, never a list of tools (Astra B02, J02-6). */
const HELP_ONLY_THEMES = new Set(["stalking and following", "control at home", "eating", "being watched or located"]);
/** The SOS button emoji (U+1F198), read on its own whatever words come with it (Astra R41, J01-2). */
const SOS = /\u{1F198}/u;
/**
 * Danger symbols read the same way as SOS, whatever words come with them (Astra Q18, J01-8): the knife and dagger (the
 * written "knife" is already a help word), drop of blood, pistol (the written "gun" is a violence theme) and pill (an
 * overdose). "xbox settings 🔪🩸" is never an ordinary search.
 */
const DANGER = /[\u{1F52A}\u{1F5E1}\u{1FA78}\u{1F52B}\u{1F48A}]/u;
/** The account guide: someone in a parent's phone or accounts is what it answers, so those themes still list it. */
const ACCOUNT_GUIDE = "/guides/hacked-account-or-lost-phone";
/** Help groups whose own guide or page comes before Find official help when nothing else worrying is typed (22 Dec). */
const OWN_FIRST = new Set(["bullying", "hacked", "scam"]);

/**
 * The nudify and deepfake guides answer image abuse. Catch-all picture words ("photo cleaner") and "leak" ("leak watch")
 * don't list them on their own: they need one of these words, or "ai" beside a picture word (After Astra).
 */
const IMAGE_PAGES = new Set(["/guides/ai-photo-apps", "/guides/picture-help"]);
const IMAGE_ABUSE = new Set(("nude nudes naked topless sexual sext sexting nudify nudified undress undressed undressing deepfake "
  + "deepfakes fake faked explicit blackmail blackmailed blackmailing sextortion porn "
  // Eighth review (25 Dec): "edited picture of my son", "leaked photos".
  + "edited leaked swap swapped photoshopped noodz noods nudez").split(" "));
const PICTURE = new Set(["photo", "photos", "picture", "pictures", "pic", "pics", "image", "images", "video", "videos", "selfie", "selfies"]);
function imageAbuse(typed: readonly string[]): boolean {
  return typed.some((word) => IMAGE_ABUSE.has(word)) || (typed.includes("ai") && typed.some((word) => PICTURE.has(word)));
}

/**
 * The Hi Mum and parcel text guides answer scam texts. "message" and "text" alone ("a 25yr old messaging her") don't list
 * them: they need "hi mum", a parcel or delivery word, a new number or a scam word (eighth review, 25 Dec).
 */
const SCAM_TEXT_PAGES = new Set(["/guides/hi-mum-texts", "/guides/parcel-texts"]);
const SCAM_TEXT = new Set(("mum mom mam mummy mommy number numbers parcel parcels delivery deliveries courier fee fees royal evri dpd "
  + "hermes scam scams scammed scammer scammers scamming fraud fraudster phishing smishing").split(" "));
function scamText(typed: readonly string[]): boolean {
  return typed.some((word) => SCAM_TEXT.has(word) || SCAM_TEXT.has(stem(word)));
}

/**
 * Other names for a device whose page's title names it another way: "ps5" is the PlayStation guide, "switch" the
 * Nintendo Switch guide, "macbook" the Mac guide (eighth review, 25 Dec). Matched to the page's lead word.
 */
const LEAD_NAMES: ReadonlyMap<string, string> = new Map([["ps4", "playstation"], ["ps5", "playstation"], ["psn", "playstation"],
  ["switch", "nintendo"], ["macbook", "mac"], ["macbooks", "mac"], ["imac", "mac"], ["macos", "mac"]]);

/**
 * A child's age ("a 12 year old", "8 year olds", "aged 9") says who a page is for, not what it is about: its words
 * never match page words by themselves (After Astra: "year" read as "fear" found practice, "old" found Clean up what's
 * public). An adult's age beside a child or an app is a worry theme (lib/search/worry.ts), read separately.
 */
const AGE_WORDS = new Set(["year", "years", "yr", "yrs", "yo", "old", "olds", "aged", "month", "months"]);
function ageTokens(inOrder: readonly string[]): Set<string> {
  const age = inOrder.some((word, i) => /^\d{1,2}$/.test(word)
    && (AGE_WORDS.has(inOrder[i + 1] ?? "") || inOrder[i - 1] === "aged" || inOrder[i - 1] === "age"))
    || inOrder.some((word, i) => (word === "year" || word === "years") && (inOrder[i + 1] === "old" || inOrder[i + 1] === "olds"));
  return age ? new Set(inOrder.filter((word) => AGE_WORDS.has(word) || /^\d{1,2}$/.test(word))) : new Set();
}

/** The first word of a page's title that names it, skipping stop words: "Xbox", "Instagram — the settings that matter". */
function leadWord(title: string): string | undefined {
  return words(title).find((word) => !STOP.has(word) && word !== "your");
}

/** True when a word may stand in an ordinary how-to: a stop word, an app or device name, a how-to word or a small number. */
function plainWord(word: string): boolean {
  // A past tense is something that happened ("she turned off", "he blocked me"), so it never reads as a how-to word by its stem.
  const forms = [word, ...(word.endsWith("ed") ? [] : [stem(word)]), ...(word.length > 3 && word.endsWith("s") ? [word.slice(0, -1)] : [])];
  if (/^\d{1,2}$/.test(word) || forms.some((form) => STOP.has(form) || APPS.has(form) || DEVICES.has(form) || HOWTO.has(form))) return true;
  // A typo of a longer app or device name ("roblx") is still that name.
  return word.length >= 4 && [...APPS, ...DEVICES].some((name) => name.length >= 5 && oneEditApart(word, name));
}

function words(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-GB").match(/[\p{L}\p{N}]+/gu) ?? [];
}

/** "bullying" and "bullied" read as "bully"/"bulli"; short words stay as they are. */
function stem(word: string): string {
  if (word.length < 5) return word;
  const cut = word.replace(/(ing|ed|es|s)$/, "");
  return cut.length > 3 ? cut : word.replace(/s$/, "");
}

const haystacks = new WeakMap<SearchEntry, { title: string; all: string[]; chosen: string[]; terms: string; distinct: string[] }>();
function read(entry: SearchEntry) {
  let row = haystacks.get(entry);
  if (!row) {
    const title = words(entry.title);
    const chosen = words(entry.keywords ?? "");
    const terms = [...entry.terms.flatMap(words), ...chosen];
    const all = [...title, ...terms, ...words(entry.context ?? "")];
    // Distinctive words: the title, the chosen words, short tags ("screen-time", "spending") and devices it names.
    const tags = entry.terms.map(words).filter((tag) => tag.length <= 3).flat();
    const distinct = [...new Set([...title, ...chosen, ...tags, ...all.filter((word) => DEVICES.has(word))])];
    row = { title: title.join(" "), all, chosen, terms: ` ${terms.join(" ")} `, distinct };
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
  // A word of 5 letters or more that the library doesn't know is read as the help words it begins ("groomin", eighth review).
  if (token.length >= 5 && !vocabulary.has(token) && !HOWTO.has(token)) {
    forms.push(...[...HELP_VOCABULARY].filter((word) => word !== token && word.startsWith(token)));
  }
  // A how-to word is never read as a typo ("best" is not "nest").
  if (token.length < 4 || vocabulary.has(token) || HOWTO.has(token) || [...vocabulary].some((word) => forms.some((form) => hits(word, form)))) return forms;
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
function helpFor(readingsTyped: readonly string[][], entries: readonly SearchEntry[], image = true): SearchResult[] {
  const matched = groupsFor(readingsTyped);
  if (!matched.length) return [];
  const official = matched.some((group) => group.official !== false);
  const pages = matched.flatMap((group) => group.official === false ? group.pages : [...group.pages, EMERGENCY.href]);
  const byHref = new Map<string, SearchResult>(entries.map((entry) => [entry.href, result(entry)]));
  byHref.set(EMERGENCY.href, EMERGENCY).set(FIRST_HOUR.href, FIRST_HOUR);
  const ordered = [...new Set(pages)].filter((href) => image || !IMAGE_PAGES.has(href)).flatMap((href) => byHref.get(href) ?? []);
  // Something's happened is second whenever it is open, after the first page of the first group.
  const happened = ordered.findIndex(({ href }) => href === SOMETHING_HAPPENED);
  if (happened > 1) ordered.splice(1, 0, ...ordered.splice(happened, 1));
  const move = (href: string, to: number) => {
    const at = ordered.findIndex((page) => page.href === href);
    if (at >= 0 && at !== to) ordered.splice(to, 0, ...ordered.splice(at, 1));
  };
  // A scam: the first hour, then Find official help, then Something's happened, open or closed (Astra B02, J02-4).
  if (matched[0].name === "scam") move(EMERGENCY.href, 1);
  else if (matched[0].officialSecond && happened >= 0) {
    // Open: a hacked account or lost or stolen phone leads with Something's happened, then Find official help; bullying
    // leads with Find official help, then Something's happened, then its guide (PLAN.md; After Astra).
    if (matched[0].name === "hacked") { move(SOMETHING_HAPPENED, 0); move(EMERGENCY.href, 1); }
    else { move(EMERGENCY.href, 0); move(SOMETHING_HAPPENED, 1); }
  } else if (matched[0].officialSecond) move(EMERGENCY.href, 1);
  // For bullying and a hacked account or lost phone with Something's happened closed, Find official help is second, after the guide (22 Dec).
  return ordered.length || !official ? ordered : [EMERGENCY];
}

/**
 * Query to ranked results, in the browser. Find official help comes first by default (23 Dec): only a clearly ordinary
 * search (every word a stop word, person word, app or device name or how-to word, a distinctive match, and no reveal
 * word, worry, feeling word or person beyond the asker, their child or a bare pronoun) shows its own pages first. Pure bullying, hacked and scam words keep their guide first, Find official help next.
 * Help pages stay first whatever the filter says. A search that finds nothing shows Find official help first, then
 * says so only when it names no one and shows no feeling or worry: never an empty page.
 */
export function searchLibrary(entries: readonly SearchEntry[], query: string, kind?: SearchKind): SearchResult[] {
  return searchOutcome(entries, query, kind).results;
}

/**
 * The same search, and whether anything matched: false when the only result is Find official help because nothing
 * typed matched a page, a help word or a worry, and no person or feeling word was typed, so the page can say so instead
 * of counting "1 shown". A worry, a person or a feeling always counts as a match: Find official help is the answer,
 * never a fallback.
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

function rankedSearch(entries: readonly SearchEntry[], typedQuery: string, kind?: SearchKind): { results: SearchResult[]; worry: boolean } {
  // "v bucks" is one word, as the gaming pages and the worry themes read it (eighth review).
  const query = typedQuery.replace(/\bv[\s-]+bucks\b/giu, "vbucks");
  const vocabulary = new Set([...HELP_VOCABULARY, ...entries.flatMap((entry) => read(entry).all)]);
  // A misspelt help or theme word more than a letter out, or of 4 letters, is read as it ("knif", "blkmail", eighth review recheck).
  const known = (word: string) => vocabulary.has(word) || HOWTO.has(word) || STOP.has(word) || APPS.has(word) || DEVICES.has(word);
  const spelt = (word: string) => fuzzyWorryWord(word, known) ?? word;
  const inOrder = words(query.slice(0, MAX_QUERY_CHARS)).map(spelt);
  const typed = [...new Set(inOrder)];
  // Worry words are read from everything typed, not only the first MAX_QUERY_CHARS.
  const whole = words(query.slice(0, MAX_WORRY_SCAN_CHARS)).map(spelt);
  // The SOS button emoji asks for help whatever else is typed ("xbox settings 🆘"): help first, never ordinary (Astra R41, J01-2).
  const sos = SOS.test(typedQuery) || DANGER.test(typedQuery);
  // No words at all: a picture of a feeling (an emoji) opens Find official help, never an empty list (Astra B02, J02-8).
  if (!whole.length) {
    if (/\p{Extended_Pictographic}/u.test(query)) return { results: [EMERGENCY], worry: true };
    return { results: [], worry: false };
  }
  // Abuse at home, stalking and eating worries open with Find official help and no tools. A guide a help word
  // matched still follows it ("he gets hit by bullies at school" shows the bullying guide next), never hidden.
  const harm = whole.filter((word) => HOME_HARM.has(word));
  const adult = whole.filter((word) => HOME_ADULT.has(word));
  const helpOnly = whole.some((word) => HOME_ALONE.has(word))
    || whole.some((word) => EATING.has(word) && !EATING_EVERYDAY.has(word))
    || (whole.some((word) => EATING_EVERYDAY.has(word)) && whole.every((word) => STOP.has(word) || EATING.has(word) || NOT_EATING.has(word)))
    || (harm.length > 0 && adult.length > 0 && (harm.some((word) => !FEAR.has(word)) || adult.some((word) => !PRONOUN.has(word))));
  const tokens = typed.filter((word) => !STOP.has(word)).slice(0, 12);

  // Help words are read from everything typed, so "left out" and "wants to meet" still match.
  // Worry themes, feeling words and person words read the words in the order typed, repeats and all ("her ex tracks her location").
  const signals = searchSignals(whole, (word) => vocabulary.has(word));
  const { themes } = signals;
  // A help word used in an everyday way ("meet her friends in town", "family sharing") is left out, unless a worry shows.
  const plain = themes.length ? new Set<string>() : everydayWords(whole);
  // Help groups, and whether a search is serious, are read from everything typed, not only the first MAX_QUERY_CHARS
  // that page matching reads: a scam typed after a long how-to still finds the first hour (Astra R41, J01-1).
  const kept = [...new Set(whole)].filter((token) => !plain.has(token));
  const readingsTyped = kept.map((token) => readings(token, vocabulary));
  const image = imageAbuse(whole);
  const scamTexts = scamText(whole);
  const help = helpFor(readingsTyped, entries, image);
  if (helpOnly) return { results: [EMERGENCY, ...help.filter(({ href }) => href !== EMERGENCY.href)], worry: true };
  const worry = sos || themes.length > 0 || signals.reveal || helpLeadsToOfficial(readingsTyped);
  // Worry words past the first MAX_QUERY_CHARS, after nothing in the first part: Find official help. Otherwise nothing.
  if (!typed.length) return worry ? { results: [EMERGENCY, ...help.filter(({ href }) => href !== EMERGENCY.href)], worry } : { results: [], worry };
  // Help groups beyond the catch-all words ("help", "photo") and spending.
  const beyond = groupsFor(kept.filter((token) => !CATCH_ALL.has(token)).map((token) => readings(token, vocabulary)));
  const serious = groupsFor(readingsTyped).filter((group) => group.official !== false
    && (group.name !== "official" || beyond.includes(group)));

  const ages = ageTokens(inOrder);
  const wanted = tokens.filter((token) => !ages.has(token))
    .map((token) => ({ token, forms: readings(token, vocabulary), weight: COMMON.has(token) && tokens.length > 1 ? 0.5 : 1 }));
  // An app or device named: its own page (the title's lead word) ranks first ("xbox settings" is the Xbox guide, not Discord).
  const named = wanted.filter(({ token }) => APPS.has(token) || DEVICES.has(token) || (token.endsWith("s") && DEVICES.has(token.slice(0, -1))));
  // A distinctive match: a typed word, not generic, in a page's title, chosen words, tags or named devices.
  const distinctWanted = wanted.filter(({ token }) => !GENERIC.has(token) && (token.length >= 3 || SHORT_NAMES.has(token)));
  // A phone for a child of a given age is a first-phone search ("phone for my 11 year old", eighth review).
  let distinct = ages.size > 0 && wanted.some(({ token }) => ["phone", "phones", "mobile", "smartphone", "tablet"].includes(token));
  const phrase = tokens.join(" ");
  const said = typed.join(" ");
  const shown = new Set(help.map(({ href }) => href));
  const matches = entries.flatMap((entry) => {
    const { title, all, chosen, terms, distinct: own } = read(entry);
    const found = wanted.filter(({ forms }) => forms.some((form) => all.some((word) => hits(word, form))));
    if (!found.length) return [];
    const picked = wanted.filter(({ forms }) => forms.some((form) => chosen.some((word) => hits(word, form)))).length;
    distinct ||= distinctWanted.some(({ forms }) => forms.some((form) => own.some((word) => hits(word, form))));
    if (shown.has(entry.href) || (kind && entry.kind !== kind) || (!image && IMAGE_PAGES.has(entry.href))
      || (!scamTexts && SCAM_TEXT_PAGES.has(entry.href))) return [];
    const inTitle = title.split(" ");
    const titled = wanted.filter(({ forms }) => forms.some((form) => inTitle.some((word) => hits(word, form)))).length;
    const lead = leadWord(entry.title);
    const owner = lead !== undefined
      && named.some(({ token, forms }) => LEAD_NAMES.get(token) === lead || forms.some((form) => hits(lead, form))) ? 1.5 : 0;
    const score = found.reduce((sum, { weight }) => sum + weight, 0) + picked / 2 + owner;
    // The whole search as typed, stop words and all, may be the title ("youtube kids" is YouTube Kids, eighth review).
    // So may a page's chosen words: "what's new" is Family updates, not the New-App Decision Builder.
    const rank = title === phrase || title === said ? 3 : said !== phrase && terms.includes(` ${said} `) ? 2.5
      : title.startsWith(phrase) ? 2 : typed.length > 1 && terms.includes(` ${said} `) ? 1 : 0;
    return [{ entry, score, rank, titled, owner }];
  });
  // On a tie, the named app or device's own page first ("ps5 parental controls", "switch time limits", eighth review).
  matches.sort((a, b) => b.score - a.score || b.owner - a.owner || b.rank - a.rank || b.titled - a.titled
    || a.entry.title.localeCompare(b.entry.title, "en-GB"));
  const pages = (room: number) => matches.slice(0, Math.max(0, room)).map(({ entry }) => result(entry));
  // Stalking, control at home, eating and being watched or located found by a theme show Find official help, the help pages, the named app
  // or device's own guide and the account guide, never an unrelated tool ("my husband reads my emails", "she skips meals
  // at school": Astra B02, J02-6).
  if (themes.some((theme) => HELP_ONLY_THEMES.has(theme))) {
    const rest = help.filter(({ href }) => href !== EMERGENCY.href);
    // Only the best of the named app's pages: "google maps" is the Maps guide, not every Google page (Astra R41, J01-4).
    const best = Math.max(...matches.filter(({ owner }) => owner > 0).map(({ score }) => score));
    const kept = matches.filter(({ entry, owner, score }) => (owner > 0 && score >= best) || entry.href === ACCOUNT_GUIDE).slice(0, Math.max(0, RESULT_LIMIT - 1 - rest.length));
    return { results: [EMERGENCY, ...rest, ...kept.map(({ entry }) => result(entry))], worry: true };
  }

  // Help first is the default (23 Dec, fifth and sixth reviews). A search is ordinary only when every word it reads is a
  // stop word, the asker, their child, a bare pronoun, an app or device name or a how-to word (plainWord), it matches a
  // page through a distinctive word, and it has no reveal word, worry theme, help word beyond the catch-all ones,
  // feeling word, or person but the asker, their own child or a bare pronoun (see searchSignals). Any other word, even
  // beside an app name ("my son hides his roblox chats"), puts Find official help first. An ordinary search shows its
  // pages, with Find official help once and last, also after a catch-all help word ("homework help with ai", Astra Q18 J01-6).
  const ordinary = distinct && signals.words.every(plainWord) && !(signals.person && signals.words.some((word) => PERSONLESS.has(word)))
    && !signals.reveal && !themes.length && !serious.length
    && !signals.feeling && !signals.other && !signals.aimed && !sos;
  if (ordinary) {
    const own = help.filter(({ href }) => href !== EMERGENCY.href);
    // Find official help is always on the list, once and last, beneath an ordinary search's own pages, also when a
    // catch-all help word was typed (Astra R41, J01-2; B02 J02-1; Q18 J01-6). shownResults keeps it in a shorter list.
    return { results: [...own, ...pages(RESULT_LIMIT - own.length - 1), EMERGENCY], worry };
  }
  // Pure bullying, hacked and scam words keep their guide or the first hour first, Find official help next (22 Dec),
  // unless a worry theme, a feeling word, a partner or someone acting on the asker shows ("he hacked my phone").
  // Only one such group, and no reveal word of its own ("i was hacked and i have a rope", "hacked and scammed"): Astra B02, J02-3.
  const ownFirst = serious.length === 1 && OWN_FIRST.has(serious[0].name) && !signals.revealBeyond((word) => HELP_VOCABULARY.has(word))
    && !themes.length && !signals.feeling && !signals.partner && !signals.aimed && !sos;
  if (ownFirst) return { results: [...help, ...pages(RESULT_LIMIT - help.length)], worry };
  // Anything else opens with Find official help, then the help pages and the best matching pages, and never says
  // nothing matched. Only an ordinary-looking search that matches nothing at all (no person, feeling or worry) does.
  const rest = help.filter(({ href }) => href !== EMERGENCY.href);
  // A word that begins, or is a letter away from, a help or theme word ("groomin", "stalkd") is read as a worry, never
  // as nothing matched (eighth review).
  const near = () => tokens.some((token) => nearThemeWord(token) || fuzzyWorryWord(token, known, true) !== undefined
    || (token.length >= 5 && !vocabulary.has(token)
      && [...HELP_VOCABULARY].some((word) => word.length >= 5 && word[0] === token[0] && (word.startsWith(token) || oneEditApart(token, word)))));
  if (!help.length && !matches.length && !worry && !signals.person && !signals.feeling && !signals.reveal) {
    return near() ? { results: [EMERGENCY], worry: true } : { results: NOTHING, worry };
  }
  return { results: [EMERGENCY, ...rest, ...pages(RESULT_LIMIT - 1 - rest.length)], worry };
}

/**
 * The first `room` results, with Find official help kept: when it falls past the end, as the last item of an ordinary
 * search may, it takes the last place shown (Astra Q18, J01-6). A worrying search already has it first, or second after its
 * own guide, so its order is never changed.
 */
export function shownResults<T extends { href: string }>(results: readonly T[], room: number): T[] {
  const at = results.findIndex(({ href }) => href === EMERGENCY.href);
  if (results.length <= room || at < 0 || at < room) return results.slice(0, room);
  return [...results.slice(0, Math.max(0, room - 1)), results[at]];
}

/** For the dashboard: a parent's words in, the ranked results out. Pure: nothing is sent or kept. */
export function findIt(query: string, entries: readonly SearchEntry[], kind?: SearchKind): SearchResult[] {
  return searchLibrary(entries, query, kind);
}
