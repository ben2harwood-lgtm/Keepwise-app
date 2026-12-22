/**
 * Everything the plan says about the under-16 rules that could change. To update the plan after a vote, a new date or
 * Ofcom's list, edit this file, then re-read plan.ts against the sources. The lines and labels below that say "draft" are
 * plain words, so change those too when the stage moves on.
 *
 * Read at source on 22 December 2026: the draft regulations in full, the explanatory memorandum (5.3 to 5.6, 5.20),
 * Parliament's timeline, the government's announcement and its Kids Online Safety pages, and Ofcom's consultation page.
 * The research hub covers the same rules (content/research/digests/children-and-the-law-online.json). A test keeps the
 * two on the same dates and the same list of apps.
 */

/**
 * draft: laid before Parliament, not yet approved by both Houses and signed.
 * law: the regulations have been made.
 * stopped: rejected, withdrawn or replaced. The plan hides its dates.
 */
export type RuleStage = "draft" | "law" | "stopped";

export interface Rules {
  stage: RuleStage;
  /** The day a person or a review last read the sources below. After CHECK_DAYS the plan says it may be out of date. */
  checkedOn: string;
  /** Ofcom's consultation on its guidance closes. */
  consultationEnds: string;
  /** Ofcom is due to publish its first list of large services by this day. */
  listDue: string;
  /** The duty on covered services starts. */
  starts: string;
}

export const rules: Rules = {
  stage: "draft",
  checkedOn: "2026-12-22",
  consultationEnds: "2027-01-27",
  listDue: "2027-05-07",
  starts: "2027-05-26",
};

export const CHECK_DAYS = 31;

export const sources = {
  "draft-regulations": {
    label: "The draft rules in full",
    publisher: "legislation.gov.uk",
    href: "https://www.legislation.gov.uk/ukdsi/2027/9780348289893",
  },
  "explanatory-memorandum": {
    label: "The government’s explanation of the draft rules",
    publisher: "legislation.gov.uk",
    href: "https://www.legislation.gov.uk/ukdsi/2027/9780348289893/memorandum/contents",
  },
  "parliament-timeline": {
    label: "Where the draft rules have got to",
    publisher: "UK Parliament",
    href: "https://statutoryinstruments.parliament.uk/instrument/z5Gku103/timeline/k4HP9bwQ",
  },
  "government-announcement": {
    label: "The announcement, with the apps it expects to be covered",
    publisher: "GOV.UK, 7 December 2026",
    href: "https://www.gov.uk/government/news/childhood-first-government-raises-social-media-age-to-16-from-may-2027",
  },
  "kids-online-safety-changes": {
    label: "What’s changing, and when",
    publisher: "Kids Online Safety, UK government",
    href: "https://kidsonlinesafety.campaign.gov.uk/social-media/",
  },
  "kids-online-safety-parents": {
    label: "Questions from parents and carers",
    publisher: "Kids Online Safety, UK government",
    href: "https://kidsonlinesafety.campaign.gov.uk/social-media-changes-for-under-16s-questions-you-might-have/",
  },
  "kids-online-safety-young-people": {
    label: "The government’s page for young people",
    publisher: "Kids Online Safety, UK government",
    href: "https://kidsonlinesafety.campaign.gov.uk/young-people/",
  },
  "ofcom-consultation": {
    label: "Ofcom’s draft guidance for apps",
    publisher: "Ofcom, 10 December 2026",
    href: "https://www.ofcom.org.uk/online-safety/protecting-children/consultation-guidance-for-social-media-services-on-new-duties-to-raise-the-user-age-to-16",
  },
  "government-fact-sheet": {
    label: "Fact sheet on messaging apps and AI chatbots",
    publisher: "GOV.UK, updated 18 September 2026",
    href: "https://www.gov.uk/government/publications/fact-sheet-new-rules-to-protect-children-online/fact-sheet-new-rules-to-protect-children-online",
  },
} as const;
export type SourceId = keyof typeof sources;

