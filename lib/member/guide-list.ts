/**
 * How each app guide is listed at /library/platforms: the name people know it by, one group, and other words they
 * might type. A test fails if a guide in the catalogue is missing here. A few free guides fill gaps in the catalogue.
 */
import { AI_TOOLS, APPS, CONSOLES, keys, DEVICES, type AiToolId, type DeviceId } from "../household/catalogue";
import type { Person } from "../household/state";

export const GUIDE_GROUPS = [
  "Devices and home Wi-Fi", "Chat and social", "Games and consoles", "Video and music", "AI", "School, photos, files and location",
] as const;

const [DEVICE, SOCIAL, GAMES, VIDEO, AI, SCHOOL] = GUIDE_GROUPS;
/** Every AI tool on the household map except the voice assistants, which have the smart speakers guide. */
const CHATBOTS = keys(AI_TOOLS).filter((id) => id !== "voice-assistant");
type Listing = { name: string; group: typeof GUIDE_GROUPS[number]; words?: string };

export const GUIDE_LIST: Record<string, Listing> = {
  "apple-screen-time": { name: "iPhone and iPad", group: DEVICE, words: "apple screen time ios phones tablet parental controls time limits bedtime downtime block apps websites porn adult content family sharing se x xr xs" },
  "google-family-link": { name: "Android phone and tablet", group: DEVICE, words: "google family link screen time samsung pixel galaxy phones chromebook parental controls time limits bedtime downtime block apps websites porn adult content" },
  "broadband-router": { name: "Home Wi-Fi and router", group: DEVICE, words: "wifi broadband internet filter block websites porn adult content bt sky virgin talktalk" },
  "windows-family-safety": { name: "Windows computer", group: DEVICE, words: "microsoft family safety pc computer laptop parental controls" },
  "mac-screen-time": { name: "Mac", group: DEVICE, words: "macbook macos imac apple computer laptop screen time" },
  "smart-speakers": { name: "Smart speakers", group: DEVICE, words: "alexa amazon echo dot google home nest mini assistant voice" },
  smartwatches: { name: "Smartwatches", group: DEVICE, words: "apple watch smart watch kids se" },
  chromebook: { name: "Chromebook", group: DEVICE, words: "google laptop computer" },
  "amazon-kids": { name: "Amazon Fire tablet", group: DEVICE, words: "amazon kids kids+ kindle parental controls hd" },
  "apple-ask-to-buy": { name: "Apple Ask to Buy", group: DEVICE, words: "iphone ipad app store purchases spending money approve" },
  "google-play": { name: "Google Play", group: DEVICE, words: "android app store purchases spending money approve" },

  snapchat: { name: "Snapchat", group: SOCIAL, words: "snap map" },
  instagram: { name: "Instagram", group: SOCIAL, words: "insta reels" },
  tiktok: { name: "TikTok", group: SOCIAL, words: "tik tok ticktock" },
  whatsapp: { name: "WhatsApp", group: SOCIAL, words: "whats app messages group chat" },
  discord: { name: "Discord", group: SOCIAL },
  reddit: { name: "Reddit", group: SOCIAL, words: "redit" },
  "pinterest-bereal": { name: "Pinterest and BeReal", group: SOCIAL, words: "be real" },
  signal: { name: "Signal", group: SOCIAL, words: "messages" },
  telegram: { name: "Telegram", group: SOCIAL, words: "messages" },
  "google-meet": { name: "Google Meet", group: SOCIAL, words: "video call" },
  gmail: { name: "Gmail", group: SOCIAL, words: "google email" },

  playstation: { name: "PlayStation", group: GAMES, words: "ps4 ps5 sony" },
  xbox: { name: "Xbox", group: GAMES, words: "x box one series x s 360 microsoft" },
  "nintendo-switch": { name: "Nintendo Switch", group: GAMES, words: "lite oled" },
  roblox: { name: "Roblox", group: GAMES, words: "robux" },
  minecraft: { name: "Minecraft", group: GAMES },
  fortnite: { name: "Fortnite", group: GAMES, words: "fortnight epic games vbucks v-bucks" },
  steam: { name: "Steam", group: GAMES, words: "valve deck" },
  "ea-account": { name: "EA account settings", group: GAMES, words: "ea accounts games fc fifa sims" },
  "ubisoft-connect": { name: "Ubisoft Connect account settings", group: GAMES, words: "ubisoft games" },
  "supercell-games": { name: "Supercell games", group: GAMES, words: "clash of clans clash royale brawl stars boom beach hay day" },
  // After the three it covers, so a console's own guide comes first.
  "game-consoles": { name: "Set up console controls", group: GAMES, words: "overview all consoles games playstation ps4 ps5 xbox nintendo switch parental controls" },

  youtube: { name: "YouTube", group: VIDEO, words: "you tube utube shorts" },
  "youtube-kids": { name: "YouTube Kids", group: VIDEO, words: "you tube utube" },
  "youtube-supervised": { name: "YouTube supervised accounts", group: VIDEO, words: "you tube utube" },
  twitch: { name: "Twitch", group: VIDEO, words: "twich livestream streaming" },
  netflix: { name: "Netflix", group: VIDEO, words: "netflicks" },
  "disney-plus": { name: "Disney+", group: VIDEO, words: "disney plus" },
  "prime-video": { name: "Prime Video", group: VIDEO, words: "amazon" },
  "apple-tv": { name: "Apple TV 4K", group: VIDEO, words: "apple tv box" },
  spotify: { name: "Spotify", group: VIDEO, words: "music podcasts" },

  "ai-chatbots": { name: "AI chatbots", group: AI, words: `chat gpt my ai artificial intelligence ${CHATBOTS.map((id) => AI_TOOLS[id].replace(/ \(.*\)/, "")).join(" ")}` },
  "ai-companions": { name: "AI companions", group: AI, words: "character ai replika talkie virtual friend girlfriend boyfriend" },
  "other-ai-apps": { name: "Other AI apps", group: AI, words: "copilot meta ai claude" },
  chatgpt: { name: "ChatGPT", group: AI, words: "chat gpt openai" },
  gemini: { name: "Google Gemini", group: AI },
  "microsoft-copilot": { name: "Microsoft Copilot", group: AI, words: "co-pilot" },
  khanmigo: { name: "Khanmigo", group: AI, words: "khan academy" },

  "school-devices": { name: "School laptops and tablets", group: SCHOOL, words: "school device laptop or tablet ipad chromebook" },
  "google-classroom": { name: "Google Classroom", group: SCHOOL, words: "homework" },
  "teams-education": { name: "Microsoft Teams for school", group: SCHOOL, words: "homework" },
  "google-photos": { name: "Google Photos", group: SCHOOL, words: "pictures" },
  "google-drive": { name: "Google Drive", group: SCHOOL, words: "docs files" },
  "google-maps-sharing": { name: "Google Maps location sharing", group: SCHOOL, words: "track where" },
};

