import { apps } from "../../lib/first-phone/facts";

const checkedOn = "2026-11-27";
export const sources = {
  "roblox-uk-age": ["Roblox UK terms annex", "https://en.help.roblox.com/hc/en-gb/articles/52986450733204-OSA-Annex"],
  "roblox-parent-controls": ["Roblox parental controls", "https://en.help.roblox.com/hc/en-us/articles/30428310121620-Parental-Controls-Overview"],
  "roblox-chat": ["Roblox chat requirements", "https://en.help.roblox.com/hc/en-us/articles/43611824582292-How-to-chat-on-Roblox"],
  "roblox-account": ["Roblox account sign-in help", "https://en.help.roblox.com/hc/en-us/articles/212459863-Add-2-Step-Verification-to-Your-Account"],
  "epic-parent-controls": ["Epic parental controls", "https://safety.epicgames.com/parental-controls"],
  "epic-cabined": ["Epic Cabined Accounts", "https://safety.epicgames.com/cabined-accounts"],
  "epic-account": ["Epic account sign-in and gifting help", "https://www.epicgames.com/help/c-32735058/c-37477814/a10075388?lang=en-US"],
  "ncsc-device-updates": ["NCSC device updates and backups", "https://www.ncsc.gov.uk/collection/device-security-guidance/managing-deployed-devices/keeping-devices-and-software-up-to-date"],
  "ncsc-device-basics": ["NCSC mobile device guidance", "https://www.ncsc.gov.uk/files/Construction_Guidance_English_Web_Version.pdf"],
  "ncsc-travel-connections": ["NCSC CyberSprinters connection guidance", "https://www.ncsc.gov.uk/files/CyberSprinters-Hacker-Games-V3.pdf"],
} as const;

export interface Fact {
  text: string;
  label: string;
  url: string;
  date: string;
}

function stated(text: string, key: keyof typeof sources): Fact {
  const [label, url] = sources[key];
  return { text, label, url, date: checkedOn };
}

export const factLabels = {
  eligibility: "Account eligibility",
  rating: "Content rating",
  contact: "Contact from others",
  controls: "Family controls",
  spending: "Purchases and transfers",
} as const;

type Profile = Partial<Record<keyof typeof factLabels, Fact>>;

const profiles: Partial<Record<string, Profile>> = {
  roblox: {
    eligibility: stated("Roblox’s UK terms annex gives 5 as the minimum age for creating an account. Chat has separate age checks and consent requirements.", "roblox-uk-age"),
    contact: stated("Chat requires an age check. Experience, direct and voice chat have different rules. Age, settings and region affect who can chat.", "roblox-chat"),
    controls: stated("An adult with a linked parent account can manage supported communication, connections and content controls. Availability depends on the account.", "roblox-parent-controls"),
    spending: stated("The linked parent’s monthly spending limit does not cover gift card redemption. Robux transfers have separate approval and limit settings.", "roblox-parent-controls"),
  },
  fortnite: {
    eligibility: stated("Epic uses Cabined Accounts for players below 13 or their region’s age of digital consent, whichever is higher. Some features need parental consent.", "epic-cabined"),
    rating: stated("Fortnite experiences have their own ratings. The rating system varies by region.", "epic-parent-controls"),
    contact: stated("Text and voice chat have separate audience settings. Friends-only chat can include Epic friends and friends from the gaming platform.", "epic-parent-controls"),
    controls: stated("Epic offers a PIN for Epic friend requests. The device or console’s friends system has separate controls.", "epic-parent-controls"),
    spending: stated("The purchase PIN covers real-money Epic payments. Console payments and purchases with V-Bucks have separate rules.", "epic-parent-controls"),
  },
};

