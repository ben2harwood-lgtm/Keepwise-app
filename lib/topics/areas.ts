/**
 * The nine areas of family online life ("Everything KeepWise covers", plan of record "KeepWise Ultimate").
 * Names, lines and items are fixed by brief KW-AG-101; the AI-age line, links, free pages and Planned list are the
 * follow-up copy (Tier 1). `online-harms` lists only the topics cleared for public pages: the rest
 * wait for the safeguarding review (G2). Public copy only: never import member guide bodies here.
 */
import { LINE_FIXES } from "../safety/line-fixes";

export type Pillar = "Spot the fakes" | "Set up right and live well" | "Grow up AI-wise and online-wise";

export interface FreePage {
  href: string;
  label: string;
  note: string;
}

export interface TopicArea {
  slug: string;
  name: string;
  line: string;
  items: string[];
  /** Which of the three pillars the area sits under. */
  pillar: Pillar;
  /** What the AI age changes in this area. Calm and factual: no statistics, no outcome promises. */
  aiAge: string;
  /** Items that open a public page today, keyed by the item's text. */
  links?: Record<string, string>;
  /** Public pages that need no account when served. */
  free?: FreePage[];
  /** The route determines availability, but public pages never link into the library. */
  member?: { href: string; label: string };
  /** Future items without a destination. */
  planned?: string[];
}

const CODE_WORD: FreePage = { href: "/code-word", label: "Family code word and callback card", note: "Agree a word and a callback rule together, then print the cards." };
const FIRST_HOUR: FreePage = { href: "/first-hour", label: "The first hour after a scam", note: "Calm steps in order: your bank, your accounts, evidence, reporting." };
const PACT: FreePage = { href: "/family-pact", label: "Family AI & Trust Pact", note: "Five questions answered together, printed as one page for the fridge." };
const EMERGENCY: FreePage = { href: "/emergency", label: "Emergency signpost", note: "Who to contact right now, for each kind of situation." };
const FIRST_PHONE: FreePage = { href: "/start", label: "First-phone check", note: "Four questions, then a set-up plan made on your own device." };
const CHECKLIST: FreePage = { href: "/checklist", label: "Free first phone checklist", note: "What to do before the phone arrives, and in its first week." };

