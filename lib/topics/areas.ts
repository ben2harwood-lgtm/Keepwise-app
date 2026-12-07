/**
 * The nine areas of family online life ("Everything KeepWise covers", plan of record "KeepWise Ultimate").
 * Wording is fixed by brief KW-AG-101. `online-harms` lists only the topics cleared for public pages: the rest
 * wait for the safeguarding review (G2). Public copy only: never import member guide bodies here.
 */
export interface TopicArea {
  slug: string;
  name: string;
  line: string;
  items: string[];
}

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
  },
  {
    slug: "devices-and-home",
    name: "Devices and home network",
    line: "Phones, tablets, computers, consoles, school devices and the router.",
    items: ["Apple Screen Time", "Google Family Link", "Your broadband router", "School devices", "A first phone"],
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
  },
  {
    slug: "privacy-and-footprint",
    name: "Privacy and digital footprint",
    line: "What a photo gives away, who can see a profile, and cleaning up old posts.",
    items: ["What a photo gives away", "Who can see this", "A privacy check-up", "Cleaning up old posts"],
  },
  {
    slug: "online-harms",
    name: "Online harms",
    line: "Calm, practical guidance for the harder conversations, with official help routes.",
    items: ["Cyberbullying", "Online challenges", "Livestreaming", "Doxxing"],
  },
  {
    slug: "growing-up-online",
    name: "Growing up online",
    line: "Age-by-age guidance from 5 to 18, and independence step by step.",
    items: ["Ages 5 to 10", "Ages 11 to 12", "Ages 13 to 14", "Ages 15 to 16", "Ages 17 to 18", "Conversation guides"],
  },
  {
    slug: "when-something-happens",
    name: "When something happens",
    line: "What to do in the first hour after a scam, a hacked account, a lost phone or a worrying contact.",
    items: ["After a scam", "A hacked account", "A lost phone", "Bullying", "A worrying contact"],
  },
];

export function getArea(slug: string): TopicArea | undefined {
  return AREAS.find((a) => a.slug === slug);
}