/**
 * A maker's own help, for things we have no guide for that a related guide could be mistaken for. Shown in answers only.
 * No link where nobody could open the page to check it (Amazon's help, 26 Dec 2026): the words say what to look for.
 */
export const MAKER_HELP: Record<string, { name: string; href?: string; words: string }> = {
  "kindle-e-reader": { name: "Kindle e-reader: search Amazon’s help for “Create a Child Profile on Your Kindle E-Reader”.", words: "amazon kindle kids ereader paperwhite colorsoft scribe" },
  "epic-account": { name: "Epic Games account (Epic’s help)", href: "https://safety.epicgames.com/parental-controls", words: "epic games account store rocket league fall guys" },
};

/** Free guides on things the catalogue has no guide for. */
export const FREE_GUIDES = ["mac-screen-time", "smart-speakers", "smartwatches", "ai-companions", "other-ai-apps"] as const;
export const guideHref = (slug: string) => MAKER_HELP[slug] ? MAKER_HELP[slug].href : ((FREE_GUIDES as readonly string[]).includes(slug) ? `/guides/${slug}` : `/library/platforms/${slug}`);
export const guideName = (slug: string) => (MAKER_HELP[slug] ?? GUIDE_LIST[slug]).name;

/** Lower case, with accents and punctuation dropped, so "Wi-Fi", "wifi" and "wi fi" all match. */
const plain = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9+ ]/g, "").replace(/ +/g, " ").trim();
const squeezed = (text: string) => plain(text).replace(/ /g, "");

