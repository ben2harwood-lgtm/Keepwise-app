/**
 * The household map's fixed vocabulary. Everything a person can record is a choice from these lists: no names,
 * no free text, no dates of birth, no school. Children are described only by an age band (Children's Code:
 * data minimisation). Owner: Team 3 Household.
 */
import { AGE_BANDS, AGE_BAND_LABELS, type AgeBand } from "../first-phone/choices";

export { AGE_BANDS, AGE_BAND_LABELS, type AgeBand };

export const ROLES = {
  you: "You",
  adult: "Another adult",
  child: "A child",
  older: "An older relative",
} as const;
export type Role = keyof typeof ROLES;

/** How the person is described on the map. Adults and older relatives pick one; children are numbered. */
export const RELATIONS = {
  partner: "Partner",
  "co-parent": "Co-parent",
  "grown-up-child": "Grown-up child",
  "other-adult": "Another adult",
  parent: "Parent",
  grandparent: "Grandparent",
  "other-relative": "Another relative",
} as const;
export type Relation = keyof typeof RELATIONS;
export const RELATIONS_FOR: Record<Exclude<Role, "you" | "child">, readonly Relation[]> = {
  adult: ["partner", "co-parent", "grown-up-child", "other-adult"],
  older: ["parent", "grandparent", "other-relative"],
};

export const DEVICES = {
  iphone: "iPhone",
  "android-phone": "Android phone",
  "basic-phone": "Basic mobile",
  landline: "Landline",
  ipad: "iPad",
  "android-tablet": "Android or Fire tablet",
  windows: "Windows computer",
  mac: "Mac",
  chromebook: "Chromebook",
  "school-device": "School laptop or tablet",
  playstation: "PlayStation",
  xbox: "Xbox",
  switch: "Nintendo Switch",
  "pc-games": "Gaming PC",
} as const;
export type DeviceId = keyof typeof DEVICES;
export const PHONE_CHOICES = ["iphone", "android-phone"] as const;
export type NewPhone = typeof PHONE_CHOICES[number];
export type Mobile = NewPhone | "basic-phone";
export const PHONES: readonly DeviceId[] = PHONE_CHOICES;
export const isMobile = (d: DeviceId): d is Mobile => PHONES.includes(d) || d === "basic-phone";
export const CONSOLES: readonly DeviceId[] = ["playstation", "xbox", "switch", "pc-games"];

export const CHARGE_PLACES = {
  kitchen: "the kitchen",
  "parent-room": "a parent’s room",
  hall: "the hall",
  "own-room": "their own room",
  "not-decided": "Not decided yet",
} as const;
export const AWAY_TIMES = ["19:30", "20:00", "20:30", "21:00", "21:30", "not-decided"] as const;

/** Things the whole household shares, recorded once rather than per person. */
export const SHARED = {
  router: "Home broadband router",
  "smart-speaker": "Smart speaker",
  "smart-tv": "Smart TV",
  "family-computer": "Family computer",
} as const;
export type SharedId = keyof typeof SHARED;

/** Apps with a member platform guide (`/library/platforms/<guide>`), plus two the plan treats specially. */
export const APPS = {
  whatsapp: { label: "WhatsApp", guide: "whatsapp", chat: true },
  youtube: { label: "YouTube", guide: "youtube", chat: false },
  tiktok: { label: "TikTok", guide: "tiktok", chat: true },
  instagram: { label: "Instagram", guide: "instagram", chat: true },
  snapchat: { label: "Snapchat", guide: "snapchat", chat: true },
  discord: { label: "Discord", guide: "discord", chat: true },
  roblox: { label: "Roblox", guide: "roblox", chat: true },
  minecraft: { label: "Minecraft", guide: "minecraft", chat: true },
  fortnite: { label: "Fortnite", guide: "fortnite", chat: true },
  steam: { label: "Steam", guide: "steam", chat: true },
  twitch: { label: "Twitch", guide: "twitch", chat: true },
  reddit: { label: "Reddit", guide: "reddit", chat: true },
  facebook: { label: "Facebook", guide: null, chat: true },
  banking: { label: "Banking app", guide: null, chat: false },
} as const satisfies Record<string, { label: string; guide: string | null; chat: boolean }>;
export type AppKey = keyof typeof APPS;
export const APP_LABELS = Object.fromEntries(Object.entries(APPS).map(([k, v]) => [k, v.label])) as Record<AppKey, string>;

/** AI tools and assistants. All share the AI chatbots guide; the plan never claims an AI tool is suitable for an age. */
export const AI_TOOLS = {
  chatgpt: "ChatGPT",
  gemini: "Gemini",
  copilot: "Copilot",
  "meta-ai": "Meta AI (in WhatsApp, Instagram or Facebook)",
  "my-ai": "Snapchat My AI",
  claude: "Claude",
  "character-ai": "Character.AI",
  grok: "Grok",
  perplexity: "Perplexity",
  "voice-assistant": "Siri, Alexa or Google Assistant",
} as const;
export type AiToolId = keyof typeof AI_TOOLS;

/** The account that unlocks a person's phone, email and backups. */
export const ACCOUNTS = {
  apple: "Apple Account",
  google: "Google Account",
  microsoft: "Microsoft account",
  none: "No main account",
  unsure: "Not answered yet",
} as const;
export type AccountId = keyof typeof ACCOUNTS;

export const keys = <T extends object>(record: T) => Object.keys(record) as (keyof T & string)[];