export function guideProfile(slug: string): Profile {
  const game = Object.prototype.hasOwnProperty.call(profiles, slug) ? profiles[slug] : undefined;
  if (game) return game;
  // The catalogue's Copilot key differs from the dated personal-app facts.
  // This alias does not establish school/product coverage.
  const app = apps.find((entry) => entry.id === (slug === "microsoft-copilot" ? "copilot" : slug));
  if (!app) return {};
  const parent = app.parentPages[0];
  const scope = app.id === "copilot"
    ? "Personal Copilot app, UK only. School/work accounts, other territories and an unknown app version are not established by this comparison. "
    : "";
  return {
    eligibility: { text: scope + [app.ageLine, ...app.conditions].join(" "), label: "Provider eligibility guidance", url: app.source, date: app.lastChecked },
    ...(parent ? { controls: { text: scope + app.parentNote, ...parent, date: app.lastChecked } } : {}),
  };
}

export const householdRules = {
  "": "Choose a rule to discuss",
  contact: "Start with people we know. Review both in-app and device-level contact settings together.",
  spending: "Ask an adult before buying or sending gifts. Check the store, gift cards and in-game currency separately.",
  use: "Agree what the app is for, try that activity together and choose when to review it.",
} as const;

export const gaming = {
  roblox: [
    stated("Chat: open Communication in the linked parent’s settings. Review each available chat type separately.", "roblox-parent-controls"),
    stated("Connections: inspect the Connections list and discuss which contacts the family knows. Confirm who uses the account with someone you already know before relying on a Trusted Friend label.", "roblox-parent-controls"),
    stated("Purchases: check the spending limit and notifications. Agree a separate rule for gift card redemption.", "roblox-parent-controls"),
    stated("Robux transfers: check for transfer approval and limits on this account. Review any pending transfer without sending one for practice.", "roblox-parent-controls"),
    stated("Account sign-in: open the provider’s two-step sign-in guide and check which methods the account offers.", "roblox-account"),
  ],
  fortnite: [
    stated("Chat: open Epic parental controls and check both voice and text audiences. Review the console’s own party chat too.", "epic-parent-controls"),
    stated("Friends: check the PIN for Epic friend requests. Open the console’s family settings for its separate friends list.", "epic-parent-controls"),
    stated("Purchases: check the Epic payment PIN, the console store’s purchase approval, and the rules for spending V-Bucks separately.", "epic-parent-controls"),
    stated("Gifting: Epic requires two-factor authentication to send gifts. Agree an ask-first rule for gifts even when the feature is available.", "epic-account"),
    stated("Account sign-in: review the enabled two-factor method in Epic account settings. Leave sign-in details out of the checklist.", "epic-account"),
  ],
};

export const preparation = [
  { id: "updates", title: "Updates", action: stated("Check the device and its app store for pending updates.", "ncsc-device-updates"), check: "Look at the update screen again after any restart." },
  { id: "lock", title: "Screen lock", action: stated("Choose a screen lock and agree which adult manages it.", "ncsc-device-basics"), check: "Lock the device and confirm it asks for the expected unlock method." },
  { id: "backup", title: "Backup", action: stated("Check that the backup is current before moving devices or leaving home.", "ncsc-device-updates"), check: "Look for the last successful backup and check which data is included." },
  { id: "recovery", title: "Recovery", action: stated("Before leaving the old device behind, review the provider’s account recovery and lost-device options.", "ncsc-device-basics"), check: "Confirm you can find the recovery route from another device. Leave codes and contact details out of the checklist." },
  { id: "connection", title: "Travel connection", action: stated("Plan to use mobile data for tasks involving private information while travelling.", "ncsc-travel-connections"), check: "Check coverage and whether the plan permits roaming before you leave." },
] as const;

export const mismatchRoutes = {
  version: "Compare the device’s software version with the maker’s instructions. If the versions differ, use the maker’s steps for that version or leave the control open.",
  "missing-menu": "Find the specific control in the maker’s help. If the screen is missing or greyed out, leave that setting unconfirmed.",
  account: "Check who manages the family group and whether the child account is eligible. Ask the school administrator about a school-managed device or account.",
  region: "Open the provider’s country-specific help. Leave the control unconfirmed if the maker does not support it for this region.",
} as const;