/** The 11 services the government said it expects to be covered. Not a final list. */
export const EXPECTED_APPS = [
  "youtube", "instagram", "tiktok", "snapchat", "facebook", "x", "reddit", "threads", "twitch", "discord", "pinterest",
] as const;
/** Kinds of app the government does not expect to cover, or has not named. */
export const OTHER_APPS = ["messaging", "games", "youtube-kids", "chatbot", "other"] as const;
export const APP_IDS = [...EXPECTED_APPS, ...OTHER_APPS] as const;
export type ExpectedApp = (typeof EXPECTED_APPS)[number];
export type OtherApp = (typeof OTHER_APPS)[number];
export type AppId = (typeof APP_IDS)[number];
export const isExpected = (id: AppId): id is ExpectedApp => (EXPECTED_APPS as readonly string[]).includes(id);

/** Each maker's own page on getting a copy, opened on 22 December 2026. `note` repeats only what that page says. */
export const expectedApps: Record<ExpectedApp, { name: string; copy: { href: string; note: string | null } }> = {
  youtube: { name: "YouTube", copy: { href: "https://support.google.com/accounts/answer/3024190?hl=en-GB", note: "Google says this takes from a few minutes to a few days." } },
  instagram: { name: "Instagram", copy: { href: "https://help.instagram.com/181231772500920", note: "Once the file is ready, you have four days to download it." } },
  tiktok: { name: "TikTok", copy: { href: "https://support.tiktok.com/en/account-and-privacy/personalized-ads-and-data/requesting-your-data", note: "It can take a few days. The file is then there for up to four days." } },
  snapchat: { name: "Snapchat", copy: { href: "https://help.snapchat.com/hc/en-gb/articles/7012305371156", note: "How long it takes depends on how much you ask for." } },
  facebook: { name: "Facebook", copy: { href: "https://www.facebook.com/help/212802592074644", note: null } },
  x: { name: "X", copy: { href: "https://help.x.com/en/managing-your-account/how-to-download-your-x-archive", note: "It can take a few days." } },
  reddit: { name: "Reddit", copy: { href: "https://support.reddithelp.com/hc/en-us/articles/360043048352", note: "It can take up to 30 days." } },
  threads: { name: "Threads", copy: { href: "https://help.instagram.com/259803026523198", note: "Use a phone. Threads says this doesn’t work on a computer." } },
  twitch: { name: "Twitch", copy: { href: "https://legal.twitch.com/en/legal/privacy-choices/", note: "If your child streams, this page says how to download their videos." } },
  discord: { name: "Discord", copy: { href: "https://support.discord.com/hc/en-us/articles/360004027692", note: "It can take up to 30 days. Discord cancels the request if the account is closed first." } },
  pinterest: { name: "Pinterest", copy: { href: "https://help.pinterest.com/en-gb/article/download-your-pinterest-data", note: "It can take up to 48 hours." } },
};

export const otherApps: Record<OtherApp, { name: string; line: string }> = {
  messaging: {
    name: "Messaging, such as WhatsApp or Signal",
    line: "The draft rules leave out apps whose main job is messaging or calls. Group chats still carry risks, so look at who is in them.",
  },
  games: {
    name: "Online games",
    line: "The draft rules leave out services whose main job is playing games. The government plans separate limits later in 2027 on strangers contacting under-16s and on livestreaming, including in games.",
  },
  "youtube-kids": {
    name: "YouTube Kids",
    line: "The government’s expected list names YouTube but doesn’t mention YouTube Kids. We can’t tell yet how it will be treated.",
  },
  chatbot: {
    name: "An AI chatbot",
    line: "The government’s expected list doesn’t name any AI chatbots. It has proposed regular breaks for under-18s who use them, with no start date yet.",
  },
  other: {
    name: "Another app where people share posts or videos",
    line: "It could be covered. The draft rules go by how an app works, not by a fixed list, and smaller apps can be included. Check the app’s own help pages.",
  },
};