/** A letter missing, added, changed or swapped, so "watsapp" and "instgram" still find the app. */
function nearly(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, from: number) => x.slice(from);
  return rest(a, i + 1) === rest(b, i + 1) || rest(a, i) === rest(b, i + 1) || rest(a, i + 1) === rest(b, i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, i + 2) === rest(b, i + 2));
}

const SET_UP = "game-consoles";
const CONSOLE_GUIDES = ["playstation", "xbox", "nintendo-switch"];
const CONTROLS = /\bparent(al)? controls?\b/;
const MAKER = /^(apple|google|amazon|microsoft)$/;

/** Said by someone who wants help, not the name of anything. */
const PLEA = /\b(i |we )?(need |want )?help( me| us)?( with| on)?\b/;
/** Someone typing an emergency number wants the help, never a guide that happens to mention calls. */
const EMERGENCY = /(^| )(999|9 9 9|112|1 1 2|911|101|111|116 ?123|0[38]\d\d+)( |$)/;
/** Read from what was typed, before punctuation goes, so "999/112" and "08001111" count. Arabic and Persian digits too. */
const isEmergency = (query: string) => query.includes("🆘") || EMERGENCY.test(query.normalize("NFKD")
  .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) % 16)).replace(/\D+/g, " "));
const PHONE = /\b(android|samsung|galaxy|pixel|iphone|ipad)\b/;
const MODEL = /\d|^(fe|edge|xl|nord|ce|lite|open|xcover|gen|generation|z|fold|flip|note)$/;
const SAFETY = /^(safe|safer|safety|internet|stay|staying|keep|keeping)$/;

/** Words people add around a name: "tiktok app", "iphone 15 pro", "how to set up roblox". Dropped only if nothing matches. */
const EXTRA = /^(\d+|a|an|the|my|our|for|on|in|to|how|set|up|setup|app|apps|game|games|guide|settings|pro|max|mini|plus|air|new|old|child|childs|son|sons|daughter|daughters|kid|kids|children|childrens|online|what|are|is|and|ultra|[as]\d+|\d+e)$/;

export function findGuides(slugs: readonly string[], query: string): string[] {
  if (isEmergency(query)) return [];
  // "Roblox parental controls" means the Roblox guide. Without a name ("my kids parental controls"), or with only a
  // maker's ("Apple parental controls"), it means the phone, tablet and computer settings.
  const said = plain(query).replace(PLEA, " ").replace(/\bvideo (?=games?\b)/, "").replace(/\bone ?plus\b/, "android phone")
    .replace(/\bz (fold|flip)\b/, "galaxy").replace(/\b(iphone|ipad|pixel|galaxy)(?=\d)/, "$1 ").split(" ").filter(Boolean);
  // "Galaxy A55 5G" and "Pixel 8a" are any Galaxy and any Pixel: every phone of a make has the same settings.
  const words = PHONE.test(said.join(" ")) ? said.filter((word) => !MODEL.test(word)) : said;
  const named = words.join(" ").replace(CONTROLS, " ").split(" ").filter(Boolean);
  const none = noGuide(query);
  if (none) return slugs.filter((slug) => slug === none.general);
  const which = askWhich(query);
  if (which) return which === ASK_WHICH["pc-games"] ? slugs.filter((slug) => slug === "windows-family-safety") : [];
  const game = namedGame(query);
  if (game) return withSetUp(search(slugs, game));
  const names = named.filter((word) => !EXTRA.test(word));
  if (names.some((word) => /^safe/.test(word)) && names.every((word) => SAFETY.test(word))) return []; // "Online safety" isn't Microsoft Family Safety.
  if (names.join() === "x") return []; // The app that was Twitter, which we have no guide for. Not Xbox.
  if (named.length === words.length) return withSetUp(search(slugs, words.join(" ")));
  if (names.every((word) => MAKER.test(word))) return search(slugs, [...names, "parental controls"].join(" "));
  return withSetUp(search(slugs, named.join(" ")));
}

