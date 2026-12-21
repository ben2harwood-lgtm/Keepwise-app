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
/** Evening "phone away" times in 15-minute steps, 18:00 to 23:00. Any kind of night uses the same list. */
export const EVENING_TIMES = [
  "18:00", "18:15", "18:30", "18:45", "19:00", "19:15", "19:30", "19:45", "20:00", "20:15", "20:30",
  "20:45", "21:00", "21:15", "21:30", "21:45", "22:00", "22:15", "22:30", "22:45", "23:00",
] as const;
/** School nights keep their original field ("away"), now with the full evening list. */
export const AWAY_TIMES = [...EVENING_TIMES, "not-decided"] as const;
export type AwayTime = typeof AWAY_TIMES[number];
/** "Phone not before" on school mornings, 15-minute steps, 06:00 to 09:00. */
export const MORNING_TIMES = [
  "06:00", "06:15", "06:30", "06:45", "07:00", "07:15", "07:30", "07:45", "08:00", "08:15", "08:30", "08:45", "09:00", "not-decided",
] as const;
export type MorningTime = typeof MORNING_TIMES[number];

/** Which set of times applies now, for the whole household. Term time is the default. */
export const MODES = {
  term: "Term time",
  holiday: "Holidays",
  exams: "Exams",
} as const;
export type Mode = keyof typeof MODES;
export const MODE_HINTS: Record<Mode, string> = {
  term: "School-night times Sunday to Thursday, weekend times on Friday and Saturday.",
  holiday: "Holiday times every night.",
  exams: "School-night times every night, weekends included.",
};

/**
 * Trusted grown-ups a child can go to, beyond the adults on the map. Fixed choices only: never a name.
 * A child's list may also hold adults and older relatives from the map, by person id.
 */
export const TRUSTED_OUTSIDE = {
  teacher: "A teacher at school",
  other: "Another grown-up they trust",
} as const;
export type TrustedOutside = keyof typeof TRUSTED_OUTSIDE;
export const MAX_TRUSTED = 4;

/** Places and times the household agrees are phone-free, for everyone. Fixed choices only. */
export const FREE_PLACES = {
  bedrooms: "Bedrooms at night",
  table: "The dinner table",
  car: "Short car journeys",
  homework: "While doing homework",
  "family-time": "Family time, like a film night",
} as const;
export type FreePlace = keyof typeof FREE_PLACES;

/**
 * Whether a child also spends time in another home (wave 3, two homes). A fixed choice, never an address or a name.
 * Absent means one home; only "two" is ever stored.
 */
export const HOMES = {
  one: "One home",
  two: "Also spends time in another home",
} as const;
export type Homes = keyof typeof HOMES;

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

/**
 * School rules a parent records for each child (wave 3, school link). Fixed choices only: never the school's name,
 * a teacher or a policy's wording. What the family understands the rule to be, not anything KeepWise checked.
 */
export const SCHOOL_AI = {
  yes: "Allowed",
  rules: "Allowed with the school’s rules",
  no: "Not allowed",
  unsure: "Not sure yet",
} as const;
export type SchoolAi = keyof typeof SCHOOL_AI;
export const SCHOOL_DEVICE_HOME = {
  yes: "Yes, it comes home",
  no: "No, it stays at school",
  none: "No school device",
} as const;
export type SchoolDeviceHome = keyof typeof SCHOOL_DEVICE_HOME;

/**
 * The in-app spending rule a parent records for each child (wave 3). An allowance is one of four fixed monthly bands,
 * never an amount typed in. What the family agreed, never what a store or bank reported.
 */
export const SPEND_RULES = {
  none: "No in-app spending",
  ask: "Ask first every time",
  up5: "Monthly allowance up to £5",
  up10: "Monthly allowance up to £10",
  up20: "Monthly allowance up to £20",
  over20: "Monthly allowance over £20",
  unsure: "Not decided yet",
} as const;
export type SpendRule = keyof typeof SPEND_RULES;