export const AREAS: readonly TopicArea[] = [
  {
    slug: "scams-and-money",
    name: "Scams, fraud and money",
    line: "Help checking messages before anyone pays, clicks or replies.",
    items: [
      "Checking a message",
      "The callback routine",
      "“Hi mum” and parcel texts",
      "Money muling",
      "Crypto and investment scams",
      "Dark patterns",
      "Loot boxes and in-game spending",
    ],
    pillar: "Spot the fakes",
    aiAge: "AI can copy a voice and write a message with no spelling mistakes, so the old tells are fading. What still works is a family routine: stop, then call back on a number you already have.",
    links: { "The callback routine": "/code-word", "“Hi mum” and parcel texts": "/guides/hi-mum-texts" },
    free: [CODE_WORD, FIRST_HOUR],
    planned: [
      "Check a message: share the wording of a text or a public web address to see what it asks for. Leave out personal details, passwords, codes and private sign-in or password-reset links. Don’t open suspicious links. Not open until it passes its checks",
      "Scam radar: the scams going round now, in plain words",
      "Practice rounds with made-up messages",
    ],
  },
  {
    slug: "ai",
    name: "AI",
    line: "Clear family rules for chatbots, homework help and AI images.",
    items: [
      "Homework rules",
      "Chatbots and AI companions",
      "Image apps and “nudify” apps",
      "Deepfakes",
      "Questioning what AI tells you",
    ],
    pillar: "Grow up AI-wise and online-wise",
    aiAge: "Children meet AI in homework, chat apps and photo apps, often before the family has agreed any rules. The place to start is rules you write together.",
    links: { "Homework rules": "/family-pact", Deepfakes: "/guides/deepfake-of-your-child", "Chatbots and AI companions": "/guides/ai-companions", "Image apps and “nudify” apps": "/guides/nudify-apps" },
    free: [
      PACT,
      { href: "/course", label: "AI, Fakes and What to Trust", note: "Try the first session of the family course together." },
    ],
  },
  {
    slug: "apps-games-and-social",
    name: "Apps, games and social media",
    line: "Setup and settings for each app, what it is like for a child, and what to talk about.",
    items: [
      "Roblox",
      "Minecraft",
      "Fortnite",
      "Steam",
      "Twitch",
      "Game consoles",
      "TikTok",
      "Snapchat",
      "Instagram",
      "WhatsApp",
      "Discord",
      "YouTube",
      "Reddit",
      "Pinterest and BeReal",
      "AI chatbots",
    ],
    pillar: "Set up right and live well",
    aiAge: "AI is now built into many of the apps children use, from chat assistants to AI-made videos in their feeds. The settings that matter change with them, so each guide is checked and dated.",
    links: {
      Roblox: "/apps/roblox",
      Minecraft: "/apps/minecraft",
      Fortnite: "/apps/fortnite",
      Steam: "/apps/steam",
      Twitch: "/apps/twitch",
      "Game consoles": "/apps/game-consoles",
      TikTok: "/apps/tiktok",
      Snapchat: "/apps/snapchat",
      Instagram: "/apps/instagram",
      WhatsApp: "/apps/whatsapp",
      Discord: "/apps/discord",
      YouTube: "/apps/youtube",
      Reddit: "/apps/reddit",
      "Pinterest and BeReal": "/apps/pinterest-bereal",
      "AI chatbots": "/apps/ai-chatbots",
    },
    member: { href: "/library/household", label: "Your household map of who uses which apps and devices" },
  },
  {
    slug: "devices-and-home",
    name: "Devices and home network",
    line: "Phones, tablets, computers, consoles, school devices and the router.",
    items: ["Apple Screen Time", "Google Family Link", "Your broadband router", "School devices", "A first phone"],
    pillar: "Set up right and live well",
    aiAge: "Phones, speakers and computers now come with AI assistants built in. Start with the device settings and your home wi-fi, then check each app. Home broadband filters don’t cover mobile data or other networks.",
    links: {
      "Apple Screen Time": "/apps/apple-screen-time",
      "Google Family Link": "/apps/google-family-link",
      "Your broadband router": "/apps/broadband-router",
      "School devices": "/apps/school-devices",
      "A first phone": "/start",
    },
    free: [FIRST_PHONE, CHECKLIST],
    planned: ["Home network check"],
  },
  {
    slug: "screen-time-and-wellbeing",
    name: "Screen time, sleep and wellbeing",
    line: "Healthy habits and family agreements that fit your home.",
    items: [
      "Screen time and sleep",
      "Room-by-room device rules",
      "“Is this normal?”",
      "A family agreement",
      "A bedtime agreement",
    ],
    pillar: "Set up right and live well",
    aiAge: "Endless feeds and AI companions are built to keep people watching and talking. A family agreement sets limits together, to suit each person’s age.",
    links: { "A family agreement": "/guides/screen-time-agreement", "A bedtime agreement": "/guides/screen-time-agreement" },
    member: { href: "/library/household", label: "Quarterly family check-in to look at what changed" },
  },
  {
    slug: "privacy-and-footprint",
    name: "Privacy and digital footprint",
    line: "What a photo gives away, who can see a profile, and cleaning up old posts.",
    items: ["What a photo gives away", "Who can see this", "A privacy check-up", "Cleaning up old posts"],
    pillar: "Set up right and live well",
    aiAge: "AI tools can match a face across the web and work out where a photo was taken. Knowing what a photo gives away matters more than it used to.",
    links: { "A privacy check-up": "/guides/what-a-photo-gives-away" },
  },
  {
    slug: "online-harms",
    name: "Online harms",
    line: "Calm, practical guidance for the harder conversations, with official help routes.",
    items: ["Cyberbullying", "Online challenges", "Livestreaming", "Doxxing"],
    pillar: "Grow up AI-wise and online-wise",
    aiAge: !LINE_FIXES.ONLINE_HARMS.held ? LINE_FIXES.ONLINE_HARMS.text : "AI has added new forms of old harms, such as fake images of real people. The first steps stay the same: keep the evidence, and get help from a trusted adult and the official services.",
    free: [EMERGENCY],
    planned: ["More topics, once our safeguarding review clears them"],
  },
  {
    slug: "growing-up-online",
    name: "Growing up online",
    line: "Age-by-age guidance from 5 to 18, and independence step by step.",
    items: ["Ages 5 to 10", "Ages 11 to 12", "Ages 13 to 14", "Ages 15 to 16", "Ages 17 to 18", "Conversation guides"],
    pillar: "Grow up AI-wise and online-wise",
    aiAge: "Children are growing up with AI at school and in their pockets. Growing up AI-wise means learning, a little more each year, to question what they see and to ask before they act.",
    links: { "Ages 5 to 10": "/guides/growing-up-online", "Ages 11 to 12": "/guides/growing-up-online", "Ages 13 to 14": "/guides/growing-up-online", "Ages 15 to 16": "/guides/growing-up-online", "Ages 17 to 18": "/guides/growing-up-online" },
    free: [PACT],
    member: { href: "/library/academy", label: "Age tracks in the family academy" },
  },
  {
    slug: "when-something-happens",
    name: "When something happens",
    line: "What to do in the first hour after a scam, a hacked account, a lost phone or a worrying contact.",
    items: ["After a scam", "A hacked account", "A lost phone", "Bullying", "A worrying contact"],
    pillar: "Spot the fakes",
    aiAge: "When a fake looks real, act as soon as you can, even if it happened a while ago. The pages below are free, need no account and sell nothing.",
    links: { "After a scam": "/first-hour", Bullying: "/guides/cyberbullying", "A worrying contact": "/emergency" },
    free: [FIRST_HOUR, EMERGENCY],
  },
];

export function getArea(slug: string): TopicArea | undefined {
  return AREAS.find((a) => a.slug === slug);
}