/** A console's own guide is about the choices. The steps are in one guide for all three, so that always comes first. */
const withSetUp = (found: string[]) => found.length && CONSOLE_GUIDES.includes(found[0])
  ? [SET_UP, ...found.filter((slug) => slug !== SET_UP)] : found;

/** "PC games" could be any of several services, so the answer asks which one, as the child's own list does. */
const PC_GAMES = /\b(pc|computer|laptop) (games?|gaming)\b|\b(games?|gaming) (on |for )?(a |the |my )?(pc|computer|laptop)\b/;
/**
 * "Roblox games on PC" names the game, so it means that game's guide and not the question. Only games, and the two
 * places people talk about them, count: "block pc games" mustn't open whatever guide mentions blocking.
 */
const PLAYED = [...Object.keys(GUIDE_LIST).filter((slug) => GUIDE_LIST[slug].group === GAMES), "discord", "twitch"];
const NOT_A_GAME = /^(accounts?|settings?|consoles?|controls?|parental|connect|store|overview|games?|gaming|play|playing|switch|battle|royale|stars?|league|series|beach|guys|fall|video)$/;
const WHOLE_NAMES = /\b(fall guys|rocket league|boom beach|brawl stars|clash royale|clash of clans|hay day)\b/;
function namedGame(query: string): string | undefined {
  if (!PC_GAMES.test(plain(query))) return undefined;
  const whole = WHOLE_NAMES.exec(plain(query));
  if (whole) return whole[0];
  const game = plain(query).split(" ").filter((word) => (word.length > 3 || word === "ea") && !NOT_A_GAME.test(word) && !EXTRA.test(word) &&
    match(PLAYED, word).some((slug) => slug !== "kindle-e-reader")).join(" ");
  return game && match(PLAYED, game).length ? game : undefined;
}

/** A voice assistant can be on a speaker, a phone or a tablet, so that is asked too. */
const VOICE = /\b(voice|google) assistants?\b/;
export const askWhich = (query: string) => noGuide(query) || isEmergency(query) ? undefined : VOICE.test(plain(query)) ? ASK_WHICH["voice-assistant"]
  : PC_GAMES.test(plain(query)) && !namedGame(query) ? ASK_WHICH["pc-games"] : undefined;

/**
 * Products with no guide whose names sit close to one that has. Their own name says so, or a parent could take another
 * product's guide for theirs. `general`: a guide that helps in part, shown apart as general advice.
 */
