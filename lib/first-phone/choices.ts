/**
 * The four first-phone answers (KW-A2): what they may be, how they are labelled, and the one set of
 * rules that accepts or rejects them. Used by the plan function, the saved answers on the device and
 * the answers file. Age band, phones and apps only: nothing here can hold a name, a date or free text.
 */

export const AGE_BANDS = ["5-10", "11-12", "13-14", "15-16", "17-18"] as const;
export const CHILD_PHONES = ["iphone", "android"] as const;
export const PARENT_PHONES = ["iphone", "android", "none"] as const;
/** One id per app in Part C of the fact file. `lib/first-phone/facts.ts` holds one entry for each. */
export const APP_IDS = [
  "whatsapp", "youtube", "youtube-kids", "roblox", "minecraft", "fortnite", "snapchat",
  "tiktok", "instagram", "discord", "chatgpt", "gemini", "copilot",
] as const;

export type AgeBand = (typeof AGE_BANDS)[number];
export type ChildPhone = (typeof CHILD_PHONES)[number];
export type ParentPhone = (typeof PARENT_PHONES)[number];
export type AppId = (typeof APP_IDS)[number];

export interface FirstPhoneChoices {
  ageBand: AgeBand;
  childPhone: ChildPhone;
  parentPhone: ParentPhone;
  apps: AppId[];
}

export const AGE_BAND_LABELS: Record<AgeBand, string> = {
  "5-10": "10 or under",
  "11-12": "11 to 12",
  "13-14": "13 to 14",
  "15-16": "15 to 16",
  "17-18": "17 to 18",
};
/** The first-phone plan starts at 5, and app rules are checked from 5, so its youngest label says so (Astra B16 J01-15). */
export const PLAN_AGE_LABELS: Record<AgeBand, string> = { ...AGE_BAND_LABELS, "5-10": "5 to 10" };
export const PLAN_AGE_HINT =
  "This plan is for ages 5 to 18. At 18, your child can stop Google Family Link supervision without your permission. They can choose to manage their own Screen Time on Apple devices. Apple may ask them to confirm their age first.";
export const CHILD_PHONE_LABELS: Record<ChildPhone, string> = {
  iphone: "iPhone",
  android: "Android (Samsung, Pixel and most others)",
};
export const PARENT_PHONE_LABELS: Record<ParentPhone, string> = {
  iphone: "iPhone",
  android: "Android",
  none: "I don't have a smartphone",
};
export const APP_LABELS: Record<AppId, string> = {
  whatsapp: "WhatsApp",
  youtube: "YouTube",
  "youtube-kids": "YouTube Kids",
  roblox: "Roblox",
  minecraft: "Minecraft",
  fortnite: "Fortnite",
  snapchat: "Snapchat",
  tiktok: "TikTok",
  instagram: "Instagram",
  discord: "Discord",
  chatgpt: "ChatGPT",
  gemini: "Google Gemini",
  copilot: "Microsoft Copilot",
};
export const NO_APPS_LABEL = "None yet or not sure";

/** Where the answers are kept on the device. Never sent anywhere. */
export const STORAGE_KEY = "first-phone:choices:v1";
/** An answers file is tiny; anything bigger is not one. */
export const MAX_ANSWERS_FILE_CHARS = 2000;

const KEYS = ["ageBand", "apps", "childPhone", "parentPhone"];

function oneOf<T extends string>(allowed: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value);
}

/**
 * The only way in. Returns the choices (apps put in the fact file's order) or null.
 * Rejects anything that is not exactly the four keys with allowed values: a missing or extra key,
 * free text, an unknown or repeated app, or something that is not a plain object.
 */
export function parseChoices(value: unknown): FirstPhoneChoices | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return null;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  if (keys.length !== KEYS.length || keys.some((k, i) => k !== KEYS[i])) return null;
  const { ageBand, childPhone, parentPhone, apps } = record;
  if (!oneOf(AGE_BANDS, ageBand) || !oneOf(CHILD_PHONES, childPhone) || !oneOf(PARENT_PHONES, parentPhone)) return null;
  if (!Array.isArray(apps) || apps.length > APP_IDS.length) return null;
  if (!apps.every((a): a is AppId => oneOf(APP_IDS, a))) return null;
  if (new Set(apps).size !== apps.length) return null;
  return { ageBand, childPhone, parentPhone, apps: APP_IDS.filter((id) => apps.includes(id)) };
}

/** The answers file: JSON holding the four choices and nothing else. */
export function serialiseChoices(choices: FirstPhoneChoices): string {
  const { ageBand, childPhone, parentPhone, apps } = choices;
  return JSON.stringify({ ageBand, childPhone, parentPhone, apps }, null, 2);
}

/** Reads an answers file. Same rules as `parseChoices`; null for anything else. */
export function parseAnswersFile(text: unknown): FirstPhoneChoices | null {
  if (typeof text !== "string" || text.length > MAX_ANSWERS_FILE_CHARS) return null;
  try {
    return parseChoices(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Only browser records carry the opt-in, and the numbers of the children an adult said these answers are for. An
 * exported file holds neither.
 */
export function serialiseKeptChoices(choices: FirstPhoneChoices, children: readonly number[] = [], marks: RecordMarks = {}): string {
  const checked = parseChoices(choices);
  if (!checked) throw new Error("Invalid saved choices");
  return JSON.stringify({ keep: true, ...marks, choices: checked, ...(children.length && { children }) });
}

/**
 * Two random marks on a kept record, which say nothing about the family. `id` is new with every save, so a record equals
 * only itself, even after the same answers were cleared and saved again. `made` stays until the answers are cleared, so
 * a tab can tell a changed record from one started afresh. Records saved before the marks have neither.
 */
export interface RecordMarks { id?: string; made?: string }
export const newMark = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (byte) => byte.toString(16).padStart(2, "0")).join("");
export const isMark = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{16}$/.test(value);

/** A kept record, or null when it isn't one we wrote. */
export function parseKeptChoices(record: unknown): { choices: FirstPhoneChoices; children: number[]; made: string | null } | null {
  if (typeof record !== "object" || record === null) return null;
  const { keep, id, made, choices, children = [], ...rest } = record as Record<string, unknown>;
  const checked = parseChoices(choices);
  if (keep !== true || !checked || Object.keys(rest).length || [id, made].some((mark) => mark !== undefined && !isMark(mark))) return null;
  if (!Array.isArray(children) || children.length > 8 || new Set(children).size !== children.length
    || !children.every((n) => Number.isInteger(n) && n >= 1 && n <= 8)) return null;
  return { choices: checked, children, made: made === undefined ? null : made as string };
}