const NO_GUIDE: { is: RegExp; name: string; general?: string }[] = [
  { is: /\bgoogle ?pay\b|\bg ?pay\b/, name: "Google Pay" },
  { is: /\bgoogle ?voice\b(?! assist)/, name: "Google Voice" },
  { is: /\bsky ?kids\b/, name: "Sky Kids" },
  { is: /\bapple ?tv ?(app\b|plus\b|\+)/, name: "the Apple TV app" },
  { is: /\bpc ?game ?pass\b|\bgame ?pass (on |for )?(a |the |my )?(pc|computer|laptop)\b/, name: "PC Game Pass", general: "windows-family-safety" },
  { is: /\bgrok\b/, name: "Grok", general: "ai-chatbots" },
  { is: /\bperplexi?ty\b/, name: "Perplexity", general: "ai-chatbots" },
  { is: /\bspotify ?kids\b/, name: "Spotify Kids" },
  { is: /\bsamsung ?kids\b/, name: "Samsung Kids", general: "google-family-link" },
  { is: /\bkhan ?(academy ?)?kids\b/, name: "Khan Academy Kids" },
  { is: /\bmeet ?me\b/, name: "MeetMe" },
  { is: /\bgoogle ?play ?games\b/, name: "Google Play Games" },
  { is: /\bconnect ?(4|four)\b/, name: "Connect 4" },
];
export function noGuide(query: string) {
  if (isEmergency(query)) return undefined;
  const asked = plain(query).split(" ").map((word) => nearly(word, "perplexity") ? "perplexity" : word).join(" ");
  return NO_GUIDE.find(({ is }) => is.test(asked));
}

function search(slugs: readonly string[], query: string): string[] {
  const found = match(slugs, query);
  if (found.length) return found;
  const words = plain(query).split(" ").filter(Boolean);
  const kept = words.filter((word) => !EXTRA.test(word));
  if (!kept.length) return found;
  const again = kept.length < words.length ? match(slugs, kept.join(" ")) : found;
  const named = kept.filter((word) => !/^(pc|computer|laptop)$/.test(word)); // "roblox on pc", but never "my laptop"
  if (again.length || named.length === kept.length) return again;
  // Only an app named that way: "laptop time limits" mustn't open a phone's guide because it mentions time limits.
  return match(slugs, named.join(" ")).filter((slug) => slug === "epic-account" || PLAYED.includes(slug) || named.some((word) => inside(guideName(slug), word)));
}

/** Found from the start of a word, so "wifi" is in "Home Wi-Fi" but "ring" is not in "sharing". */
const inside = (text: string, wanted: string) =>
  plain(text).split(" ").some((_, i, all) => all.slice(i).join("").startsWith(wanted));

/** Guides whose name starts with the words come first, then a match anywhere in the name, then other words. */
function match(guides: readonly string[], query: string): string[] {
  const slugs = [...Object.keys(MAKER_HELP), ...Object.keys(GUIDE_LIST).filter((slug) => guides.includes(slug))];
  const wanted = squeezed(query);
  if (!wanted) return [];
  const parts = plain(query).split(" ").filter(Boolean);
  const rank = (slug: string) => {
    // A maker's help is found by the product, never by the words that explain it ("help", "search", "child").
    const { name, words = "" } = MAKER_HELP[slug] ? { name: slug.replace(/-/g, " "), words: MAKER_HELP[slug].words } : GUIDE_LIST[slug];
    const own = squeezed(name);
    if (own.startsWith(wanted) || squeezed(slug) === wanted) return 0;
    if (wanted.length > 2 && inside(name, wanted)) return 1;
    const all = plain(`${name} ${slug.replace(/-/g, " ")} ${words}`).split(" ");
    if (parts.every((part) => all.some((word) => word.startsWith(part)))) return 2;
    return inside(words, wanted) && wanted.length > 3 ? 3 : -1;
  };
  const found = slugs.map((slug, i) => ({ slug, i, at: rank(slug) })).filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at || a.i - b.i).map(({ slug }) => slug);
  // Only when nothing matches, and only for longer words, so a slip never pushes a real match down.
  if (found.length || wanted.length < 6) return found;
  // A maker's help is matched on its first word alone ("kindle"), or "locket" would open Rocket League's.
  return slugs.filter((slug) => (MAKER_HELP[slug] ? [slug.split("-")[0]] : [squeezed(guideName(slug)), ...plain(`${guideName(slug)} ${GUIDE_LIST[slug].words ?? ""}`).split(" ")])
    .some((word) => word.length > 5 && nearly(wanted, word)));
}

/** Phones, iPads and school devices open the same guide as the household plan (lib/household/plan.ts). */
const DEVICE_GUIDES: Partial<Record<DeviceId, string>> = {
  iphone: "apple-screen-time", ipad: "apple-screen-time", "android-phone": "google-family-link",
  mac: "mac-screen-time", windows: "windows-family-safety", chromebook: "chromebook", "school-device": "school-devices",
  playstation: "playstation", xbox: "xbox", switch: "nintendo-switch",
};

/** AI tools with a guide of their own, or one that names them. The AI chatbots guide is added after these for any of them. */
const AI_GUIDES: Partial<Record<AiToolId, string>> = {
  chatgpt: "chatgpt", gemini: "gemini", copilot: "microsoft-copilot", "character-ai": "ai-companions",
  "meta-ai": "other-ai-apps", claude: "other-ai-apps",
};

type Which = { question: string; options: { slug: string; label: string }[] };
/** One choice on the map that could be several things: ask which, so no guide looks as if it was picked for them. */
const ASK_WHICH: Partial<Record<DeviceId | "voice-assistant", Which>> = {
  "voice-assistant": { question: "Where do they use it?", options: [
    { slug: "smart-speakers", label: "Alexa or Google speaker" }, { slug: "apple-screen-time", label: "iPhone or iPad settings" },
    { slug: "google-family-link", label: "Android settings" }] },
  "android-tablet": { question: "Which tablet do they use?", options: [
    { slug: "google-family-link", label: "Android tablet" }, { slug: "amazon-kids", label: "Fire tablet" }] },
  "pc-games": { question: "Which service do they play on?", options: [
    { slug: "steam", label: "Steam" }, { slug: "epic-account", label: MAKER_HELP["epic-account"].name },
    { slug: "ea-account", label: "EA" }, { slug: "ubisoft-connect", label: "Ubisoft Connect" }] },
};

/** What one person uses, in the names the household map uses. One entry a guide, apps first; then what to ask about; the rest have no guide. */
export function guidesFor(person: Pick<Person, "apps" | "devices" | "ai">) {
  const found = new Map<string, string[]>();
  const missing: string[] = [];
  const unsure: (Which & { device: string })[] = [];
  const add = (slug: string | null | undefined, label: string) => {
    if (!slug) return;
    const labels = found.get(slug);
    if (!labels) found.set(slug, [label]);
    else if (!labels.includes(label)) labels.push(label);
  };
  for (const app of person.apps) {
    const { guide, label } = APPS[app];
    if (guide) add(guide, label); else missing.push(label);
  }
  if (person.ai.includes("voice-assistant")) unsure.push({ device: AI_TOOLS["voice-assistant"], ...ASK_WHICH["voice-assistant"]! });
  for (const id of person.ai) if (AI_GUIDES[id]) add(AI_GUIDES[id], GUIDE_LIST[AI_GUIDES[id]].name);
  // The general guide doesn't cover these two by name, so the card says there's no guide for them as well.
  for (const id of person.ai) if (id === "grok" || id === "perplexity") missing.push(AI_TOOLS[id]);
  if (person.ai.some((id) => id !== "voice-assistant")) add("ai-chatbots", GUIDE_LIST["ai-chatbots"].name);
  // The set-up steps for all three consoles are in one guide, so it comes before each console's own.
  if (CONSOLES.some((id) => id !== "pc-games" && person.devices.includes(id))) add(SET_UP, GUIDE_LIST[SET_UP].name);
  for (const device of person.devices) {
    const which = ASK_WHICH[device];
    if (which) unsure.push({ device: DEVICES[device], ...which });
    else add(DEVICE_GUIDES[device], DEVICES[device]);
  }
  return { unsure, guides: [...found].map(([slug, labels]) => ({ slug, label: list(labels) })), missing };
}

export const list = (items: readonly string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
